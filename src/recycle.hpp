#pragma once
// 独立的回收副本与卷快照有不同的保留期限。取回和撤销均保留副本，只有显式清理才删除。
struct Recycle {
    static constexpr size_t maxCount = 1024, maxData = 4*1024*1024, maxStore = 8*1024*1024;
    static constexpr const char* file = "vdisk.trash";
    static constexpr const char* temp = "vdisk.trash.tmp";
    static constexpr const char* rollback = "vdisk.trash.rollback";
    static constexpr const char* damaged = "回收站损坏，请先另存 vdisk.trash";
    static constexpr const char* conflict = "回收站已变化，请重新核对";
    struct Entry {
        string id, path, time, data;
        bool binary;
        string name() const { return path.substr(path.rfind('/')+1); }
    };
    vector<Entry> items;
    size_t bytes = 0;
    string token;

    // 令牌只用于标识不同提交。与目录槽号无关，删除后重建同名文件仍保留两份独立记录。
    static string stamp() {
        static uint32_t serial = 0;
        ostringstream out;
        out << hex << setfill('0') << setw(16) << uint64_t(Clock::now().time_since_epoch().count())
            << setw(8) << GetCurrentProcessId() << setw(8) << ++serial;
        return out.str();
    }
    static string trailer(string_view raw) {
        ostringstream out;
        out << "ADLER32 " << hex << setfill('0') << setw(8) << Volume::checksum(raw) << '\n';
        return out.str();
    }
    // 路径与正文按字节长度写入，二进制中的换行、零字节不参与分隔。
    string encode() const {
        string raw = "VFSR1 " + token + " " + to_string(items.size()) + "\n";
        for (const auto& e : items) {
            raw += e.id + " " + e.time + (e.binary ? " 1 " : " 0 ") +
                   to_string(e.path.size()) + " " + to_string(e.data.size()) + "\n";
            require(raw.size()+e.path.size()+e.data.size()+18 <= maxStore,
                    "回收站记录过长，请先整理回收站");
            raw += e.path;
            raw += e.data;
            raw += '\n';
        }
        raw += trailer(raw);
        return raw;
    }
    static string read() {
        require(!storage::regular(rollback), "上次提交中断，请保留现场并移走 vdisk.trash.rollback 后重试");
        Projects::Handle h;
        BY_HANDLE_FILE_INFORMATION info{};
        if (!Projects::openFile(file, h, info)) return {};
        require(!info.nFileSizeHigh && info.nFileSizeLow && info.nFileSizeLow <= maxStore, damaged);
        string raw(info.nFileSizeLow, '\0');
        DWORD n = 0;
        require(ReadFile(h.h, raw.data(), info.nFileSizeLow, &n, nullptr) && n == info.nFileSizeLow,
                "无法完整读取 vdisk.trash");
        return raw;
    }
    static Recycle decode(const string& raw) {
        Recycle bin;
        if (raw.empty()) return bin;
        string_view body(raw);
        require(body.size() >= 17, damaged);
        body.remove_suffix(17);
        require(raw.compare(body.size(), 17, trailer(body)) == 0, damaged);
        auto line = [&]() {
            auto end = body.find('\n');
            require(end < 128, damaged);
            string s(body.substr(0, end));
            body.remove_prefix(end+1);
            return s;
        };
        auto valid = [](const string& s, size_t n) {
            return s.size() == n && s.find_first_not_of("0123456789abcdef") == string::npos;
        };
        istringstream header(line());
        string tag;
        size_t count;
        require((header >> tag >> bin.token >> count) && tag == "VFSR1" &&
                header.eof() && valid(bin.token, 32) && count <= maxCount, damaged);
        set<string> ids;
        while (bin.items.size() < count) {
            Entry e;
            istringstream row(line());
            size_t p, n;
            string date, clockPart;
            require((row >> e.id >> date >> clockPart >> e.binary >> p >> n) && row.eof() &&
                    valid(e.id, 35) && ids.insert(e.id).second &&
                    date.size() == 10 && clockPart.size() == 8 && p >= 2 && p <= LIMIT * 256 &&
                    n <= N * LARGE_BLOCK && bin.bytes+n <= maxData && p+n < body.size() &&
                    body.front() == '/' && body[p+n] == '\n', damaged);
            e.time = date + " " + clockPart;
            require(e.time.find_first_not_of("0123456789- :") == string::npos, damaged);
            e.path = string(body.substr(0, p));
            for (size_t i = 1, j; i <= p; i = j+1) {
                j = e.path.find('/', i);
                validName(e.path.substr(i, j-i));
                if (j == string::npos) break;
            }
            e.data = string(body.substr(p, n));
            if (!e.binary) chars(e.data, false);
            body.remove_prefix(p+n+1);
            bin.bytes += n;
            bin.items.push_back(std::move(e));
        }
        require(body.empty(), damaged);
        return bin;
    }

    const Entry& get(const string& id) const {
        for (const auto& e : items) if (e.id == id) return e;
        throw runtime_error("未找到回收记录，请刷新列表");
    }
    string list() const {
        ostringstream out;
        out << boolalpha << "{\"ok\":true,\"token\":" << jsonText(token)
            << ",\"bytes\":" << bytes << ",\"items\":[";
        for (size_t i = 0; i < items.size(); ++i) {
            const auto& e = items[i];
            if (i) out << ',';
            out << "{\"id\":" << jsonText(e.id) << ",\"path\":" << jsonText(e.path)
                << ",\"name\":" << jsonText(e.name()) << ",\"binary\":" << e.binary
                << ",\"bytes\":" << e.data.size() << ",\"time\":" << jsonText(e.time) << "}";
        }
        return out.str() + "]}";
    }
    static string status(const string& memory, bool demo, bool recovery) {
        size_t count = 0;
        string error;
        try {
            if (!recovery) count = demo ? decode(memory).items.size() : decode(read()).items.size();
        } catch (const runtime_error& e) { error = e.what(); }
        return ",\"trashCount\":" + to_string(count) + ",\"trashError\":" + jsonText(error);
    }

    // FileBatch 只在卷副本上摘链。正文必须从尚未提交的原卷读取。
    void append(const Volume& before, const FileBatch& batch) {
        require(batch.items.size()+items.size() <= maxCount, "回收站最多保留 1 024 项，请先清理");
        token = stamp();
        string time = now();
        vector<Entry> added;
        for (const auto& x : batch.items) {
            const auto& f = before.e[x.id];
            bytes += f.bytes;
            require(bytes <= maxData, "回收站正文总量将超过 4 MiB，请先清理");
            string path = (x.source ? before.path(x.source) : "") + "/" + f.name;
            ostringstream id;
            id << token << hex << setfill('0') << setw(3) << added.size();
            added.push_back({id.str(), std::move(path), time, before.read(x.id), f.binary});
        }
        items.insert(items.begin(), make_move_iterator(added.begin()), make_move_iterator(added.end()));
    }
    void purge(const string& id, const string& expected) {
        require(!items.empty() && !expected.empty() && expected == token, conflict);
        if (id == "*") { items.clear(); bytes = 0; }
        else {
            const Entry& e = get(id);
            bytes -= e.data.size();
            items.erase(items.begin()+(&e-items.data()));
        }
        token = stamp();
    }

    // 先持久化回收记录，再由 Studio 提交卷与历史。主卷失败则换回旧回收站。
    // 若两次替换之间强制退出，保留原站与现场，拒绝后续覆盖。
    template<class Commit>
    void publish(const string& previous, Commit commit) const {
        storage::Staged staged(temp, encode());
        require(read() == previous, conflict);
        bool exists = !previous.empty(), installed = false;
        if (exists) storage::publish(file, rollback, false);
        try {
            staged.commit(file, false);
            installed = true;
            commit();
        } catch (...) {
            if (exists) storage::publish(rollback, file, installed);
            else if (installed) std::remove(file);
            throw;
        }
        if (exists) std::remove(rollback);
    }
};
