#pragma once
// 在 Studio 的单线程请求循环中使用。项目名只对应固定目录下的一层子目录。
struct Projects {
    const fs::path home = fs::current_path();
    const fs::path library = home / L"项目磁盘";
    string current;                         // 默认盘与沙盒均为空串，由 sh.demo 区分
    static constexpr size_t limit = 24;

    static void checkName(const string& name) {
        require(!name.empty() && name.size() <= 72 && name.front() != ' ' && name.back() != ' ',
                "项目名限 1 到 24 个字符，首尾不能有空格");
        auto text = fs::u8path(name).wstring();
        require(text.size() <= 24, "项目名最多 24 个字符");
        for (wchar_t c : text)
            require((c >= 0x3400 && c <= 0x4dbf) || (c >= 0x4e00 && c <= 0x9fff) ||
                    (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') ||
                    wstring_view(L" -_()（）").find(c) != wstring_view::npos,
                    "项目名仅支持汉字、英文字母、数字、空格、括号、短横线和下划线");
        string key = upperAscii(name);
        bool device = key.size() == 4 && (key.substr(0, 3) == "COM" || key.substr(0, 3) == "LPT")
                      && key[3] >= '0' && key[3] <= '9';
        require(!device && key != "默认盘" && key != "CON" && key != "PRN" &&
                key != "AUX" && key != "NUL", "项目名为保留名称");
    }

    // 持有目录句柄直至检查与访问结束，禁止重命名或删除。绝不跟随重解析点。
    struct Handle {
        HANDLE h = INVALID_HANDLE_VALUE;
        Handle() = default;
        Handle(const Handle&) = delete;
        Handle& operator=(const Handle&) = delete;
        ~Handle() { if (h != INVALID_HANDLE_VALUE) CloseHandle(h); }
        void pin(const fs::path& folder) {
            h = CreateFileW(folder.c_str(), FILE_READ_ATTRIBUTES, FILE_SHARE_READ | FILE_SHARE_WRITE,
                            nullptr, OPEN_EXISTING, FILE_FLAG_OPEN_REPARSE_POINT |
                            FILE_FLAG_BACKUP_SEMANTICS, nullptr);
            BY_HANDLE_FILE_INFORMATION info{};
            require(h != INVALID_HANDLE_VALUE && GetFileInformationByHandle(h, &info) &&
                    (info.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) &&
                    !(info.dwFileAttributes & FILE_ATTRIBUTE_REPARSE_POINT),
                    "项目目录不可访问或含链接，请检查项目磁盘目录");
        }
    };

    // 使用枚举得到的完整文件名，拒绝 Windows 短文件名别名与异名访问。
    vector<string> names(Handle& root, bool create = false) const {
        if (GetFileAttributesW(library.c_str()) == INVALID_FILE_ATTRIBUTES) {
            require(GetLastError() == ERROR_FILE_NOT_FOUND, "无法检查项目磁盘目录");
            if (!create) return {};
            require(CreateDirectoryW(library.c_str(), nullptr) || GetLastError() == ERROR_ALREADY_EXISTS,
                    "无法创建项目磁盘目录");
        }
        root.pin(library);
        vector<string> result;
        error_code ec;
        for (fs::directory_iterator it(library, ec), end; !ec && it != end; it.increment(ec)) {
            const auto& path = it->path();
            DWORD a = GetFileAttributesW(path.c_str());
            if (a == INVALID_FILE_ATTRIBUTES || !(a & FILE_ATTRIBUTE_DIRECTORY)) continue;
            try {
                string s = path.filename().u8string();
                checkName(s);
                result.push_back(s);
            } catch (const runtime_error&) { continue; } // 跳过外部放入的无效名称
        }
        require(!ec, "无法列出项目磁盘");
        sort(result.begin(), result.end());
        return result;
    }

    fs::path locate(const string& name, bool create, Handle& root, Handle& folder) const {
        if (name.empty() && !create) return home;
        checkName(name);
        auto list = names(root, create);
        auto path = library / fs::u8path(name);
        if (create) {
            require(list.size() < limit, "最多创建 24 个命名项目，请先整理项目磁盘目录");
            for (const string& item : list)
                require(upperAscii(item) != upperAscii(name), "同名项目已存在");
            require(CreateDirectoryW(path.c_str(), nullptr) != 0, "项目名已占用或没有创建权限");
        } else require(find(list.begin(), list.end(), name) != list.end(), "未找到指定项目");
        folder.pin(path);
        return path;
    }

    // 跨盘查看只读同一个句柄上的字节。即使另一实例刚刚替换了文件，也不会拼接两个版本。
    static bool openFile(const fs::path& path, Handle& file, BY_HANDLE_FILE_INFORMATION& info) {
        file.h = CreateFileW(path.c_str(), GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_DELETE,
                             nullptr, OPEN_EXISTING, FILE_FLAG_OPEN_REPARSE_POINT, nullptr);
        if (file.h == INVALID_HANDLE_VALUE && GetLastError() == ERROR_FILE_NOT_FOUND) return false;
        require(file.h != INVALID_HANDLE_VALUE && GetFileInformationByHandle(file.h, &info) &&
                info.nNumberOfLinks == 1 && !(info.dwFileAttributes & (FILE_ATTRIBUTE_DIRECTORY |
                FILE_ATTRIBUTE_REPARSE_POINT | FILE_ATTRIBUTE_DEVICE)), "项目文件不可访问或含链接");
        return true;
    }

    static Volume load(const Handle& file, const BY_HANDLE_FILE_INFORMATION& info) {
        require(!info.nFileSizeHigh && info.nFileSizeLow <= IMAGE_LIMIT, "项目镜像文件异常");
        string raw(info.nFileSizeLow, '\0');
        DWORD n = 0;
        require(ReadFile(file.h, raw.data(), info.nFileSizeLow, &n, nullptr) && n == info.nFileSizeLow,
                "无法完整读取项目镜像");
        Volume v;
        v.deserialize(raw);
        return v;
    }

    static bool read(const fs::path& path, Volume* v) {
        Handle file;
        BY_HANDLE_FILE_INFORMATION info{};
        if (!openFile(path, file, info)) return false;
        if (v) *v = load(file, info);
        return true;
    }

    string image(const string& name, bool sandbox) const {
        require(sandbox || current != name, "请选择其他项目盘");
        Handle root, folder;
        auto path = locate(name, false, root, folder);
        Volume v;
        require(read(path / disk, &v), "项目镜像不存在");
        return "{\"ok\":true,\"image\":" + jsonText(v.serialize()) + "}";
    }

    // 缓存只含数字摘要。每轮都从新句柄核实文件身份、时间、大小与链接数；
    // 缺少可靠的变化时间时退回完整检查。挂载、跨盘提取及恢复不读取这份缓存。
    struct Summary {
        array<LONGLONG, 8> key{};
        int files = 0, dirs = 0, bytes = 0, used = 0, blockSize = BLOCK;
        bool identify(const Handle& file, const BY_HANDLE_FILE_INFORMATION& info) {
            FILE_BASIC_INFO times{};
            if ((!info.nFileIndexHigh && !info.nFileIndexLow) ||
                !GetFileInformationByHandleEx(file.h, FileBasicInfo, &times, sizeof times) ||
                !times.ChangeTime.QuadPart) return false;
            key = {info.dwVolumeSerialNumber, info.nFileIndexHigh, info.nFileIndexLow,
                   info.nFileSizeHigh, info.nFileSizeLow, times.CreationTime.QuadPart,
                   times.LastWriteTime.QuadPart, times.ChangeTime.QuadPart};
            return true;
        }
        void count(const Volume& v) {
            used = N - v.available();
            blockSize = v.blockSize;
            for (size_t i = 1; i < v.e.size(); ++i) {
                const auto& e = v.e[i];
                if (e.type == FILE_NODE) { ++files; bytes += e.bytes; }
                if (e.type == DIR && e.name != "." && e.name != "..") ++dirs;
            }
        }
    };
    map<string, Summary> cache;

    string list(bool refresh = false) {
        ostringstream out;
        out << boolalpha << "{\"ok\":true,\"projects\":[";
        Handle root;
        auto entries = names(root);
        entries.insert(entries.begin(), "");
        map<string, Summary> next;
        int reused = 0;
        for (const auto& name : entries) {
            if (!name.empty()) out << ',';
            string error;
            Summary stats;
            bool exists = false, hasDraft = false;
            try {
                Handle folder, file;
                auto path = name.empty() ? home : library / fs::u8path(name);
                if (!name.empty()) folder.pin(path);
                BY_HANDLE_FILE_INFORMATION info{};
                try { hasDraft = read(path / L"vdisk.draft", nullptr); }
                catch (const runtime_error&) {} // 独立草稿文件异常不影响主盘
                if (openFile(path / disk, file, info)) {
                    bool reliable = stats.identify(file, info);
                    auto prev = cache.find(name);
                    if (!refresh && reliable && prev != cache.end() && stats.key == prev->second.key) {
                        stats = prev->second;
                        ++reused;
                    } else {
                        stats.count(load(file, info));
                    }
                    exists = true;
                    if (reliable && next.size() < limit + 1) next.emplace(name, stats);
                } else require(name.empty(), "项目镜像不存在");
            } catch (const runtime_error& ex) { error = ex.what(); }
            out << "{\"name\":" << jsonText(name) << ",\"files\":" << stats.files
                << ",\"dirs\":" << stats.dirs << ",\"bytes\":" << stats.bytes
                << ",\"used\":" << stats.used << ",\"blockSize\":" << stats.blockSize
                << ",\"exists\":" << exists << ",\"hasDraft\":" << hasDraft
                << ",\"error\":" << jsonText(error) << '}';
        }
        cache.swap(next); // 已删除、无法读取或校验失败的项目不保留摘要
        return out.str() + "],\"reused\":" + to_string(reused) + "}";
    }

    // vfs.hpp 统一使用相对文件名。持有原盘锁，先验证目标位置、获取新锁、读盘或建盘；
    // 全部成功后才交换锁与卷。任何一步失败都回到原目录，保留原卷、目录与会话历史。
    void mount(Console& owner, Shell& sh, bool& quit, string name, int size = 0, bool clone = false) {
        require(!clone || sh.vol.blockSize == size, "复制时应使用原盘块大小");
        bool creating = size != 0;
        bool same = !creating && !sh.demo && name == current;
        Shell next(true);
        next.demo = false;
        if (clone) next.vol = sh.vol;
        else if (size == LARGE_BLOCK) next.vol.expand();
        Handle root, folder;
        auto previous = fs::current_path();
        auto path = locate(name, creating, root, folder);
        require(SetCurrentDirectoryW(path.c_str()) != 0, "无法进入项目目录");
        try {
            Console pending;
            if (!same) pending.lockDisk();
            if (creating) next.vol.save();
            else if (name.empty()) next.vol.load();
            else next.vol.deserialize(storage::diskBytes()); // 丢失的命名盘不能静默重建
            if (!same) swap(pending.lock, owner.lock);
            sh = std::move(next);
            current.swap(name);
        } catch (...) {
            if (!SetCurrentDirectoryW(previous.c_str())) {
                quit = true; // 操作系统已无法恢复原工作目录，禁止后续写入
                throw runtime_error("原目录已不可访问，服务将关闭，请检查磁盘后重新打开");
            }
            throw;
        }
    }
};
