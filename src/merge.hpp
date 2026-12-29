#pragma once
// 由 studio.cpp 在 Fields 和 fromHex 定义之后引入。
// 仅操作调用者提供的临时卷。所有名称均解析为当前目录下的虚拟路径。
struct FolderMerge {
    struct Write {
        int id, parent, blocks;
        string name, data;
        bool binary;
    };
    vector<Write> updates, additions;
    int dirs = 0, trimmed = 0;
    bool expanded = false;

    static bool flag(const Fields& fields, const string& key) {
        auto i = fields.find(key);
        if (i == fields.end()) return false;
        require(i->second == "0" || i->second == "1", "无效合并参数 " + key);
        return i->second == "1";
    }

    // 路径分量逐个校验，不采用会折叠空段、点路径的 CD 路径解析器。
    // 隐式父目录和显式空目录共用同一入口，父目录可在子项之后出现。
    int directory(Volume& v, int parent, const string& name) {
        int id = v.find(parent, name);
        if (id == END) {
            ++dirs;
            return v.create(parent, name, DIR, 0);
        }
        require(v.e[id].type == DIR, "文件占用了目录路径 " + name);
        return id;
    }

    void plan(Volume& v, int parent, string_view line, set<string_view>& paths, size_t& bytes) {
        // 每行依次是类型、动作、相对路径、正文十六进制。空文件仍保留最后一个制表符。
        auto field = [&]() {
            size_t pos = line.find('\t');
            require(pos != string_view::npos, "清单字段不完整");
            string_view value = line.substr(0, pos);
            line.remove_prefix(pos+1);
            return value;
        };
        auto kind = field();
        auto policy = field();
        auto path = field();
        require(kind == "d" || kind == "t" || kind == "b", "未知文件类型");
        require(policy == "add" || policy == "replace", "未知合并动作");
        require(!path.empty() && path.size() <= 4096, "路径为空或超过 4096 字节");
        require(paths.insert(path).second, "清单中含重复路径");
        for (;;) {
            size_t end = path.find('/');
            if (end == string_view::npos) break;
            string part(path.substr(0, end));
            validName(part);
            parent = directory(v, parent, part);
            path.remove_prefix(end+1);
        }
        string name(path);
        validName(name);
        if (kind == "d") {
            require(policy == "add" && line.empty(), "目录仅允许创建或复用，不能含正文");
            directory(v, parent, name);
            return;
        }

        bytes += line.size()/2;
        require(bytes <= N*LARGE_BLOCK, "合并的文件内容超过 1 MiB");
        string data = fromHex(line);
        bool binary = kind == "b";
        if (!binary) chars(data, false);
        int id = v.find(parent, name);
        int blocks = v.need(data.size());
        if (policy == "add") {
            require(id == END, "新增路径已存在 " + name);
            additions.push_back({END, parent, blocks, name, std::move(data), binary});
        } else {
            require(id != END && v.e[id].type == FILE_NODE, "替换目标不是已有文件 " + name);
            if (v.e[id].binary == binary && v.read(id) == data) return;
            updates.push_back({id, parent, blocks, name, std::move(data), binary});
        }
    }

    void apply(Volume& v, int cwd, const Fields& fields) {
        auto i = fields.find("manifest");
        require(i != fields.end() && !i->second.empty(), "合并清单不能为空");
        string_view manifest = i->second;
        expanded = flag(fields, "expand") && v.blockSize == BLOCK;
        if (expanded) v.expand();
        if (flag(fields, "trim")) {
            int freeBefore = v.available();
            v.trim();
            trimmed = v.available() - freeBefore;
        }

        set<string_view> paths;
        size_t bytes = 0;
        for (int row = 1;; ++row) {
            require(row <= 512, "一次最多合并 512 项");
            size_t end = manifest.find('\n');
            try {
                plan(v, cwd, manifest.substr(0, end), paths, bytes);
            } catch (const runtime_error& e) {
                throw runtime_error("合并清单第 " + to_string(row) + " 项，" + e.what());
            }
            if (end == string_view::npos) break;
            manifest.remove_prefix(end+1);
        }

        // 满盘时，先回收所有缩短文件的链尾，再允许增长。原槽号、创建时间和
        // 公共链前缀保留。新增文件排在最后，避免抢占待更新文件所需的块。
        for (const auto& w : updates)
            if (w.blocks < v.e[w.id].length) v.resize(w.id, w.blocks);
        for (const auto& w : updates) {
            if (w.blocks > v.e[w.id].length) v.resize(w.id, w.blocks);
            v.e[w.id].binary = w.binary;
            v.store(w.id, w.data);
        }
        for (const auto& w : additions) {
            // create 再次检查同名，覆盖清单后续行创建了同名隐式目录的情况。
            int id = v.create(w.parent, w.name, FILE_NODE, w.blocks);
            v.e[id].binary = w.binary;
            v.store(id, w.data);
        }
    }

    bool changed() const {
        return expanded || trimmed || dirs || !updates.empty() || !additions.empty();
    }
    string summary() const {
        return "已合并目录，新增 " + to_string(additions.size()) + " 个文件、" +
               to_string(dirs) + " 个目录，更新 " + to_string(updates.size()) + " 个文件";
    }
};
