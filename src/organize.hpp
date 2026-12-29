#pragma once
// 按目录项槽号整理普通文件。Studio 已校验会话版本，避免复用槽号后误操作。
// 预览和提交都在卷副本上执行此流程，预览结果不充当写入凭据。
struct FileBatch {
    struct Item {
        int id, source, target;
        string name;
        bool changed;
    };
    vector<Item> items;
    int changed = 0;
    const char* label = "";

    static int slotNumber(string_view s, const Volume& v) {
        // 根目录是 0，普通槽号最多 999。拒绝空值、前导零、负数和多余字符。
        require(!s.empty() && s.size() <= 3 && (s.front() != '0' || s.size() == 1)
                && s.find_first_not_of("0123456789") == string_view::npos, "无效的目录项编号");
        int id = 0;
        for (char c : s) id = id*10 + (c-'0');
        require(id < int(v.e.size()), "目录项编号越界");
        return id;
    }

    static bool directory(const FCB& f) {
        return f.type == DIR && f.name != "." && f.name != "..";
    }

    void apply(Volume& v, const Fields& fields) {
        require(fields.count("kind") && fields.count("plan"), "缺少操作类型或整理清单");
        const auto& kind = fields.at("kind");
        if (kind == "rename") label = "批量重命名";
        else if (kind == "move") label = "批量移动";
        else if (kind == "copy") label = "批量复制";
        else if (kind == "delete") label = "批量删除";
        else throw runtime_error("未知的批量操作");
        int dest = END;
        if (kind == "move" || kind == "copy") {
            require(fields.count("dest"), "请指定目标目录");
            dest = slotNumber(fields.at("dest"), v);
            require(directory(v.e[dest]), "请选择有效的目标目录");
        } else require(!fields.count("dest"), "本操作无需指定目标目录");

        // 普通文件没有父指针。从合法目录的同级链一次性构建反向索引。
        vector<int> parent(v.e.size(), END);
        int freeSlots = LIMIT - int(v.e.size());
        for (int d = 0; d < int(v.e.size()); ++d) {
            if (v.e[d].type == EMPTY) ++freeSlots;
            if (directory(v.e[d]))
                for (int i = v.first(d); i != END; i = v.e[i].next) parent[i] = d;
        }
        string_view plan = fields.at("plan");
        require(!plan.empty(), "请先选择文件");
        vector<bool> picked(v.e.size(), false);
        int need = 0;
        for (;;) {
            require(items.size() < 512, "每批最多整理 512 个文件");
            size_t end = plan.find('\n');
            auto line = plan.substr(0, end);
            size_t tab = line.find('\t');
            try {
                require((tab == string_view::npos) == (kind == "delete"), "整理清单格式错误");
                int id = slotNumber(line.substr(0, tab), v);
                const auto& f = v.e[id];
                require(f.type == FILE_NODE && parent[id] != END, "只能选择已有普通文件");
                require(!picked[id], "同一文件不能重复选择");
                picked[id] = true;
                string name;
                if (kind != "delete") {
                    name = string(line.substr(tab+1));
                    validName(name);
                }
                int target = kind == "rename" ? parent[id] : dest;
                bool modify = kind == "copy" || target != parent[id] || f.name != name;
                if (modify) ++changed;
                if (kind == "copy") need += v.need(f.bytes);
                items.push_back({id, parent[id], target, std::move(name), modify});
            } catch (const runtime_error& e) {
                throw runtime_error("整理清单第 " + to_string(items.size()+1) + " 项，" + e.what());
            }
            if (end == string_view::npos) break;
            plan.remove_prefix(end+1);
        }

        // 以最终 (父目录, 名称) 为唯一键。移动和改名先从候选集合排除全部源项，
        // 允许 A→B、B→A 及更长的循环。复制保留全部源项，禁止覆盖已有条目。
        if (kind != "delete") {
            set<pair<int, string>> names;
            for (int i = 0; i < int(parent.size()); ++i)
                if (parent[i] != END && (!picked[i] || kind == "copy"))
                    names.emplace(parent[i], v.e[i].name);
            for (const auto& x : items)
                require(names.emplace(x.target, x.name).second, "目标目录中名称冲突 " + x.name);
        }
        if (!changed) return;
        if (kind == "copy") {
            require(int(items.size()) <= freeSlots, "目录项不足，还差 " +
                    to_string(int(items.size())-freeSlots) + " 个空槽");
            require(need <= v.available(), "磁盘空间不足，还差 " +
                    to_string(need-v.available()) + " 个块");
            for (const auto& x : items)
                v.importFile(dest, x.name, v.read(x.id), v.e[x.id].binary);
            return;
        }

        // 一趟摘除所有将离开原目录的文件。相邻项连续摘链时前驱保持不变。
        // 同目录改名只更新名称，可保留原顺序、槽位、时间和块链。
        if (kind != "rename") {
            for (int d = 0; d < int(v.e.size()); ++d) {
                if (!directory(v.e[d]) || d == dest) continue;
                int prev = v.upEntry(d);
                while (v.e[prev].next != END) {
                    int id = v.e[prev].next;
                    if (!picked[id]) { prev = id; continue; }
                    v.e[prev].next = v.e[id].next;
                    v.e[id].next = END;
                    if (kind == "delete") {
                        v.resize(id, 0);
                        v.e[id] = {};
                    }
                }
            }
        }
        if (kind == "delete") return;
        int tail = END;
        if (kind == "move") {
            tail = v.upEntry(dest);
            while (v.e[tail].next != END) tail = v.e[tail].next;
        }
        for (const auto& x : items) {
            v.e[x.id].name = x.name;
            if (x.source != x.target) {
                v.e[tail].next = x.id;
                tail = x.id;
            }
        }
    }

    string preview(const Volume& before, const Volume& after) const {
        // 目录没有参与批量操作，前后共用路径前缀，删除的目标路径为空。
        map<int, string> prefix{{0, "/"}, {END, ""}};
        auto path = [&](int d, const string& name) {
            auto& start = prefix[d];
            if (d != END && start.empty()) start = before.path(d) + "/";
            return jsonText(start + name);
        };
        ostringstream out;
        out << boolalpha << "{\"ok\":true,\"changed\":" << changed
            << ",\"freeBefore\":" << before.available() << ",\"freeAfter\":" << after.available()
            << ",\"files\":[";
        bool comma = false;
        for (const auto& x : items) {
            if (comma) out << ',';
            out << "{\"id\":" << x.id << ",\"oldPath\":" << path(x.source, before.e[x.id].name)
                << ",\"newPath\":" << path(x.target, x.name)
                << ",\"changed\":" << x.changed << '}';
            comma = true;
        }
        return out.str() + "]}";
    }
};
