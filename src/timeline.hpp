#pragma once
// 由 vfs.hpp 在 Volume 定义之后引入。历史只保存卷，不保存工作目录或会话撤销栈。
struct Timeline {
    static constexpr size_t limit = 8, indexLimit = 2048;
    static constexpr const char* file = "vdisk.history";
    static constexpr const char* temp = "vdisk.history.tmp";
    static constexpr const char* rollback = "vdisk.history.rollback";
    struct Entry {
        uint64_t id;
        string created, reason;
        size_t bytes, offset;
    };
    bool enabled = false, exists = false;
    uint64_t last = 0;                    // 清空后也不复用旧编号
    vector<Entry> items;                  // 最新的排最前
    const char* source = file;

    static const char* reason(const string& cmd) {
        static const pair<const char*, const char*> labels[] = {
            {"MK","新建文件"}, {"MD","新建目录"}, {"RD","删除目录"}, {"DEL","删除文件"},
            {"RK","删除文件"}, {"COPY","复制文件"}, {"MOVE","移动"}, {"REN","重命名"},
            {"WRITE","覆盖正文"}, {"APPEND","追加正文"}, {"POLICY","调整分配策略"},
            {"TRIM","回收预留块"}, {"EXPAND","扩容"}, {"DEFRAG","碎片整理"}
        };
        for (const auto& [key,label] : labels) if (cmd == key) return label;
        throw runtime_error("未知的卷修改操作");
    }

    // 索引与镜像独立校验。单份镜像损坏时，其他版本仍能单独取出。
    string index() const {
        ostringstream out;
        out << "VFSH1 " << enabled << ' ' << last << ' ' << items.size() << '\n';
        for (const auto& e : items)
            out << quoted(e.created) << ' ' << quoted(e.reason) << ' ' << e.bytes << '\n';
        string header = out.str();
        header += "ADLER32 " + to_string(Volume::checksum(header)) + "\n";
        require(header.size() <= indexLimit, "历史索引过长");
        return header;
    }

    explicit Timeline(bool writing = false) {
        // 若在交换文件期间异常退出，保留现场，读操作仍可访问旧索引。
        if (writing)
            require(!storage::regular(rollback), "请先保留并移走 vdisk.history.rollback 后重试");
        if (!storage::regular(file)) {
            if (!storage::regular(rollback)) return;
            source = rollback;
        }
        const char* error = "历史索引损坏或文件名冲突，请先另存 vdisk.history";
        uintmax_t length = fs::file_size(source);
        require(length && length <= indexLimit + limit * IMAGE_LIMIT, error);
        string prefix(size_t(min<uintmax_t>(length, indexLimit)), '\0');
        ifstream in(source, ios::binary);
        require(bool(in.read(prefix.data(), streamsize(prefix.size()))), "无法读取历史文件");
        istringstream rows(prefix);
        string tag;
        size_t count;
        require((rows >> tag >> enabled >> last >> count) && tag == "VFSH1" &&
                count <= limit && count <= last, error);
        for (size_t i = 0; i < count; ++i) {
            Entry e{last-i, {}, {}, 0, 0};
            require((rows >> quoted(e.created) >> quoted(e.reason) >> e.bytes)
                    && e.created.size() == 19 && !e.reason.empty() && e.reason.size() <= 64
                    && e.bytes && e.bytes <= IMAGE_LIMIT, error);
            chars(e.created, false);
            chars(e.reason, false);
            items.push_back(std::move(e));
        }
        string expected = index();
        require(prefix.compare(0, expected.size(), expected) == 0, error);
        size_t offset = expected.size();
        for (auto& e : items) {
            e.offset = offset;
            offset += e.bytes;
        }
        require(offset == length, error);
        exists = true;
    }

    string image(const Entry& e) const {
        require(storage::regular(source), "历史文件已移走");
        ifstream in(source, ios::binary);
        string raw(e.bytes, '\0');
        require(bool(in.seekg(streamoff(e.offset)).read(raw.data(), streamsize(e.bytes))) &&
                (raw.compare(0,5,"VFS2 ") == 0 || raw.compare(0,5,"VFS3 ") == 0),
                "无法读取有效的历史镜像");
        Volume{}.deserialize(raw);
        return raw;
    }

    string version(const string& id) const {
        for (const auto& e : items) if (to_string(e.id) == id) return image(e);
        throw runtime_error("未找到该还原点，请刷新历史列表");
    }

    // 开启和手动留点都保留当前卷。只有写入完整的新文件后才替换旧历史。
    string encode(const string& before = {}, const string& label = {}) const {
        Timeline next = *this;
        if (!before.empty()) {
            require(last != UINT64_MAX, "还原点编号已用尽");
            if (next.items.size() == limit) next.items.pop_back();
            next.items.insert(next.items.begin(), {++next.last, now(), label, before.size(), 0});
        }
        string raw = next.index();
        size_t bytes = raw.size();
        for (const auto& e : next.items) bytes += e.bytes;
        raw.reserve(bytes);
        raw += before;
        for (const auto& e : items) {
            string old = image(e);
            if (e.id >= next.items.back().id) raw += old;
        }
        return raw;
    }

    void setProtection(bool enable, const Volume& current) {
        if (enabled == enable) return;
        enabled = enable;
        string raw = enabled ? encode(current.serialize(), "开启保护") : encode();
        storage::Staged(temp, raw).commit(file, exists);
    }
    void checkpoint(const Volume& current) {
        storage::Staged(temp, encode(current.serialize(), "手动创建")).commit(file, exists);
    }
    void clear() {
        if (items.empty()) return;
        items.clear();
        storage::Staged(temp, index()).commit(file, true);
    }

    static void commit(const Volume& current, const Volume& next, const char* label) {
        Timeline history(true);
        string before = current.serialize(), after = next.serialize();
        string mounted = storage::diskBytes();
        if (mounted != before) {
            // 兼容已挂载的旧版或非规范排版镜像，同时拒绝覆盖外部修改。
            Volume original;
            original.deserialize(mounted);
            require(original.serialize() == before, "本地盘已变化，请退出后重新打开");
        }
        if (before == after) return;
        storage::Staged data("vdisk.dat.tmp", after);
        if (!history.enabled) { data.commit(disk, true); return; }
        storage::Staged updated(temp, history.encode(before, label));
        // 在持有卷写锁时先发布历史、后换盘。旧历史保留到换盘成功，失败则整份回滚。
        storage::publish(file, rollback, false);
        bool installed = false;
        try {
            updated.commit(file, false);
            installed = true;
            data.commit(disk, true);
        } catch (...) {
            storage::publish(rollback, file, installed);
            throw;
        }
        std::remove(rollback);
    }
};
