#pragma once
// 由 studio.cpp 在 jsonText 之后引入。单个本地卷对应一份编辑草稿。
// 草稿不占模拟盘数据块，也不参与卷历史、撤销栈或镜像导出。
namespace drafts {
constexpr const char* file = "vdisk.draft";
constexpr const char* temp = "vdisk.draft.tmp";
constexpr size_t textLimit = N * LARGE_BLOCK, pathLimit = LIMIT * 256;
constexpr const char* corrupt = "草稿格式错误或校验失败，可先另存 vdisk.draft 再清理";
constexpr const char* conflict = "草稿已变化，请重新查看草稿后再操作";

// 返回 false 仅表示文件不存在。链接、过大文件、读失败一律保留现场。
bool load(string& raw) {
    if (!storage::regular(file)) return false;
    error_code ec;
    auto length = fs::file_size(file, ec);
    require(!ec && length <= textLimit * 2 + pathLimit + 512,
            "草稿过大或无法访问，请先移走 vdisk.draft");
    raw.resize(size_t(length));
    ifstream in(file, ios::binary);
    require(bool(in.read(raw.data(), streamsize(raw.size()))) && in.peek() == EOF,
            "无法完整读取草稿文件");
    return true;
}

// 目录项有同级、下级指针，普通文件没有父指针，故沿各目录的有效链定位。
string pathOf(const Volume& v, int id) {
    if (id <= 0 || id >= int(v.e.size()) || v.e[id].type != FILE_NODE ||
        v.e[id].binary) return {};
    for (int d = 0; d < int(v.e.size()); ++d) {
        const auto& e = v.e[d];
        if (e.type != DIR || e.name == "." || e.name == "..") continue;
        for (int i = v.first(d); i != END; i = v.e[i].next)
            if (i == id) return (d ? v.path(d) : "") + "/" + v.e[id].name;
    }
    return {};
}

struct Draft {
    int id = END;
    string path, created, original, text, token, saved;

    // 改名、移动、外部改写或槽位被其他文件复用后，不给出直接写回的目标。
    bool matches(const Volume& v) const {
        return pathOf(v, id) == path && v.e[id].created == created && v.read(id) == original;
    }

    // 路径、原文和草稿按字节长度存放，保留 BOM、换行及正文中的任意分隔符。
    string encode() const {
        ostringstream head;
        head << "VFSD1 " << id << ' ' << token << ' ' << quoted(created) << ' '
             << quoted(saved) << ' ' << path.size() << ' ' << original.size()
             << ' ' << text.size() << '\n';
        string raw = head.str() + path + original + text;
        raw += "\nADLER32 " + to_string(Volume::checksum(raw)) + "\n";
        return raw;
    }

    static Draft decode(const string& raw) {
        Draft d;
        auto end = raw.find('\n');
        require(end < 256, corrupt);
        istringstream head(raw.substr(0, end));
        string tag;
        size_t p, a, b;
        require((head >> tag >> d.id >> d.token >> quoted(d.created) >> quoted(d.saved)
                      >> p >> a >> b) && tag == "VFSD1" && d.id > 0 && d.id < LIMIT &&
                d.token.size() <= 64 && d.token.find_first_not_of("0123456789-") == string::npos &&
                d.created.size() == 19 && d.saved.size() == 19 &&
                p >= 2 && p <= pathLimit && a <= textLimit && b <= textLimit &&
                end + 1 + p + a + b < raw.size(), corrupt);
        d.path = raw.substr(end+1, p);
        d.original = raw.substr(end+1+p, a);
        d.text = raw.substr(end+1+p+a, b);
        require(d.path.front() == '/' && raw == d.encode(), corrupt);
        for (const string* s : {&d.path, &d.created, &d.saved, &d.original, &d.text})
            chars(*s, false);
        return d;
    }
};

// 校验失败的草稿没有可信的版本号，清理时要求用户确认刚查看过的那份坏文件。
string brokenToken(const string& raw) {
    return "broken-" + to_string(raw.size()) + "-" + to_string(Volume::checksum(raw));
}

string status(bool live) {
    string raw, error, clearToken;
    bool exists = false;
    if (live) {
        try {
            if ((exists = load(raw))) Draft::decode(raw);
        } catch (const runtime_error& e) {
            if (exists) clearToken = brokenToken(raw);
            exists = true;
            error = e.what();
        }
    }
    return string(",\"hasDraft\":") + (exists ? "true" : "false") +
        ",\"draftError\":" + jsonText(error) + ",\"draftClearToken\":" + jsonText(clearToken);
}

string respond(const Shell& sh, Fields& f) {
    require(!sh.demo, "沙盒不读写本地草稿");
    const string& op = f.at("op");
    const auto& v = sh.vol;
    string raw;
    const bool exists = load(raw);
    if (op == "draft") {
        require(exists, "本盘暂无草稿");
        Draft d = Draft::decode(raw);
        return "{\"ok\":true,\"id\":" + to_string(d.matches(v) ? d.id : END) +
               ",\"path\":" + jsonText(d.path) + ",\"created\":" + jsonText(d.created) +
               ",\"original\":" + jsonText(d.original) + ",\"text\":" + jsonText(d.text) +
               ",\"token\":" + jsonText(d.token) + ",\"time\":" + jsonText(d.saved) + "}";
    }
    // rev 由 Studio::respond 统一校验。草稿自有令牌，两个标签页不能互相覆盖。
    require(f.count("rev"), "缺少会话版本，请重新打开编辑器");
    if (op == "draftClear") {
        require(exists, "本盘暂无草稿");
        string expected;
        try { expected = Draft::decode(raw).token; }
        catch (const runtime_error&) { expected = brokenToken(raw); }
        string current;
        require(expected == f["token"] && load(current) && current == raw, conflict);
        require(std::remove(file) == 0, "草稿未清理，请检查文件权限或占用情况");
        return "{\"ok\":true}";
    }
    require(op == "draftSave" && f.count("text") && f.count("id"), "缺少正文或文件编号");
    require(f.at("text").size() <= textLimit, "草稿正文最多 1 MiB");
    chars(f.at("text"), false);
    Draft d;
    if (exists) {
        d = Draft::decode(raw);
        require(f["token"] == d.token, conflict);
        require(f["id"] == to_string(d.id) && d.matches(v),
                "原文件已变化，无法继续覆盖草稿，请另存副本");
    } else {
        require(f["token"].empty(), conflict);
        for (int i = 1; i < int(v.e.size()); ++i)
            if (to_string(i) == f["id"]) { d.id = i; break; }
        d.path = pathOf(v, d.id);
        require(!d.path.empty(), "只能为当前卷的文本文件暂存草稿");
        d.created = v.e[d.id].created;
        d.original = v.read(d.id);
    }
    d.text = std::move(f.at("text"));
    d.saved = now();
    static uint64_t serial = 0;
    d.token = to_string(Clock::now().time_since_epoch().count()) + "-" +
              to_string(GetCurrentProcessId()) + "-" + to_string(++serial);
    storage::Staged staged(temp, d.encode());
    string current;
    require(load(current) == exists && current == raw, conflict);
    staged.commit(file, exists);
    return "{\"ok\":true,\"token\":" + jsonText(d.token) + ",\"time\":" + jsonText(d.saved) + "}";
}
} // namespace drafts
