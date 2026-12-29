// Windows 本地实验台。图形界面与终端共同调用同一套 Shell，不另建磁盘模型。
#define NOMINMAX
#include <winsock2.h>
#include <shellapi.h>
#include <chrono>
#include <cstdint>
#include <deque>
#include <map>
#include <string_view>
#include "vfs.hpp"
#pragma comment(lib, "Ws2_32.lib")
#pragma comment(lib, "Shell32.lib")

namespace {
using Clock = chrono::steady_clock;
using Fields = map<string, string>;
constexpr size_t FORM_LIMIT = 3 * IMAGE_LIMIT + 65536;  // 逐字节百分号编码最坏为三倍
constexpr size_t BATCH_LIMIT = 32;

int hexDigit(unsigned char c) {
    if (c >= '0' && c <= '9') return c - '0';
    c = static_cast<unsigned char>(tolower(c));
    require(c >= 'a' && c <= 'f', "无效的十六进制数字");
    return 10 + c - 'a';
}

string fromHex(string_view hex) {
    require(hex.size() % 2 == 0, "文件数据缺少半个字节");
    string raw(hex.size() / 2, '\0');
    for (size_t i = 0; i < raw.size(); ++i)
        raw[i] = char(16 * hexDigit(hex[2*i]) + hexDigit(hex[2*i+1]));
    return raw;
}

#include "merge.hpp"

string toHex(const string& raw) {
    const char* digits = "0123456789abcdef";
    string hex(2 * raw.size(), '0');
    for (size_t i = 0; i < raw.size(); ++i) {
        unsigned char c = raw[i];
        hex[2*i] = digits[c >> 4];
        hex[2*i+1] = digits[c & 15];
    }
    return hex;
}

// JSON 的字符串必须转义控制字符，中文和其他有效 UTF-8 码点直接保留。
string jsonText(const string& s) {
    const char* hex = "0123456789abcdef";
    string r = "\"";
    r.reserve(s.size()+2);
    for (unsigned char c : s) {
        if (c < 32) {
            r += "\\u00";
            r += hex[c / 16];
            r += hex[c % 16];
        } else {
            if (c == '"' || c == '\\') r += '\\';
            r += char(c);
        }
    }
    return r + '"';
}

#include "draft.hpp"
#include "projects.hpp"

// 本地服务器串行执行命令。无论命令成功或抛出异常，均恢复控制台输出流。
struct Capture {
    ostringstream buffer;
    streambuf* saved = cout.rdbuf(buffer.rdbuf());
    ~Capture() { cout.rdbuf(saved); }
};

// 用真实命令构造可复现的碎片布局。文件扩展名仅用来区分模拟用途。
void seed(Shell& s) {
    for (const char* line : {
        "MD 项目资料", "MD 实验记录", "MD 项目归档",
        "MK 暂存.tmp 12", "MK 进程调度.pdf 12", "MK 页缓存.tmp 6", "MK 预留.tmp 8",
        "MK 设备管理.pdf 16", "MK 旧稿.tmp 6", "MK 目录索引.csv 10",
        "MK 缓冲.tmp 14", "MK 系统日志.log 10", "MK 交换区.tmp 12",
        "DEL 暂存.tmp", "DEL 预留.tmp", "DEL 旧稿.tmp", "DEL 缓冲.tmp",
        "MK 存储布局.md 32", "MK 磁盘快照.img 17",
        "CD 项目资料", "MK 文件系统课件.pdf 24", "CD ..",
        "CD 项目归档", "MK 实验一.zip 16", "CD ..",
        "CD 实验记录", "MK 说明.txt 0",
        "WRITE 说明.txt \"这里是独立的演示卷。试着追加一段中文，再到磁盘分析页观察数据块的变化。\"",
        "CD /", "DEL 页缓存.tmp", "DEL 交换区.tmp"
    }) s.execute(line);

    // 三份资料记录初始布局，按实际字节写入，并确认预设链长不变。
    auto fill = [&](const string& name, const string& text) {
        int id = s.vol.lookup(0, name, FILE_NODE);
        int n = s.vol.e[id].length;
        s.execute("WRITE " + quoteArg(name) + " " + quoteArg(text));
        require(s.vol.e[id].length == n, "示例文本改变了预定块数");
    };
    fill("存储布局.md",
        "# 文件管理实验 · 从目录项追踪数据块\n"
        "\n"
        "## 1. 观察对象\n"
        "\n"
        "选中根目录的《存储布局.md》，查看 FAT 链和位示图。实验盘共 256 块，每"
        "块 64 字节。本文占 32 块，容量为 2,048 字节。目录项记录首块号、已分配"
        "块数和正文长度，读取时沿 FAT 依次取块，再按有效字节数截断。\n"
        "\n"
        "## 2. 把逻辑偏移换成物理位置\n"
        "\n"
        "块号和偏移量均从零开始。下表对应刚载入示例时的布局，区间含两个端点。\n"
        "\n"
        "| 逻辑块号 | 物理块号 | 字节偏移 | 段尾 FAT |\n"
        "| --- | --- | --- | --- |\n"
        "| 0–11 | 0–11 | 0–767 | 11 → 30 |\n"
        "| 12–19 | 30–37 | 768–1279 | 37 → 54 |\n"
        "| 20–25 | 54–59 | 1280–1663 | 59 → 70 |\n"
        "| 26–31 | 70–75 | 1664–2047 | 75 → EOF |\n"
        "\n"
        "例如，偏移 800 除以 64 得 12 余 32。逻辑块 12 落在第二段的起点，故应读"
        "物理块 30 的第 32 号字节。直接按首块号加 12 计算会读到《进程调度.pdf》"
        "的预留空间。\n"
        "\n"
        "## 3. 比较分配策略\n"
        "\n"
        "运行 STAT，记录总空闲量与最大连续空闲区。当前卷的三个空闲区分别是 24–"
        "29、94–105、157–255，共 117 块。其中 24–29 原来存放页缓存，94–105"
        " 原来存放交换区。保持现场不变，用试分配功能申请 10 块。\n"
        "\n"
        "- FIRST 依次选取 24–29 和 94–97，产生一条非连续链接。\n"
        "- BEST 跳过仅有 6 块的首段，在长度为 12 和 99 的两个候选区中选取较短者"
        "，占用 94–103。\n"
        "\n"
        "两种方案都能满足请求，但对后续分配的影响不同。再试 13 块，观察 BEST 的"
        "起点怎样变化。\n"
        "\n"
        "## 4. 验证碎片整理\n"
        "\n"
        "记下文件的字节数和三个跳转位置，执行 DEFRAG，随后执行 CHECK 和 FAT。整"
        "理将按目录项槽号重排文件。核对正文是否保留、非连续链接是否归零，再检查"
        "空闲空间是否合并为一段。最后撤销整理，确认原块链恢复。\n"
        "\n"
        "注意：链上的跳转次数只描述物理布局，不能直接换算成磁盘访问时间。");
    fill("目录索引.csv",
        "路径,对象类型,已分配块数,首块号,物理区间,容量字节,说明\n"
        "/存储布局.md,Markdown,32,0,0-11|30-37|54-59|70-75,2048,块映射\n"
        "/进程调度.pdf,PDF,12,12,12-23,768,预留空间\n"
        "/设备管理.pdf,PDF,16,38,38-53,1024,预留空间\n"
        "/目录索引.csv,CSV,10,60,60-69,640,目录快照\n"
        "/系统日志.log,LOG,10,84,84-93,640,初始分配记录\n"
        "/磁盘快照.img,IMG,17,76,76-83|106-114,1088,两段预留空间\n"
        "/项目资料/文件系统课件.pdf,PDF,24,115,115-138,1536,预留空间\n"
        "/项目归档/实验一.zip,ZIP,16,139,139-154,1024,预留空间\n"
        "/实验记录/说明.txt,TXT,2,155,155-156,128,操作提示\n");
    fill("系统日志.log",
        "[01] FORMAT  初始化实验盘，256 块，每块 64 字节\n"
        "[02] MD      创建项目资料、实验记录和项目归档\n"
        "[03] MK      依次分配十个文件，占用 0–105\n"
        "[04] DEL     释放暂存、预留、旧稿与缓冲文件，共 40 块\n"
        "[05] MK      存储布局.md 申请 32 块，分配为四段\n"
        "[06] MK      磁盘快照.img 申请 17 块，分配为两段\n"
        "[07] MK      文件系统课件.pdf 占用 115–138\n"
        "[08] MK      实验一.zip 占用 139–154\n"
        "[09] WRITE   说明.txt 占用 155–156\n"
        "[10] DEL     回收页缓存与交换区，共 18 块\n"
        "[11] STAT    已用 139 块，空闲 117 块，最大连续空闲 99 块\n");
}

// 构造一份真实可解析的备份，然后在同一个内存盘模拟覆盖、删除和新增。
// 不把“理想结果”写入界面，学员的每次恢复仍须通过常规导入和分配路径。
string seedRecovery(Shell& s) {
    require(s.demo, "演练仅可在沙盒执行");
    s.execute("MD 实验一");
    s.execute("CD 实验一");
    s.execute("MD 空目录");
    string data;
    for (int i = 0; i <= 256; ++i) data += char(i & 255);
    auto add = [&](const string& name, const string& bytes, bool binary = false) {
        s.vol.importFile(s.cwd, name, bytes, binary);
    };
    add("分配记录.txt", "第一组实验记录\r\n分配策略：FIRST\r\n数据块大小：64 B\r\n");
    add("数据标本.bin", data, true);
    add("验收说明.md", "按逻辑顺序核对文件内容");
    add("块号.csv", "0,1,5,6");
    add("输入数据.txt", "A B C");
    const string before = s.vol.serialize();
    s.execute("WRITE 分配记录.txt " + quoteArg("第一组实验记录\r\n分配策略：BEST\r\n数据块大小：64 B\r\n"));
    s.execute("DEL 数据标本.bin");
    add("结论.txt", "实验通过，保留最新结论");
    s.vol.check();
    return before;
}

#include "organize.hpp"
#include "recycle.hpp"

struct Studio {
    Console console;
    Projects projects;
    Shell sh{true};
    bool quit = false;
    uint64_t rev = 0;                      // 进程内单调递增，不随快照回退
    deque<Shell> past, future;
    string recoveryError, damaged, practice, sandboxTrash;

    // 只有持有写锁且能完整读取原文件，才允许进入恢复界面。
    void startLive() {
        console.lockDisk();
        if (storage::regular(disk)) {
            string raw = storage::diskBytes();
            try { sh.vol.deserialize(raw); }
            catch (const runtime_error& ex) {
                recoveryError = ex.what();
                damaged = std::move(raw);
            }
        } else sh.vol.load();
        sh.demo = false;
        ++rev;
    }

    string repair(const string& image) {
        require(!recoveryError.empty(), "当前未进入恢复模式");
        require(image.compare(0, 5, "VFS2 ") == 0 || image.compare(0, 5, "VFS3 ") == 0,
                "请选择带校验值的 VFS2 或 VFS3 备份");
        Volume replacement;
        replacement.deserialize(image);
        require(storage::diskBytes() == damaged, "原件已变化，请退出并重新打开");
        // copy_file 默认不覆盖已有目标。保留损坏原件，另由 save 完成临时文件替换。
        string target;
        for (int n = 1; n <= 999; ++n) {
            string path = "vdisk.damaged-" + to_string(n) + ".dat";
            if (!storage::regular(path.c_str())) { target = path; break; }
        }
        require(!target.empty(), "原件备份文件过多，请先整理目录");
        error_code ec;
        require(fs::copy_file(disk, target, ec), "无法另存原件，已停止恢复");
        replacement.save(true);
        sh.vol = std::move(replacement);
        damaged.clear();
        recoveryError.clear();
        ++rev;
        return state(true, "已恢复本地盘，原件保留为 " + target);
    }

    void changeMode(const string& op, const string& name = "", int size = 0, bool clone = false) {
        string sample;
        if (op == "live" || op == "openProject" || op == "newProject") {
            projects.mount(console, sh, quit, name, size, clone);
        } else {
            Shell next(true);
            if (op == "example") {
                Capture discarded;
                seed(next);
            } else if (op == "practice") {
                Capture discarded;
                sample = seedRecovery(next);
            }
            require(SetCurrentDirectoryW(projects.home.c_str()) != 0, "无法回到默认盘目录");
            projects.current.clear();
            console.unlockDisk();
            sh = std::move(next);
        }
        practice = std::move(sample);
        sandboxTrash.clear();
        past.clear();
        future.clear();
        ++rev;
    }

    // 快照包含卷、模式和工作目录。先提交目标状态，失败时两栈都不变。
    void restore(deque<Shell>& from, deque<Shell>& to, const char* label) {
        require(!from.empty(), "没有可恢复的操作");
        const auto& v = from.back().vol;
        if (sh.demo) v.check();
        else Timeline::commit(sh.vol, v, label);
        to.push_back(std::move(sh));
        sh = std::move(from.back());
        from.pop_back();
        ++rev;
    }

    void remember(Shell&& before) {
        past.push_back(std::move(before));
        if (past.size() > 20) past.pop_front();
        future.clear();
        ++rev;
    }

    // 批量操作只检查并提交一次，失败不改变原卷、历史或工作目录。
    void commit(Shell&& next, const char* label) {
        if (next.demo) next.vol.check();
        else Timeline::commit(sh.vol, next.vol, label);
        remember(std::move(sh));
        sh = std::move(next);
    }

    string importBatch(const Fields& fields) {
        auto get = [&](const string& key) -> const string& {
            auto i = fields.find(key);
            require(i != fields.end(), "导入参数不完整，缺少 " + key);
            return i->second;
        };
        const string& n = get("count");
        require(!n.empty() && n.size() <= 2 && n.find_first_not_of("0123456789") == string::npos,
                "文件数量无效");
        size_t count = stoul(n);
        require(count >= 1 && count <= BATCH_LIMIT, "每批可导入 1 到 32 个文件");
        Shell next = sh;
        for (size_t i = 0; i < count; ++i) {
            try {
                string id = to_string(i);
                const string& name = get("name" + id);
                const string& flag = get("binary" + id);
                const string& data = get("hex" + id);
                require(flag == "0" || flag == "1", "文件类型标记无效");
                require(data.size()/2 <= size_t(next.vol.available()) * next.vol.blockSize,
                        "磁盘空间不足");
                next.vol.importFile(next.cwd, name, fromHex(data), flag == "1");
            } catch (const exception& e) {
                throw runtime_error("第 " + to_string(i+1) + " 个文件导入失败，" + e.what());
            }
        }
        commit(std::move(next), "导入文件");
        return "已导入 " + to_string(count) + " 个文件";
    }

    // 挂载时可兼容旧盘，但外部恢复必须使用带校验值的 VFS2 或 VFS3。
    string imageAction(const string& image, const string& op) {
        require(image.size() <= IMAGE_LIMIT, "镜像超过 4 MiB");
        require(image.compare(0, 5, "VFS2 ") == 0 || image.compare(0, 5, "VFS3 ") == 0,
                "仅接受带校验值的 VFS2 或 VFS3 镜像");
        Volume v;
        v.deserialize(image);
        // 读备份只使用已通过全卷检查的临时对象，不切换工作目录或推进会话版本。
        if (op == "contents") {
            ostringstream out;
            out << boolalpha << "{\"ok\":true,\"blockSize\":" << v.blockSize
                << ",\"best\":" << v.best << ",\"entries\":[";
            writeEntries(out, v);
            return out.str();
        }
        if (op == "inspect") {
            int files = 0, dirs = 0, bytes = 0;
            for (size_t i = 1; i < v.e.size(); ++i) {
                const auto& e = v.e[i];
                if (e.type == FILE_NODE) { ++files; bytes += e.bytes; }
                if (e.type == DIR && e.name != "." && e.name != "..") ++dirs;
            }
            ostringstream out;
            out << boolalpha << "{\"ok\":true,\"blockSize\":" << v.blockSize
                << ",\"files\":" << files << ",\"dirs\":" << dirs << ",\"bytes\":" << bytes
                << ",\"used\":" << N-v.available() << ",\"best\":" << v.best << '}';
            return out.str();
        }
        Shell next(true);
        next.demo = sh.demo;
        next.vol = std::move(v);
        commit(std::move(next), "整盘恢复");
        return state(true, "镜像已恢复，当前位于根目录");
    }

    // 不重写分配算法。用两个相同的内存副本试分配，绝不写回持久盘、历史栈。
    string preview(const string& size) const {
        require(!size.empty() && size.find_first_not_of("0123456789") == string::npos,
                "试分配的块数应为 0 到 256 的整数");
        set<string> names;
        for (const auto& entry : sh.vol.e) names.insert(entry.name);
        string name = "_probe";
        for (int n = 1; names.count(name); ++n) name = "_probe" + to_string(n);
        Capture discarded;
        auto trial = [&](bool best) {
            Shell s = sh;
            s.demo = true;
            s.vol.best = best;
            s.execute("MK " + name + " " + size);
            const Volume& v = s.vol;
            int i = v.first(s.cwd);
            while (i != END && v.e[i].name != name) i = v.e[i].next;
            require(i != END, "试分配失败");
            string chain = "[";
            for (int b = v.e[i].start; b != END; b = v.fat[b]) {
                if (b != v.e[i].start) chain += ',';
                chain += to_string(b);
            }
            return chain + ']';
        };
        return "{\"ok\":true,\"first\":" + trial(false) +
               ",\"best\":" + trial(true) + "}";
    }

    string action(Fields& f) {
        string op = f["op"];
        if (op == "quit") { quit = true; return "服务已关闭"; }
        if (op == "import") return importBatch(f);
        if (op == "merge") {
            // 目录合并允许替换已有文件，必须绑定到用户确认过的目录和会话版本。
            require(f.count("rev"), "缺少合并预览的会话版本，请重新检查目录");
            Shell next = sh;
            FolderMerge batch;
            batch.apply(next.vol, next.cwd, f);
            if (!batch.changed()) return "目录已一致，未写入磁盘";
            string message = batch.summary();
            commit(std::move(next), "合并目录");
            return message;
        }
        if (op == "live" || op == "example" || op == "empty" || op == "practice") {
            changeMode(op);
            if (op == "practice") return "已载入误删恢复演练";
            if (op == "live") return "已打开本地存档";
            return op == "empty" ? "已创建空白实验盘" : "已载入碎片分配示例";
        }
        if (op == "undo") { restore(past, future, "撤销"); return "已撤销"; }
        if (op == "redo") { restore(future, past, "重做"); return "已重做"; }
        require(op == "cmd", "未知操作");
        const string& line = f["line"];
        const auto args = parse(line);
        require(!args.empty(), "请输入命令");
        require(args[0] != "EXIT", "请通过界面的退出按钮关闭服务");
        static const set<string> edits = {
            "MD", "MK", "RD", "DEL", "RK", "WRITE", "APPEND",
            "COPY", "REN", "POLICY", "DEFRAG", "MOVE", "EXPAND", "TRIM"
        };
        Capture response;
        if (edits.count(args[0])) {
            Shell before = sh;
            sh.execute(line);                // 命令失败时不污染历史，也不清空重做栈
            remember(std::move(before));
        } else {
            sh.execute(line);
            if (args[0] == "CD") ++rev;
        }
        string output = response.buffer.str();
        if (args[0] == "HELP") {
            auto pos = output.find("EXIT");
            if (pos != string::npos)
                output.replace(pos, output.find('\n', pos)-pos, "网页请点右上角退出");
        }
        return output;
    }

    string historyAction(Fields& f) {
        require(!sh.demo, "请先打开本地盘");
        const string& op = f["op"];
        bool writing = op != "version" && op != "timeline";
        require(!writing || recoveryError.empty(), "本地盘损坏，历史仅可读取");
        Timeline history(writing);
        if (op == "version")
            return "{\"ok\":true,\"image\":" + jsonText(history.version(f["id"])) + "}";
        if (op == "timeline") {
            ostringstream out;
            out << "{\"ok\":true,\"items\":[";
            bool comma = false;
            for (const auto& e : history.items) {
                if (comma) out << ',';
                comma = true;
                out << "{\"id\":\"" << e.id << "\",\"created\":" << jsonText(e.created)
                    << ",\"reason\":" << jsonText(e.reason) << ",\"bytes\":" << e.bytes << '}';
            }
            return out.str() + "]}";
        }
        string msg;
        if (op == "protection") {
            require(f["enabled"] == "0" || f["enabled"] == "1", "请选择开启或关闭");
            history.setProtection(f["enabled"] == "1", sh.vol);
            msg = history.enabled ? "已开启自动保护" : "已关闭自动保护，保留已有还原点";
        } else if (op == "checkpoint") {
            history.checkpoint(sh.vol);
            msg = "已保存当前卷的还原点";
        } else {
            history.clear();
            msg = "已清空本地还原点";
        }
        ++rev;
        return state(true, msg);
    }

    string recycleAction(Fields& f) {
        const string& op = f.at("op");
        const string raw = sh.demo ? sandboxTrash : Recycle::read();
        Recycle bin = Recycle::decode(raw);
        if (op == "bin") return bin.list();
        if (op == "binFile") {
            const auto& e = bin.get(f["id"]);
            return "{\"ok\":true,\"name\":" + jsonText(e.name()) + ",\"binary\":" +
                (e.binary ? "true" : "false") + ",\"hex\":\"" + toHex(e.data) + "\"}";
        }
        require(f.count("rev"), "请刷新后重新核对回收站操作");
        if (op == "binPurge") {
            bin.purge(f["id"], f["token"]);
            if (sh.demo) sandboxTrash = bin.encode();
            else {
                storage::Staged staged(Recycle::temp, bin.encode());
                require(Recycle::read() == raw, Recycle::conflict);
                staged.commit(Recycle::file, true);
            }
            ++rev;
            return state(true, "已清理回收副本");
        }
        Shell next = sh;
        if (op == "binRestore") {
            const auto& e = bin.get(f["id"]);
            int dest = FileBatch::slotNumber(f["dest"], next.vol);
            require(FileBatch::directory(next.vol.e[dest]), "请选择已有目录");
            next.vol.importFile(dest, f["name"], e.data, e.binary);
            commit(std::move(next), "取回文件");
            return state(true, "文件已取回，回收副本仍保留");
        }
        FileBatch batch;
        batch.apply(next.vol, {{"kind","delete"}, {"plan",f["ids"]}});
        next.vol.check();
        bin.append(sh.vol, batch);
        if (sh.demo) {
            string updated = bin.encode();
            commit(std::move(next), "移入回收站");
            sandboxTrash.swap(updated);
        } else {
            bin.publish(raw, [&] { commit(std::move(next), "移入回收站"); });
        }
        return state(true, "已移入回收站 " + to_string(batch.changed) + " 个文件");
    }

    string respond(Fields f) {
        // 同一进程的多个标签共享工作目录，过期请求不允许在新上下文中执行。
        require(!f.count("rev") || f["rev"] == to_string(rev),
                "会话已更新，本次操作未执行。请核对当前目录后重试");
        const string& op = f["op"];
        if (op == "repair") return repair(f["image"]);
        if (op == "timeline" || op == "version" || op == "protection" ||
            op == "checkpoint" || op == "clearHistory") return historyAction(f);
        require(recoveryError.empty() || op == "inspect" || op == "contents" || op == "quit",
                "本地盘损坏，仅允许查看备份、读取历史、修复或退出");
        if (op == "draft" || op == "draftSave" || op == "draftClear")
            return drafts::respond(sh, f);
        if (op == "trash" || op == "bin" || op == "binFile" || op == "binRestore" ||
            op == "binPurge") return recycleAction(f);
        if (op == "projects") return projects.list(f["refresh"] == "1");
        // 打包前只取当前版本，电脑文件始终在浏览器处理。
        if (op == "deliveryVersion") return "{\"ok\":true,\"rev\":" + to_string(rev) + "}";
        if (op == "organizePreview" || op == "organize") {
            require(f.count("rev"), "请刷新后重新核对批量整理清单");
            Shell next = sh;
            FileBatch batch;
            batch.apply(next.vol, f);
            if (op == "organizePreview") {
                next.vol.check();
                return batch.preview(sh.vol, next.vol);
            }
            if (!batch.changed) return state(true, "文件未变化，无需写入");
            commit(std::move(next), batch.label);
            return state(true, string("已") + batch.label + " " +
                         to_string(batch.changed) + " 个文件，可整批撤销");
        }
        if (op == "pendingDrafts") {
            require(!sh.demo, "沙盒不读取本地草稿");
            Projects::Handle root;
            int n = 0;
            for (const auto& name : projects.names(root)) {
                if (name == projects.current) continue;
                try {
                    Projects::Handle folder;
                    const auto dir = projects.library / fs::u8path(name);
                    folder.pin(dir);
                    if (Projects::read(dir / L"vdisk.draft", nullptr)) ++n;
                } catch (const runtime_error&) {} // 不可读项目留待用户打开列表核查
            }
            return "{\"ok\":true,\"count\":" + to_string(n) + "}";
        }
        if (op == "openProject" || op == "newProject" || op == "projectImage") {
            require(f.count("rev") && f.count("name"), "请刷新后重新选择项目盘");
            if (op == "projectImage") return projects.image(f["name"], sh.demo);
            if (op == "newProject") {
                require(f["size"] == "64" || f["size"] == "4096", "请选择 64 或 4096 字节块");
                require(!f.count("clone") || f["clone"] == "0" || f["clone"] == "1",
                        "项目复制选项无效");
                changeMode(op, f["name"], f["size"] == "64" ? BLOCK : LARGE_BLOCK, f["clone"] == "1");
                return state(true, f["clone"] == "1" ? "已复制并打开新项目盘" : "已创建并打开项目盘");
            }
            changeMode(op, f["name"]);
            return state(true, f["name"].empty() ? "已打开默认盘" : "已打开项目盘");
        }
        if (op == "preview") return preview(f["size"]);
        if (op == "practiceImage") {
            require(sh.demo && !practice.empty(), "请先进入恢复演练");
            return "{\"ok\":true,\"image\":" + jsonText(practice) + "}";
        }
        if (op == "backup")
            return "{\"ok\":true,\"image\":" + jsonText(sh.vol.serialize()) + "}";
        if (op == "inspect" || op == "contents" || op == "restore")
            return imageAction(f["image"], op);
        string message = action(f);
        return state(true, message);
    }

    // 沿同级链表广度优先列出有效目录项，跳过“.”和“..”，以免产生回边。
    string state(bool ok, const string& msg) const {
        const Volume& v = sh.vol;
        bool protection = false;
        string historyError;
        if (!sh.demo && recoveryError.empty()) {
            try { protection = Timeline(true).enabled; }
            catch (const exception& e) { historyError = e.what(); }
        }
        ostringstream o;
        o << boolalpha << "{\"ok\":" << ok << ",\"output\":" << jsonText(msg)
          << ",\"rev\":" << rev << ",\"blockSize\":" << v.blockSize
          << ",\"project\":" << jsonText(projects.current)
          << drafts::status(!sh.demo && recoveryError.empty())
          << Recycle::status(sandboxTrash, sh.demo, !recoveryError.empty())
          << ",\"recoveryError\":" << jsonText(recoveryError)
          << ",\"practice\":" << !practice.empty()
          << ",\"protection\":" << protection << ",\"historyError\":" << jsonText(historyError)
          << ",\"mode\":\"" << (sh.demo ? "sandbox" : "live")
          << "\",\"cwd\":" << sh.cwd << ",\"path\":" << jsonText(v.path(sh.cwd))
          << ",\"best\":" << v.best << ",\"canUndo\":" << !past.empty()
          << ",\"canRedo\":" << !future.empty() << ",\"entries\":[";
        writeEntries(o, v);
        return o.str();
    }

    static void writeEntries(ostringstream& o, const Volume& v) {
        vector<int> dirs{0};
        bool comma = false;
        for (size_t k = 0; k < dirs.size(); ++k) {
            int parent = dirs[k];
            for (int i = v.first(parent); i != END; i = v.e[i].next) {
                const auto& e = v.e[i];
                const bool dir = e.type == DIR;
                if (dir) dirs.push_back(i);
                if (comma) o << ',';
                comma = true;
                o << "{\"id\":" << i << ",\"parent\":" << parent
                  << ",\"name\":" << jsonText(e.name) << ",\"dir\":" << dir
                  << ",\"created\":" << jsonText(e.created) << ",\"blocks\":[";
                for (int b = e.start; b != END; b = v.fat[b]) {
                    if (b != e.start) o << ',';
                    o << b;
                }
                o << "],\"bytes\":" << e.bytes << ",\"binary\":" << e.binary;
                if (e.binary) o << ",\"text\":\"\",\"hex\":\"" << toHex(v.read(i)) << "\"";
                else o << ",\"text\":" << jsonText(dir ? "" : v.read(i));
                o << '}';
            }
        }
        o << "]}";
    }
};

// 仅接收网页用 URLSearchParams 编码的表单；先按字段分隔，再解码特殊字符。
string decode(string_view src) {
    string out;
    out.reserve(src.size());
    for (size_t i = 0; i < src.size(); ++i) {
        if (src[i] == '%') {
            require(i + 2 < src.size(), "不完整的表单字段");
            out += char(hexDigit(src[i+1]) * 16 + hexDigit(src[i+2]));
            i += 2;
        } else out += (src[i] == '+' ? ' ' : src[i]);
    }
    require(out.empty() || MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS,
            out.data(), int(out.size()), nullptr, 0) > 0, "请使用 UTF-8");
    return out;
}

Fields form(string_view body) {
    Fields fields;
    while (!body.empty()) {
        auto end = body.find('&');
        auto part = body.substr(0, end);
        auto eq = part.find('=');
        require(eq > 0 && eq <= 64 && fields.size() < BATCH_LIMIT * 3 + 8,
                "无效的表单字段");
        auto key = decode(part.substr(0, eq));
        require(!fields.count(key), "表单字段重复");
        fields[key] = decode(part.substr(eq+1));
        if (end == string_view::npos) break;
        body.remove_prefix(end+1);
    }
    return fields;
}

void reply(SOCKET sock, const string& status, const string& type, const string& data) {
    string header = "HTTP/1.1 " + status + "\r\nContent-Type: " + type +
        "; charset=utf-8\r\nConnection: close\r\nCache-Control: no-store\r\n"
        "X-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\n"
        "Cross-Origin-Resource-Policy: same-origin\r\nContent-Length: " +
        to_string(data.size()) + "\r\n\r\n";
    // 不拼接一份完整镜像副本。按实际发送长度推进，兼容短写。
    for (auto bytes : {string_view(header), string_view(data)}) {
        while (!bytes.empty()) {
            int n = send(sock, bytes.data(), int(min<size_t>(65536, bytes.size())), 0);
            if (n <= 0) return;
            bytes.remove_prefix(n);
        }
    }
}

string lowerAscii(string s) {
    for (char& c : s) if (c >= 'A' && c <= 'Z') c = char(c - 'A' + 'a');
    return s;
}

// 单连接处理一次请求。限制头部、表单长度及完成请求的时限。
void request(SOCKET sock, Studio& app, const string& host, const string& html) {
    auto deadline = Clock::now() + chrono::seconds(15);
    string bytes;
    auto receive = [&] {
        char chunk[8192];
        require(Clock::now() < deadline, "请求超时");
        int n = recv(sock, chunk, sizeof chunk, 0);
        require(n > 0, "读取失败");
        bytes.append(chunk, n);
    };
    size_t body;
    while ((body = bytes.find("\r\n\r\n")) == string::npos) {
        require(bytes.size() < 16384, "请求头过长");
        receive();
    }
    require(body <= 16384, "请求头过长");
    istringstream in(bytes.substr(0, body));
    body += 4;
    string method, path, version, line;
    in >> method >> path >> version;
    getline(in, line);
    Fields hdr;
    while (getline(in, line)) {
        size_t colon = line.find(':');
        require(colon != string::npos, "请求格式不正确");
        string key = lowerAscii(line.substr(0, colon));
        size_t a = line.find_first_not_of(" \t\r", colon+1);
        size_t b = line.find_last_not_of(" \t\r");
        require(!hdr.count(key), "重复的请求头");
        hdr[key] = a == string::npos ? "" : line.substr(a, b-a+1);
    }

    // 不允许其他站点提交修改，也不接受域名重绑定或跨域预检。
    if (hdr["host"] != host || (hdr.count("origin") && hdr["origin"] != "http://" + host)
        || (method == "POST" && hdr["x-vfs"] != "1")) {
        reply(sock, "403 Forbidden", "text/plain", "仅接受本地实验台请求");
        // 正文有时比请求头晚一个包。回复后立即关闭读端可能让 Windows 重置连接，
        // 使调用方连拒绝原因也收不到。只丢弃有限长度的剩余字节，不解析、不执行。
        shutdown(sock, SD_SEND);
        const string& length = hdr["content-length"];
        if (method == "POST" && !length.empty() && length.size() <= 8 &&
            length.find_first_not_of("0123456789") == string::npos) {
            const size_t total = min<size_t>(stoul(length), FORM_LIMIT);
            size_t have = bytes.size() - body;
            auto endRead = Clock::now() + chrono::milliseconds(150);
            char unused[4096];
            while (have < total) {
                auto remaining = chrono::duration_cast<chrono::microseconds>(endRead - Clock::now());
                if (remaining.count() <= 0) break;
                timeval wait{0, static_cast<long>(remaining.count())};
                fd_set ready;
                FD_ZERO(&ready);
                FD_SET(sock, &ready);
                if (select(0, &ready, nullptr, nullptr, &wait) <= 0) break;
                int n = recv(sock, unused, int(min(total - have, sizeof unused)), 0);
                if (n <= 0) break;
                have += size_t(n);
            }
        }
        return;
    }
    path = path.substr(0, path.find('?'));
    if (method == "GET" && path == "/") {
        reply(sock, "200 OK", "text/html", html);
    } else if (method == "GET" && path == "/api/state") {
        reply(sock, "200 OK", "application/json", app.state(true, ""));
    } else if (method == "GET" && path == "/favicon.ico") {
        reply(sock, "204 No Content", "image/x-icon", "");
    } else if (method == "POST" && path == "/api/action") {
        const string& len = hdr["content-length"];
        require(!hdr.count("transfer-encoding") && !len.empty() && len.size() <= 8
                && len.find_first_not_of("0123456789") == string::npos,
                "无效的请求长度");
        const size_t size = stoul(len);
        require(size <= FORM_LIMIT, "表单过长");
        bytes.reserve(body + size);
        while (bytes.size() < body + size) receive();
        string result;
        try {
            result = app.respond(form(string_view(bytes).substr(body, size)));
        } catch (const exception& e) {
            result = app.state(false, e.what());
        }
        reply(sock, "200 OK", "application/json", result);
    } else reply(sock, "404 Not Found", "text/plain", "无此资源");
}

// select 同时等待监听套接字和浏览器预连接，防止空闲预连接阻塞后续操作。
void serve(Studio& app, const string& html, bool open) {
    SOCKET server = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
    require(server != INVALID_SOCKET, "无法创建本地套接字");
    sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    int size = sizeof addr;
    require(bind(server, reinterpret_cast<sockaddr*>(&addr), size) == 0 &&
            listen(server, 8) == 0 &&
            getsockname(server, reinterpret_cast<sockaddr*>(&addr), &size) == 0,
            "无法绑定本地回环地址");
    string host = "127.0.0.1:" + to_string(ntohs(addr.sin_port));
    string url = "http://" + host + "/";
    cout << url << endl;
    if (open) {
        wstring wurl(url.begin(), url.end());
        auto h = ShellExecuteW(nullptr, L"open", wurl.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
        if (reinterpret_cast<INT_PTR>(h) <= 32)
            cerr << "请手动在浏览器打开上述地址。\n";
    }
    map<SOCKET, Clock::time_point> clients;
    auto last = Clock::now();
    while (!app.quit && Clock::now()-last < chrono::minutes(30)) {
        fd_set ready{};
        FD_SET(server, &ready);
        for (auto& c : clients) FD_SET(c.first, &ready);
        timeval t{1, 0};
        if (select(0, &ready, nullptr, nullptr, &t) == SOCKET_ERROR) break;
        if (FD_ISSET(server, &ready)) {
            SOCKET s = accept(server, nullptr, nullptr);
            if (s == INVALID_SOCKET) continue;
            if (clients.size() >= 16) closesocket(s);
            else {
                DWORD ms = 5000;
                for (int opt : { SO_RCVTIMEO, SO_SNDTIMEO })
                    setsockopt(s, SOL_SOCKET, opt, reinterpret_cast<char*>(&ms), sizeof ms);
                clients.emplace(s, Clock::now());
            }
        }
        for (auto i = clients.begin(); !app.quit && i != clients.end();) {
            SOCKET s = i->first;
            if (FD_ISSET(s, &ready)) {
                try { request(s, app, host, html); last = Clock::now(); }
                catch (const exception&) { reply(s, "400 Bad Request", "text/plain", "请求无效"); }
            } else if (Clock::now()-i->second < chrono::seconds(5)) {
                ++i;
                continue;
            }
            shutdown(s, SD_SEND);
            closesocket(s);
            i = clients.erase(i);
        }
    }
    for (auto& c : clients) closesocket(c.first);
    closesocket(server);
}
} // namespace

int main(int argc, char** argv) {
    Studio app;
    WSADATA wsa{};
    if (WSAStartup(MAKEWORD(2, 2), &wsa)) return 1;
    int result = 0;
    try {
        bool open = true;
        string sandbox;
        for (int i = 1; i < argc; ++i) {
            string arg = argv[i];
            if (arg == "--no-open") open = false;
            else if (arg == "--example") sandbox = "example";
            else if (arg == "--practice") sandbox = "practice";
            else throw runtime_error("用法 Studio [--no-open] [--example|--practice]");
        }
        vector<wchar_t> path(32768);
        require(GetModuleFileNameW(nullptr, path.data(), DWORD(path.size())) > 0,
                "无法定位程序目录");
        ifstream in(fs::path(path.data()).parent_path() / "studio.html", ios::binary);
        require(bool(in), "请将 studio.html 放在可执行程序旁边");
        string html((istreambuf_iterator<char>(in)), {});
        if (!sandbox.empty()) app.changeMode(sandbox);
        else app.startLive();
        serve(app, html, open);
    } catch (const exception& ex) {
        cerr << "错误：" << ex.what() << '\n';
        result = 1;
    }
    WSACleanup();
    return result;
}
