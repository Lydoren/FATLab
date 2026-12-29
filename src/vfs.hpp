#pragma once
// 文件管理系统 | C++17。目录项通过下标相连，模拟盘不读写同名真实文件。
#include <algorithm>
#include <array>
#include <cctype>
#include <cstdio>
#include <ctime>
#include <cstdint>
#include <iterator>
#include <string_view>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <set>
#include <sstream>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>
#ifdef _WIN32
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#else
#include <unistd.h>
#endif
using namespace std;
namespace fs = std::filesystem;
constexpr int N = 256, BLOCK = 64, LIMIT = 1000;
constexpr int LARGE_BLOCK = 4096, IMAGE_LIMIT = 4*1024*1024;
constexpr int END = -1, FREE = -2;       // FAT 链尾和空闲块
constexpr int EMPTY = 0, DIR = 1, FILE_NODE = 2;
inline constexpr const char* disk = "vdisk.dat";

inline void require(bool ok, string_view reason) {
    if (!ok) throw runtime_error(string(reason));
}

// 只使用工作目录下的固定文件名。拒绝目录、链接和 Windows 重解析点。
namespace storage {
inline bool regular(const char* path) {
#ifdef _WIN32
    DWORD attr = GetFileAttributesA(path);
    if (attr == INVALID_FILE_ATTRIBUTES) {
        require(GetLastError() == ERROR_FILE_NOT_FOUND, string("无法检查 ") + path);
        return false;
    }
    require(!(attr & (FILE_ATTRIBUTE_REPARSE_POINT | FILE_ATTRIBUTE_DIRECTORY |
            FILE_ATTRIBUTE_DEVICE)), string("请检查文件类型 ") + path);
#else
    auto status = fs::symlink_status(path);
    if (!fs::exists(status)) return false;
    require(fs::is_regular_file(status), string("请检查文件类型 ") + path);
#endif
    error_code ec;
    require(fs::hard_link_count(path, ec) == 1 && !ec,
            string("不能使用多重链接或不可访问的文件 ") + path);
    return true;
}

inline string diskBytes() {
    require(regular(disk), "本地存档已移走");
    const auto bytes = fs::file_size(disk);
    require(bytes <= IMAGE_LIMIT, "镜像文件异常");
    ifstream in(disk, ios::binary);
    string raw(size_t(bytes), '\0');
    require(bool(in.read(raw.data(), streamsize(raw.size()))) && in.peek() == EOF,
            "无法完整读取存档");
    return raw;
}

inline void publish(const char* from, const char* to, bool replace) {
    require(regular(from) && regular(to) == replace, string("目标文件已变化 ") + to);
#ifdef _WIN32
    require(!(GetFileAttributesA(from) & FILE_ATTRIBUTE_READONLY),
            string("文件只读，无法更新 ") + from);
    DWORD flags = MOVEFILE_WRITE_THROUGH | (replace ? MOVEFILE_REPLACE_EXISTING : 0);
    bool done = MoveFileExA(from, to, flags) != 0;
#else
    bool done = std::rename(from, to) == 0;
#endif
    if (!done) throw runtime_error(string("无法替换 ") + to + "，请检查目录写权限或文件占用情况");
}

// 独占新建，任何失败均不截断已有同名文件。仅清理本次创建且尚未发布的文件。
class Staged {
    const char* tmp;
public:
    Staged(const Staged&) = delete;
    Staged& operator=(const Staged&) = delete;
    Staged(const char* path, const string& raw) : tmp(path) {
        const string error = string("无法写入 ") + tmp + "，请检查同名文件、权限或可用空间";
#ifdef _WIN32
        HANDLE file = CreateFileA(tmp, GENERIC_WRITE, 0, nullptr, CREATE_NEW,
                                  FILE_ATTRIBUTE_NORMAL | FILE_FLAG_OPEN_REPARSE_POINT, nullptr);
        require(file != INVALID_HANDLE_VALUE, error);
        DWORD n = 0;
        bool done = WriteFile(file, raw.data(), DWORD(raw.size()), &n, nullptr)
                    && n == raw.size() && FlushFileBuffers(file);
        done = CloseHandle(file) && done;
#else
        FILE* file = std::fopen(tmp, "wbx");
        require(file != nullptr, error);
        bool done = std::fwrite(raw.data(), 1, raw.size(), file) == raw.size()
                    && std::fflush(file) == 0 && fsync(fileno(file)) == 0;
        done = std::fclose(file) == 0 && done;
#endif
        if (!done) { std::remove(tmp); throw runtime_error(error); }
    }
    void commit(const char* path, bool replace) {
        publish(tmp, path, replace);
        tmp = nullptr;
    }
    ~Staged() { if (tmp) std::remove(tmp); }
};
} // namespace storage

inline string now() {
    time_t t = time(nullptr);
    tm local{};
#ifdef _WIN32
    localtime_s(&local, &t);
#else
    localtime_r(&t, &local);
#endif
    ostringstream out;
    out << put_time(&local, "%Y-%m-%d %H:%M:%S");
    return out.str();
}

// 把 UTF-8 拆成单个码点，避免一个中文字符消耗三个问号。
inline vector<string_view> chars(string_view s, bool split = true) {
    vector<string_view> v;
    for (size_t i = 0; i < s.size();) {
        unsigned char c = s[i];
        size_t n = c < 128 ? 1 : c < 224 ? 2 : c < 240 ? 3 : 4;
        require((c < 128 || (c >= 194 && c <= 244)) && i+n <= s.size(),
                "请使用 UTF-8 编码");
        for (size_t j = 1; j < n; ++j)
            require((s[i+j] & 192) == 128, "UTF-8 续字节无效");
        if (n >= 3) {
            unsigned char b = s[i+1];
            require(!(c == 224 && b < 160) && !(c == 237 && b >= 160) &&
                    !(c == 240 && b < 144) && !(c == 244 && b >= 144),
                    "UTF-8 码点无效");
        }
        if (split) v.push_back(s.substr(i, n));
        i += n;
    }
    return v;
}

inline void validName(const string& s) {
    require(!s.empty() && s != "." && s != "..", "名称为空或为保留项");
    require(s.size() <= 255 && s.find_first_of("\\/:*?\"<>|") == string::npos
            && s.find("？") == string::npos && s.find("＊") == string::npos,
            "名称过长或含保留字符");
    require(s.front() != ' ' && s.back() != ' ', "名称首尾不能有空格");
    for (unsigned char c : s) require(c >= 32 && c != 127, "含控制字符");
    chars(s, false);
}

// dp[j] 表示已读模式能否匹配名称的前 j 个字符。
inline bool match(const string& pattern, const string& name) {
    auto text = chars(name);
    vector<int> dp(text.size()+1);
    dp[0] = 1;
    for (const auto& ch : chars(pattern)) {
        if (ch == "*" || ch == "＊") {
            // 星号可匹配空串，或在本行匹配结果上再消费一个字符。
            for (size_t j = 1; j < dp.size(); ++j)
                dp[j] = dp[j] || dp[j-1];
        } else {
            // 逆序更新，保留上一行尚未使用的状态。
            for (size_t j = text.size(); j > 0; --j)
                dp[j] = dp[j-1] && (ch == "?" || ch == "？" || ch == text[j-1]);
            dp[0] = 0;
        }
    }
    return dp.back() != 0;
}

struct FCB {
    string name, created;
    int type = EMPTY, next = END, child = END;
    int start = END, length = 0, bytes = 0; // 已分配块数与有效字节数独立
    bool binary = false;                  // 由导入方式决定，与扩展名无关
};

struct Volume {
    vector<FCB> e;                  // 根项固定为 0，删除后槽位可复用
    array<unsigned char, N/8> bitmap{};
    array<int, N> fat{};
    int blockSize = BLOCK;
    vector<char> data = vector<char>(N*BLOCK); // 堆上连续存放物理块，避免大栈帧
    bool best = false;

    char* block(int b) { return data.data() + b*blockSize; }
    const char* block(int b) const { return data.data() + b*blockSize; }
    int need(size_t bytes) const {
        require(bytes <= data.size(), "磁盘空间不足");
        return (int(bytes)+blockSize-1)/blockSize;
    }

    bool used(int b) const {
        return (bitmap[b/8] & (128 >> (b%8))) != 0;
    }
    void mark(int b, bool busy) {
        int mask = 128 >> (b%8);
        auto& a = bitmap[b/8];
        a = static_cast<unsigned char>(busy ? a | mask : a & ~mask);
    }
    int available() const {
        int n = 0;
        for (int b = 0; b < N; ++b) if (!used(b)) ++n;
        return n;
    }
    int slot(FCB item) {
        for (int i = 0; i < int(e.size()); ++i)
            if (e[i].type == EMPTY) { e[i] = item; return i; }
        require(e.size() < LIMIT, "目录项表已满");
        e.push_back(item);
        return int(e.size()) - 1;
    }
    // 每个目录显式拥有两个特殊项，其 child 分别指向自身、父目录。
    void initDir(int id, int parent) {
        string t = e[id].created;
        int dot = slot({".", t, DIR, END, id});
        int up = slot({"..", t, DIR, END, parent});
        e[dot].next = up;
        e[id].child = dot;
    }
    void format() {
        *this = Volume{};
        fat.fill(FREE);
        slot({"/", now(), DIR});
        initDir(0, 0);
    }
    int upEntry(int d) const { return e[e[d].child].next; }
    int first(int d) const { return e[upEntry(d)].next; }
    int parent(int d) const { return e[upEntry(d)].child; }

    string path(int d) const {
        string s;
        for (; d != 0; d = parent(d)) s = "/" + e[d].name + s;
        return s.empty() ? "/" : s;
    }
    int find(int d, const string& name) const {
        for (int i = first(d); i != END; i = e[i].next)
            if (e[i].name == name) return i;
        return END;
    }
    int lookup(int d, const string& name, int type = EMPTY) const {
        validName(name);
        int i = find(d, name);
        require(i != END, "找不到 " + name);
        require(type == EMPTY || e[i].type == type, "文件和目录类型不符");
        return i;
    }
    int resolve(int d, string s) const {
        require(!s.empty(), "路径不能为空");
        replace(s.begin(), s.end(), '\\', '/');
        if (s.front() == '/') d = 0;
        istringstream in(s);
        for (string part; getline(in, part, '/');) {
            if (part.empty() || part == ".") continue;
            if (part == "..") { d = parent(d); continue; }
            int i = find(d, part);
            require(i != END && e[i].type == DIR, "目录不存在 " + part);
            d = i;
        }
        return d;
    }

    // BEST 从完整空闲区中选最短可用区，等长取低地址。
    // 若找不到连续区，和 FIRST 一样按块号递增收集，允许跨段。
    vector<int> reserve(int n) const {
        require(n >= 0 && n <= N, "磁盘空间不足");
        int start = 0, shortest = N+1;
        if (best && n > 0) {
            for (int i = 0; i < N;) {
                if (used(i)) { ++i; continue; }
                int left = i;
                while (i < N && !used(i)) ++i;
                if (i-left >= n && i-left < shortest) {
                    shortest = i-left;
                    start = left;
                }
            }
        }
        vector<int> ids;
        for (int i = start; i < N && int(ids.size()) < n; ++i)
            if (!used(i)) ids.push_back(i);
        require(int(ids.size()) == n, "磁盘空间不足");
        return ids;
    }

    // 保留已有链的公共前缀。扩容时先选齐差额，缩容时清零尾块。
    void resize(int id, int n) {
        require(n >= 0 && n <= N, "块数越界");
        auto& f = e[id];
        int* link = &f.start;
        for (int k = 0; k < min(n, f.length); ++k) link = &fat[*link];
        for (int b = *link; b != END;) {
            int next = fat[b];
            fat[b] = FREE;
            fill_n(block(b), blockSize, '\0');
            mark(b, false);
            b = next;
        }
        for (int b : reserve(max(0, n-f.length))) {
            *link = b;
            link = &fat[b];
            mark(b, true);
        }
        *link = END;
        f.length = n;
    }

    // 先按链重组原始字节，不能在块边界解码文本或以 NUL 截断二进制。
    string read(int id) const {
        const auto& f = e.at(id);
        require(f.type == FILE_NODE, "仅可读取文件");
        string s;
        s.reserve(f.bytes);
        for (int b = f.start; b != END && int(s.size()) < f.bytes; b = fat[b])
            s.append(block(b), min(blockSize, f.bytes-int(s.size())));
        return s;
    }
    void store(int id, const string& s) {
        require(need(s.size()) <= e[id].length, "块链容量不足");
        e[id].bytes = int(s.size());
        size_t pos = 0;
        for (int b = e[id].start; b != END; b = fat[b]) {
            size_t len = min(size_t(blockSize), s.size()-pos);
            copy_n(s.data()+pos, len, block(b));
            fill(block(b)+len, block(b)+blockSize, '\0');
            pos += len;
        }
    }
    void write(int id, const string& s, bool append) {
        require(!e[id].binary, "二进制文件不支持文本写入");
        string t = append ? read(id) + s : s;
        int n = need(t.size());
        chars(t, false);                  // 在分配之前验证完整的 UTF-8 文本
        resize(id, n);
        store(id, t);
    }

    // 每个文件按原链顺序重新铺入大块，原有槽号、块号和分配量不变。
    void expand() {
        require(blockSize == BLOCK, "当前卷已扩容");
        Volume next = *this;
        next.blockSize = LARGE_BLOCK;
        next.data.assign(N*LARGE_BLOCK, 0);
        for (int i = 0; i < int(e.size()); ++i)
            if (e[i].type == FILE_NODE) next.store(i, read(i));
        *this = std::move(next);
    }

    int create(int d, const string& name, int type, int n) {
        validName(name);
        int tail = upEntry(d);
        while (e[tail].next != END) {
            tail = e[tail].next;
            require(e[tail].name != name, "名称已存在 " + name);
        }
        if (type == FILE_NODE) require(n <= available(), "磁盘空间不足");
        int id = slot({name, now(), type});
        if (type == DIR) initDir(id, d);
        else resize(id, n);
        e[tail].next = id;
        return id;
    }
    int importFile(int d, const string& name, const string& raw, bool binary) {
        int n = need(raw.size());
        if (!binary) chars(raw, false);
        int id = create(d, name, FILE_NODE, n);
        e[id].binary = binary;
        store(id, raw);
        return id;
    }
    void erase(int d, const string& name, int type) {
        int id = lookup(d, name, type);
        int prev = upEntry(d);
        while (e[prev].next != id) prev = e[prev].next;
        if (type == DIR) {
            require(first(id) == END, "目录不为空");
            e[upEntry(id)] = {};
            e[e[id].child] = {};
        } else resize(id, 0);
        e[prev].next = e[id].next;
        e[id] = {};
    }
    void renameEntry(int d, const string& oldName, const string& name) {
        int id = lookup(d, oldName);
        validName(name);
        int other = find(d, name);
        require(other == END || other == id, "名称已存在 " + name);
        e[id].name = name;
    }
    void duplicate(int d, const string& src, const string& dest) {
        int id = lookup(d, src, FILE_NODE);
        int target = create(d, dest, FILE_NODE, e[id].length);
        e[target].binary = e[id].binary;
        store(target, read(id));          // 独立块链，复制后可分别修改
    }

    // 先沿目标的祖先链排除环，再从源目录摘链，挂到目标目录末端。
    void move(int d, const string& name, const string& dest) {
        int id = lookup(d, name);
        int target = resolve(d, dest);
        for (int p = target; p != 0; p = parent(p))
            require(p != id, "不能移入自身或后代目录");
        require(find(target, name) == END, "目标目录已有同名项");
        int prev = upEntry(d), tail = upEntry(target);
        while (e[prev].next != id) prev = e[prev].next;
        while (e[tail].next != END) tail = e[tail].next;
        e[prev].next = e[id].next;
        e[tail].next = id;
        e[id].next = END;
        if (e[id].type == DIR) e[upEntry(id)].child = target;
    }

    // 只回收每条链中完全没有有效数据的尾块，保留文件和链前缀。
    // 预分配可能是用户有意保留的空间，故此操作必须显式执行。
    void trim() {
        for (int i = 0; i < int(e.size()); ++i) {
            if (e[i].type != FILE_NODE) continue;
            int keep = need(e[i].bytes);
            if (keep < e[i].length) resize(i, keep);
        }
    }
    // 按槽号遍历文件，从只读旧卷搬入空数据区，避免重叠复制。
    void defrag() {
        const Volume old = *this;
        bitmap.fill(0);
        fat.fill(FREE);
        fill(data.begin(), data.end(), '\0');
        int next = 0;
        for (auto& f : e) {
            if (f.type != FILE_NODE || !f.length) continue;
            int b = f.start;
            f.start = next;
            while (b != END) {
                copy_n(old.block(b), blockSize, block(next));
                mark(next, true);
                b = old.fat[b];
                fat[next] = b == END ? END : next+1;
                ++next;
            }
        }
    }

    void stats() const {
        int files = 0, bytes = 0, jumps = 0, gaps = 0, longest = 0;
        for (const auto& f : e)
            if (f.type == FILE_NODE) { ++files; bytes += f.bytes; }
        for (int b = 0, run = 0; b < N; ++b) {
            if (fat[b] >= 0 && fat[b] != b+1) ++jumps;
            if (used(b)) run = 0;
            else {
                if (run == 0) ++gaps;
                longest = max(longest, ++run);
            }
        }
        cout << "策略 " << (best ? "BEST" : "FIRST") << "，文件 " << files
             << "，正文 " << bytes << " 字节，空闲 " << available() << "/256 块\n"
             << "空闲段 " << gaps << "，最大连续空闲 " << longest
             << " 块，非连续链接 " << jumps
             << "，每块 " << blockSize << " 字节\n";
    }

    // 从根目录重新推导可达项和块所有权，不依赖磁盘中的计数。
    void check() const {
        require((blockSize == BLOCK || blockSize == LARGE_BLOCK)
                && int(data.size()) == N*blockSize, "数据区容量异常");
        require(e.size() >= 3 && e.size() <= LIMIT, "槽位数异常");
        vector<int> seen(e.size());
        array<int, N> owner{};
        auto visit = [&](int i) {
            require(i >= 0 && i < int(e.size()) && !seen[i]++, "目录指针异常");
            const FCB& f = e[i];
            istringstream stamp(f.created);
            tm t{};
            stamp >> get_time(&t, "%Y-%m-%d %H:%M:%S");
            require(f.created.size() == 19 && !stamp.fail()
                    && stamp.peek() == EOF, "时间格式异常");
            if (f.type == DIR) {
                require(f.start == END && !f.length && !f.bytes && !f.binary,
                        "目录含文件属性");
            } else {
                require(f.type == FILE_NODE && f.child == END, "文件项异常");
                require(f.bytes >= 0 && f.bytes <= N*blockSize, "字节数越界");
                int n = 0;
                for (int b = f.start; b != END; b = fat[b]) {
                    require(b >= 0 && b < N && !owner[b]++, "块号越界或重复");
                    int count = clamp(f.bytes - n*blockSize, 0, blockSize);
                    for (int k = count; k < blockSize; ++k)
                        require(block(b)[k] == 0, "文件尾部填充异常");
                    ++n;
                }
                require(n == f.length, "FAT 链长不符");
                require(f.bytes <= n*blockSize, "有效字节数越界");
                if (!f.binary) chars(read(i), false);
            }
        };
        visit(0);
        require(e[0].name == "/" && e[0].next == END, "根目录异常");
        vector<pair<int,int>> dirs{{0,0}};
        for (size_t k = 0; k < dirs.size(); ++k) {
            auto [d,p] = dirs[k];
            require(e[d].type == DIR, "目录类型异常");
            int a = e[d].child;
            visit(a);
            int u = e[a].next;
            visit(u);
            require(e[a].type == DIR && e[u].type == DIR &&
                    e[a].name == "." && e[a].child == d &&
                    e[u].name == ".." && e[u].child == p, "特殊目录项异常");
            set<string> names;
            for (int i = first(d); i != END; i = e[i].next) {
                visit(i);
                validName(e[i].name);
                require(names.insert(e[i].name).second, "目录内重名");
                if (e[i].type == DIR) dirs.emplace_back(i, d);
            }
        }
        for (size_t i = 0; i < e.size(); ++i) {
            if (seen[i]) continue;
            const auto& f = e[i];
            require(f.type == EMPTY && f.name.empty() && f.created.empty() &&
                    f.next == END && f.child == END && f.start == END &&
                    !f.length && !f.bytes && !f.binary, "不可达或未清理的槽位");
        }
        for (int b = 0; b < N; ++b) {
            require(used(b) == bool(owner[b]) && (owner[b] || fat[b] == FREE),
                    "位示图与 FAT 不一致");
            if (!owner[b]) for (int k = 0; k < blockSize; ++k)
                require(block(b)[k] == 0, "空闲块中存在残留数据");
        }
    }

    // Adler-32 用于检出镜像中的偶发损坏。覆盖从首行到最后数据行的字节。
    static uint32_t checksum(string_view s) {
        uint32_t a = 1, b = 0;
        // 分段后取模，减少整卷重复校验的除法次数。4096 字节内两个累加器均不会溢出。
        while (!s.empty()) {
            auto part = s.substr(0, 4096);
            for (unsigned char c : part) {
                a += c;
                b += a;
            }
            a %= 65521;
            b %= 65521;
            s.remove_prefix(part.size());
        }
        return (b << 16) | a;
    }

    // 小块纯文本卷保留 VFS2。VFS3 用 "-" 表示全零块，省去每块尾零。
    string serialize() const {
        check();
        bool v3 = blockSize != BLOCK || any_of(e.begin(), e.end(),
            [](const FCB& f) { return f.binary; });
        ostringstream out;
        out << (v3 ? "VFS3 " : "VFS2 ") << e.size() << (best ? " BEST" : " FIRST");
        if (v3) out << ' ' << blockSize;
        out << '\n';
        for (auto x : bitmap) out << int(x) << ' ';
        out << '\n';
        for (int x : fat) out << x << ' ';
        out << '\n';
        for (const FCB& f : e) {
            out << f.type << ' ' << f.next << ' ' << f.child << ' '
                << f.start << ' ' << f.length << ' ' << f.bytes << ' ';
            if (v3) out << int(f.binary) << ' ';
            out << quoted(f.created) << ' ' << quoted(f.name) << '\n';
        }
        string raw = out.str();
        constexpr char hex[] = "0123456789abcdef";
        for (int b = 0; b < N; ++b) {
            int end = blockSize;
            if (v3) while (end && !block(b)[end-1]) --end;
            if (!end) raw += '-';
            for (int i = 0; i < end; ++i) {
                unsigned char x = block(b)[i];
                raw += hex[x >> 4];
                raw += hex[x & 15];
            }
            raw += '\n';
        }
        raw += "ADLER32 " + to_string(checksum(raw)) + "\n";
        return raw;
    }

    // 仅用于初次建盘和已保留损坏原件的启动修复。
    void save(bool replace = false) const {
        storage::Staged("vdisk.dat.tmp", serialize()).commit(disk, replace);
    }

    void load() {
        if (!storage::regular(disk)) { format(); save(); return; }
        deserialize(storage::diskBytes());
    }

    // 校验原始字节，再向临时卷解析。任一字段异常都不会改变当前卷。
    void deserialize(const string& raw) {
        require(!raw.empty() && raw.size() <= IMAGE_LIMIT, "镜像为空或大于 4 MiB");
        bool legacy = raw.compare(0, 5, "VFS1 ") == 0;
        size_t end = raw.size();
        if (!legacy) {
            auto pos = raw.rfind("\nADLER32 ");
            require(pos != string::npos, "缺失镜像校验值");
            end = pos+1;
            uint32_t sum = checksum(string_view(raw).substr(0, end));
            require(raw.substr(end) == "ADLER32 " + to_string(sum) + "\n",
                    "镜像校验失败");
        }
        Volume next;
        istringstream in(raw.substr(0, end));
        string tag, policy;
        int n;
        require((in >> tag >> n) && n >= 3 && n <= LIMIT, "存档头损坏");
        bool v3 = tag == "VFS3";
        require(legacy || tag == "VFS2" || v3, "不支持的镜像版本");
        if (!legacy) {
            in >> policy;
            require(policy == "FIRST" || policy == "BEST", "分配策略无效");
            next.best = policy == "BEST";
        }
        if (v3) {
            require((in >> next.blockSize) && (next.blockSize == BLOCK ||
                    next.blockSize == LARGE_BLOCK), "不支持的块大小");
            next.data.resize(N*next.blockSize);
        }
        next.e.resize(n);
        for (auto& a : next.bitmap) {
            int x;
            require((in >> x) && x >= 0 && x <= 255, "位示图损坏");
            a = static_cast<unsigned char>(x);
        }
        for (int& x : next.fat) in >> x;
        for (FCB& f : next.e) {
            in >> f.type >> f.next >> f.child >> f.start >> f.length;
            if (!legacy) in >> f.bytes;
            if (v3) {
                int binary;
                require((in >> binary) && (binary==0 || binary==1), "类型标志异常");
                f.binary = binary != 0;
            }
            in >> quoted(f.created) >> quoted(f.name);
            require(in && f.name.size() <= 255 && f.created.size() <= 19,
                    "目录项字段异常");
        }
        auto nibble = [](char c) {
            if ('0' <= c && c <= '9') return c-'0';
            if ('a' <= c && c <= 'f') return c-'a'+10;
            throw runtime_error("无效的十六进制数据");
        };
        if (!legacy) for (int b = 0; b < N; ++b) {
            string row;
            in >> row;
            if (v3 && row == "-") continue;
            int size = int(row.size());
            require(in && size > 0 && size%2 == 0 && size <= next.blockSize*2
                    && (v3 || size == BLOCK*2), "数据块长度异常");
            for (int i = 0; i < size/2; ++i)
                next.block(b)[i] = char(nibble(row[2*i])*16 + nibble(row[2*i+1]));
        }
        require(bool(in) && (in >> ws).eof(), "存档内容不完整或有多余数据");
        next.check();
        *this = std::move(next);
    }

    void list(int d, const string& pat) const {
        int count = 0;
        cout << "创建时间             类型/块数   字节   名称\n";
        for (int i = e[d].child; i != END; i = e[i].next) {
            const auto& f = e[i];
            if (!match(pat, f.name)) continue;
            string size = f.type == DIR ? "<DIR>" : to_string(f.length);
            if (f.binary) size += "B";
            cout << f.created << "  " << setw(6) << size << "  "
                 << setw(6) << (f.type == DIR ? "-" : to_string(f.bytes))
                 << "   " << f.name << '\n';
            ++count;
        }
        cout << "共 " << count << " 项，空闲 " << available() << "/256 块\n";
    }
    void chains(int d) const {
        for (int i = first(d); i != END; i = e[i].next) {
            if (e[i].type != FILE_NODE) continue;
            cout << e[i].name << ": ";
            for (int b = e[i].start; b != END; b = fat[b]) cout << b << " -> ";
            cout << "EOF\n";
        }
    }
    void bits() const {
        cout << "位示图（0 空闲，1 占用，每行 16 块）\n";
        for (int b = 0; b < N; ++b)
            cout << used(b) << (b%16 == 15 ? '\n' : ' ');
    }
    void tree(int d, const string& indent) const {
        for (int i = first(d); i != END; i = e[i].next) {
            bool last = e[i].next == END;
            cout << indent << (last ? "└─ " : "├─ ") << e[i].name;
            if (e[i].type == DIR) {
                cout << "/\n";
                tree(i, indent + (last ? "   " : "│  "));
            } else cout << " (" << e[i].length << " 块)\n";
        }
    }
};

#include "timeline.hpp"

// 双引号在引号内写为两个，引号中的路径分隔符和换行原样保留。
inline string quoteArg(const string& s) {
    string out = "\"";
    for (char c : s) {
        if (c == '"') out += '"';
        out += c;
    }
    return out + '"';
}

inline string upperAscii(string s) {
    for (char& c : s) if (c >= 'a' && c <= 'z') c -= 'a'-'A';
    return s;
}

inline vector<string> parse(const string& line) {
    vector<string> args;
    istringstream in(line);
    while (in >> ws && !in.eof()) {
        string a;
        if (in.peek() == '"') {
            in.get();
            for (;;) {
                char c;
                require(bool(in.get(c)), "双引号未配对");
                if (c == '"') {
                    if (in.peek() != '"') break;
                    in.get();
                }
                a += c;
            }
            require(in.eof() || isspace(in.peek()), "参数之间缺少空格");
        } else {
            in >> a;
            require(a.find('"') == string::npos, "双引号应包住整个参数");
        }
        args.push_back(a);
    }
    if (!args.empty()) args[0] = upperAscii(args[0]);
    return args;
}

inline int blocks(const string& s) {
    require(!s.empty(), "缺少长度");
    int n = 0;
    for (char c : s) {
        require(c >= '0' && c <= '9', "块数必须为非负整数");
        n = 10*n + c-'0';
        require(n <= N, "长度不能超过 256 块");
    }
    return n;
}

inline constexpr const char* help =
    "文件系统    256 块，STAT 查看块长。命令字可小写，文件名区分大小写\n"
    "MD 目录名         新建目录       RD 目录名          删除空目录\n"
    "CD 路径           切换目录       DIR [模式]         查询目录项\n"
    "MK 文件名 块数    预分配文件     DEL 文件名         删除文件\n"
    "WRITE 文件 文本   覆盖正文       APPEND 文件 文本   追加正文\n"
    "TYPE 文件名       读取正文       REN 原名 新名      重命名\n"
    "COPY 源文件 新名  复制文件       TREE               查看目录树\n"
    "MOVE 名称 目录    移动文件或目录 EXPAND             扩容到 1 MiB\n"
    "TRIM              释放所有文件的预留整块，不删除文件或正文\n"
    "POLICY FIRST      低号优先       POLICY BEST        最短适配区优先\n"
    "FAT               文件块链       BITMAP             全盘位示图\n"
    "STAT              卷统计         DEFRAG             全盘碎片整理\n"
    "CHECK             检查一致性     EXIT               退出\n"
    "DIR 的块数后缀 B 表示二进制文件，仅图形端可导入和导出。\n"
    "示例   MK 笔记.txt 0    WRITE 笔记.txt \"第一章 文件管理\"    DIR ??.txt\n"
    "内容含空格请用英文双引号包裹，内部双引号写成两个。可用 HELP 重看。\n";

struct Shell {
    Volume vol;
    int cwd = 0;
    bool demo;
    explicit Shell(bool sample) : demo(sample) {
        if (demo) vol.format();
        else vol.load();
    }

    bool execute(const string& line) {
        auto a = parse(line);
        if (a.empty()) return true;
        const string& cmd = a[0];
        auto count = [&](size_t n) {
            require(a.size() == n, "参数个数不符，可输入 HELP 查看用法");
        };
        if (cmd == "CD") {
            count(2);
            cwd = vol.resolve(cwd, a[1]);
        } else if (cmd == "DIR") {
            require(a.size() <= 2, "用法 DIR [模式]");
            vol.list(cwd, a.size() == 2 ? a[1] : "*");
        } else if (cmd == "TYPE") {
            count(2);
            int id = vol.lookup(cwd, a[1], FILE_NODE);
            require(!vol.e[id].binary, "二进制文件不支持文本读取");
            cout << vol.read(id) << '\n';
        } else if (cmd == "DEFRAG" || cmd == "EXPAND" || cmd == "TRIM" || a.size() > 1) {
            // 每条修改先在副本执行。校验与写盘均成功才替换当前卷。
            Volume next = vol;
            if (cmd == "DEFRAG") {
                count(1);
                next.defrag();
            } else if (cmd == "EXPAND") {
                count(1);
                next.expand();
            } else if (cmd == "TRIM") {
                count(1);
                next.trim();
            } else if (cmd == "POLICY") {
                count(2);
                string s = upperAscii(a[1]);
                require(s == "FIRST" || s == "BEST", "策略应为 FIRST 或 BEST");
                next.best = s == "BEST";
            } else if (cmd == "MD") {
                count(2);
                next.create(cwd, a[1], DIR, 0);
            } else if (cmd == "RD" || cmd == "DEL" || cmd == "RK") {
                count(2);
                next.erase(cwd, a[1], cmd == "RD" ? DIR : FILE_NODE);
            } else {
                count(3);
                if (cmd == "MK") next.create(cwd, a[1], FILE_NODE, blocks(a[2]));
                else if (cmd == "COPY") next.duplicate(cwd, a[1], a[2]);
                else if (cmd == "REN") next.renameEntry(cwd, a[1], a[2]);
                else if (cmd == "MOVE") next.move(cwd, a[1], a[2]);
                else if (cmd == "WRITE" || cmd == "APPEND")
                    next.write(next.lookup(cwd, a[1], FILE_NODE), a[2], cmd == "APPEND");
                else throw runtime_error("未知命令，请输入 HELP");
            }
            if (demo) next.check();
            else Timeline::commit(vol, next, Timeline::reason(cmd));
            vol = std::move(next);
            cout << "完成，空闲 " << vol.available() << "/256 块\n";
        } else {
            if (cmd == "EXIT") return false;
            if (cmd == "HELP") cout << help;
            else if (cmd == "BITMAP") vol.bits();
            else if (cmd == "FAT") vol.chains(cwd);
            else if (cmd == "STAT") vol.stats();
            else if (cmd == "CHECK") {
                vol.check();
                cout << "一致性检查通过\n";
            } else if (cmd == "TREE") {
                cout << vol.path(cwd) << '\n';
                vol.tree(cwd, "");
            } else throw runtime_error("未知命令或缺少参数，请输入 HELP");
        }
        return true;
    }
};

// Windows 终端直接读取宽字符，重定向时仍按 UTF-8 读取普通文本。
#ifdef _WIN32
struct Console {
    UINT old = GetConsoleOutputCP();
    HANDLE input = GetStdHandle(STD_INPUT_HANDLE);
    HANDLE lock = INVALID_HANDLE_VALUE;
    DWORD mode{};
    bool interactive = GetConsoleMode(input, &mode) != 0;
    Console() { SetConsoleOutputCP(CP_UTF8); }
    // 同一目录只允许一个写入者。锁由系统随进程退出自动释放。
    void lockDisk() {
        lock = CreateFileW(L"vdisk.lock", GENERIC_WRITE, 0, nullptr,
                           OPEN_ALWAYS, FILE_ATTRIBUTE_NORMAL | FILE_FLAG_OPEN_REPARSE_POINT, nullptr);
        require(lock != INVALID_HANDLE_VALUE, "模拟盘已打开或无法取得写锁");
        BY_HANDLE_FILE_INFORMATION info{};
        if (!GetFileInformationByHandle(lock, &info) || info.nNumberOfLinks != 1 ||
            (info.dwFileAttributes & FILE_ATTRIBUTE_REPARSE_POINT)) {
            unlockDisk();
            throw runtime_error("写锁文件异常");
        }
    }
    void unlockDisk() {
        if (lock != INVALID_HANDLE_VALUE) CloseHandle(lock);
        lock = INVALID_HANDLE_VALUE;
    }
    ~Console() {
        unlockDisk();
        cout.flush();
        if (old) SetConsoleOutputCP(old);
    }
    bool read(string& line) {
        if (!interactive) return bool(getline(cin, line));
        wchar_t buf[2048];
        wstring raw;
        DWORD n;
        do {
            if (!ReadConsoleW(input, buf, 2048, &n, nullptr) || !n) return false;
            if (buf[0] == 26) return false;
            raw.append(buf, n);
        } while (raw.back() != '\n');
        line.resize(raw.size()*4);
        int len = WideCharToMultiByte(CP_UTF8, 0, raw.data(), int(raw.size()),
                                      line.data(), int(line.size()), nullptr, nullptr);
        line.resize(len);
        return true;
    }
};
#else
struct Console {
    bool interactive = isatty(STDIN_FILENO) != 0;
    bool read(string& s) { return bool(getline(cin, s)); }
};
#endif
