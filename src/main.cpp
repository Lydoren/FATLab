#include "vfs.hpp"

int main(int argc, char** argv) {
    Console console;
    try {
        bool demo = argc == 2 && string(argv[1]) == "--demo";
        bool memory = demo || (argc == 2 && string(argv[1]) == "--volatile");
        require(argc == 1 || memory, "用法 FileSystem [--demo | --volatile]");
#ifdef _WIN32
        if (!memory) console.lockDisk();
#endif
        Shell sh(memory);
        if (demo) {
            cout << "文件管理系统 | 独立演示，不读写存档\n";
            for (string s : {"MD lab", "CD lab", "MK a.bin 2", "MK b.bin 3",
                             "DEL a.bin", "MK c.bin 4", "DIR ?.bin", "FAT",
                             "STAT", "WRITE b.bin \"分块存储\"", "APPEND b.bin \" · 实验一\"",
                             "TYPE b.bin", "DEFRAG", "FAT", "STAT", "TYPE b.bin",
                             "DEL c.bin", "FAT", "CD ..", "TREE", "CHECK"}) {
                cout << sh.vol.path(sh.cwd) << "> " << s << '\n';
                sh.execute(s);
            }
            return 0;
        }
        if (console.interactive)
            cout << (memory ? "临时卷，退出后清空\n" : "自动保存至 vdisk.dat\n")
                 << help;
        string line;
        while (true) {
            if (console.interactive) cout << sh.vol.path(sh.cwd) << "> " << flush;
            if (!console.read(line)) break;
            if (line.compare(0, 3, "\xEF\xBB\xBF") == 0) line.erase(0, 3);
            try {
                if (!sh.execute(line)) break;
            } catch (const exception& ex) {
                cout << "错误：" << ex.what() << '\n';
            }
        }
    } catch (const exception& ex) {
        cout << "错误：" << ex.what() << "。请检查模拟盘和目录权限。\n";
        return 1;
    }
    return 0;
}
