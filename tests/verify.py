"""文件管理系统黑盒测试。用法：python -B -X utf8 tests/verify.py [可执行文件路径]"""

import argparse
from pathlib import Path
import re
import subprocess
import sys
import tempfile


HERE = Path(__file__).resolve().parent
CASES = []


def case(title):
    def register(fn):
        CASES.append((title, fn))
        return fn
    return register


def require(ok, why):
    if not ok:
        raise AssertionError(why)


def names(output, present=(), absent=()):
    for name in present:
        require(name in output, f"没有找到 {name}")
    for name in absent:
        require(name not in output, f"不应出现 {name}")


def free(output, count):
    expected = rf"空闲\s*{count}\s*/\s*256\s*块"
    require(re.search(expected, output), f"空闲块数应为 {count}")


def chain(output, name, blocks):
    # 逐块比较，避免只看长度而漏掉交叉链或残留的后继指针。
    values = [str(n) for n in blocks] + ["EOF"]
    expected = re.escape(name) + r"\s*[:：]\s*" + r"\s*->\s*".join(values)
    require(re.search(expected, output), f"{name} 的 FAT 链不符")


def bitmap(output, used):
    rows = re.findall(r"(?m)^[ \t]*([01](?:[ \t]+[01]){15})[ \t]*$", output)
    require(len(rows) == 16, "位示图应有 16 行，每行 16 位")
    bits = [int(b) for row in rows for b in row.split()]
    actual = {i for i, b in enumerate(bits) if b}
    require(actual == set(used), f"占用块不符，实际为 {sorted(actual)}")


class Disk:
    """每个实例有独立的工作目录，每次调用均重启程序，复用同一镜像。"""
    def __init__(self, exe, path):
        self.exe, self.path = exe, path
        self.file = path / "vdisk.dat"
        self.last = ""

    def __call__(self, *commands, errors=0, damaged=False):
        data = "".join(cmd + "\n" for cmd in commands)
        result = subprocess.run([str(self.exe)], cwd=str(self.path), input=data,
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                encoding="utf-8", timeout=10)
        out = result.stdout
        self.last = f"输入 {commands!r}\n{out[-1200:]}"
        if damaged:
            require(result.returncode != 0 and "错误" in out, "未明确拒绝损坏的镜像")
        else:
            require(result.returncode == 0, f"异常退出，返回码 {result.returncode}")
            count = out.count("错误")
            require(count == errors, f"应报错 {errors} 次，实际 {count} 次")
            if "CHECK" in commands:
                require("一致性检查通过" in out, "一致性检查未通过")
        return out


@case("首次建盘和根目录")
def initial(d):
    out = d("CD ..", "DIR", "CHECK", "EXIT")
    require(d.file.is_file() and d.file.stat().st_size, "未生成镜像")
    for dot in (".", ".."):
        require(re.search(r"(?<!\S)" + re.escape(dot) + r"(?!\S)", out),
                f"根目录缺少 {dot}")
    require(re.search(r"\d{4}[-/年]\d{1,2}[-/月]\d{1,2}", out), "缺少创建日期")
    free(out, 256)
    bitmap(d("BITMAP"), [])


@case("分层目录、相对路径和绝对路径")
def paths(d):
    d("md home", "cd home", "MD sub", "CD ./sub", "mk deep.bin 2",
      "CD ..", "MK upper.dat 1", "cd \\", "mk root.log 1")
    names(d("CD /home/sub", "DIR"), ["deep.bin"], ["upper.dat", "root.log"])
    names(d(r"CD home\sub", "CD ..", "DIR"), ["upper.dat"], ["deep.bin"])
    names(d("DIR"), ["root.log"], ["deep.bin", "upper.dat"])
    names(d("TREE", "CHECK"), ["home", "sub", "deep.bin", "upper.dat", "root.log"])


@case("中途切换失败后停留在原目录")
def invalid_path(d):
    d("MD top", "CD top", "MD nest", "CD nest/missing", "MK stay.bin 1", errors=1)
    names(d("CD top", "DIR"), ["stay.bin"])
    names(d("CD top/nest", "DIR"), absent=["stay.bin"])


@case("目录非空保护、逐级删除及槽位复用")
def rmdir(d):
    d("MD docs", "CD docs", "MK note.txt 3", "CD ..", "RD docs", errors=1)
    chain(d("CD docs", "FAT"), "note.txt", [0, 1, 2])
    d("CD docs", "DEL note.txt", "CD ..", "RD docs", "MD fresh")
    out = d("DIR", "CHECK")
    names(out, ["fresh"], ["docs", "note.txt"])
    free(out, 256)


@case("系统项与文件类型保护")
def protection(d):
    d("MD safe", "MK keep.bin 2", "RD .", "RD ..", "RD keep.bin",
      "DEL safe", "CD keep.bin", "DEL missing.txt", errors=6)
    out = d("DIR", "CHECK")
    names(out, ["safe", "keep.bin"])
    free(out, 254)


@case("同名冲突不消耗空间")
def duplicate(d):
    d("MK saved.dat 3", "MK saved.dat 4", "MD saved.dat",
      "MD folder", "MD folder", "MK folder 5", errors=4)
    out = d("DIR", "FAT", "CHECK")
    free(out, 253)
    chain(out, "saved.dat", [0, 1, 2])
    bitmap(d("BITMAP"), [0, 1, 2])


@case("星号匹配空串与多字符，问号仅匹配一字符")
def wildcard(d):
    d("MK p.txt 1", "MK p1.txt 1", "MK p23.txt 1", "MK xp1.txt 1", "MK p1.txt.bak 1")
    names(d("DIR p*.txt"), ["p.txt", "p1.txt", "p23.txt"], ["xp1.txt", ".bak"])
    names(d("DIR p?.txt"), ["p1.txt"], ["p.txt", "p23.txt", "xp1.txt", ".bak"])
    names(d("DIR *p*3.t?t"), ["p23.txt"], ["p1.txt", "p.txt", ".bak"])


@case("中文、空格与大小写")
def unicode_names(d):
    d('MD "课程 设计"', 'CD "课程 设计"', 'MK "第 一章.txt" 1',
      "MK 课件.txt 2", "MK A.dat 1", "MK a.dat 1")
    cd = 'CD "课程 设计"'
    names(d(cd, "DIR ??.txt"), ["课件.txt"], ["第 一章.txt"])
    names(d(cd, 'DIR "第 *.txt"'), ["第 一章.txt"], ["课件.txt"])
    d(cd, "DEL A.dat", 'DEL "第 一章.txt"')
    out = d(cd, "DIR", "CHECK")
    names(out, ["a.dat", "课件.txt"], ["A.dat", "第 一章.txt"])
    free(out, 253)


@case("零长度文件不占块")
def empty_file(d):
    d("MK empty.bin 0")
    out = d("DIR", "FAT", "CHECK")
    free(out, 256)
    chain(out, "empty.bin", [])
    d("DEL empty.bin", "CHECK")
    names(d("DIR"), absent=["empty.bin"])


@case("碎片分配、跨段回收和 RK 别名")
def fragments(d):
    d("MK a.bin 2", "MK b.bin 3", "DEL a.bin", "MK c.bin 4")
    out = d("FAT", "DIR", "CHECK")
    chain(out, "b.bin", [2, 3, 4])
    chain(out, "c.bin", [0, 1, 5, 6])
    free(out, 249)
    bitmap(d("BITMAP"), range(7))
    d("RK c.bin")
    bitmap(d("BITMAP"), [2, 3, 4])
    d("DEL b.bin", "MK again.bin 7")
    chain(d("FAT", "CHECK"), "again.bin", range(7))


@case("第 255 号块与全盘回收")
def full(d):
    d("MK all.bin 256", "MK overflow.bin 1", errors=1)
    out = d("DIR", "FAT", "CHECK")
    free(out, 0)
    names(out, absent=["overflow.bin"])
    chain(out, "all.bin", range(256))
    bitmap(d("BITMAP"), range(256))
    d("DEL all.bin", "CHECK")
    bitmap(d("BITMAP"), [])
    free(d("DIR"), 256)


@case("空间不足时无部分分配")
def rollback(d):
    d("MK first.bin 250", "MK large.bin 7", errors=1)
    out = d("DIR", "CHECK")
    names(out, ["first.bin"], ["large.bin"])
    free(out, 6)
    bitmap(d("BITMAP"), range(250))
    d("MK tail.bin 6")
    chain(d("FAT", "CHECK"), "tail.bin", range(250, 256))


@case("非法长度和参数错误后仍可执行下一条命令")
def invalid_inputs(d):
    bad = ["MK minus -1", "MK huge 257", "MK text 1a", "MK noSize",
           "MK extra 3 4", "MD", "MD ..", "MK a* 2", "UNKNOWN"]
    d(*bad, "MK ok.bin 1", errors=len(bad))
    out = d("DIR", "FAT", "CHECK")
    free(out, 255)
    chain(out, "ok.bin", [0])


@case("删除首、中、尾目录项后保留其余链接")
def unlink(d):
    d("MK f1 1", "MK f2 1", "MK f3 1", "MK f4 1", "MK f5 1",
      "DEL f3", "DEL f1", "DEL f5", "MK new.bin 2")
    out = d("FAT", "CHECK")
    names(out, ["f2", "f4", "new.bin"], ["f1", "f3", "f5"])
    chain(out, "f2", [1])
    chain(out, "f4", [3])
    chain(out, "new.bin", [0, 2])


@case("EXIT 与输入结束后的重启持久化")
def restart(d):
    d("\ufeffMD box", "CD box", "MK data.txt 9", "EXIT", "DEL data.txt")
    out = d("CD box", "DIR", "FAT", "CHECK")
    chain(out, "data.txt", range(9))
    free(out, 247)
    d("CD box", "DEL data.txt")
    out = d("CD box", "DIR", "CHECK")
    names(out, absent=["data.txt"])
    free(out, 256)


@case("拒绝截断的镜像并保留原件")
def damaged_disk(d):
    d("MK original.txt 5", "EXIT")
    data = d.file.read_bytes()
    truncated = data[:len(data)//2]
    d.file.write_bytes(truncated)
    d("DIR", damaged=True)
    require(d.file.read_bytes() == truncated, "截断的镜像被改写")


@case("全角通配符、连续星号与空结果")
def glob_more(d):
    d("MK 报告甲.txt 1", "MK 报告乙乙.txt 2", "MK x报告.txt 1")
    names(d("DIR 报告？.txt"), ["报告甲.txt"], ["报告乙乙.txt", "x报告.txt"])
    names(d("DIR 报告＊＊.txt"), ["报告甲.txt", "报告乙乙.txt"], ["x报告.txt"])
    names(d("DIR *.md"), absent=[".txt"])


@case("写入失败不提交新目录项")
def failed_write(d):
    d("MK good 1")
    before = d.file.read_bytes()
    # 用目录占据临时文件名，确定性地模拟写入失败。
    (d.path / "vdisk.dat.tmp").mkdir()
    out = d("MK lost 4", "DIR", "CHECK", errors=1)
    names(out, ["good"], ["lost"])
    free(out, 255)
    require(d.file.read_bytes() == before, "写入失败后原镜像发生改变")


@case("检出 FAT 环和位示图冲突")
def inconsistent(d):
    d("MK x 2")
    original = d.file.read_text(encoding="utf-8").splitlines()
    for row, bad_value in [(2, "0"), (1, "0")]:
        lines = original.copy()
        items = lines[row].split()
        items[0] = bad_value
        lines[row] = " ".join(items)
        data = ("\n".join(lines) + "\n").encode()
        d.file.write_bytes(data)
        d("DIR", damaged=True)
        require(d.file.read_bytes() == data, "损坏镜像被覆盖")


@case("缺引号、超长名称和超长数字被拒绝")
def bad_tokens(d):
    d('MD "bad name', 'MK "ok"more 2', 'MK "" 0', 'MK bad ' + '9'*80,
      'MD ' + '字'*86, errors=5)
    free(d("DIR", "CHECK"), 256)


@case("Windows 同目录互斥和退出后重新打开")
def exclusive(d):
    d("MK keep 2")
    with subprocess.Popen([str(d.exe)], cwd=str(d.path), stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, encoding="utf-8") as proc:
        try:
            proc.stdin.write("CHECK\n")
            proc.stdin.flush()
            require("一致性检查通过" in proc.stdout.readline(), "首个实例未能启动")
            names(d("DEL keep", damaged=True), ["写锁"])
        finally:
            proc.communicate("EXIT\n", timeout=10)
    chain(d("FAT", "CHECK"), "keep", [0, 1])


def main():
    if not sys.stdout.isatty() and hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description="在独立临时目录中测试文件管理系统")
    parser.add_argument("program", nargs="?", type=Path, default=HERE.parent / "FileSystem.exe")
    exe = parser.parse_args().program.resolve()
    if not exe.is_file():
        parser.error(f"找不到可执行文件 {exe}")
    failed = 0
    if sys.platform != "win32":
        CASES[:] = [(label, fn) for label, fn in CASES if fn != exclusive]
    for i, (title, test) in enumerate(CASES, 1):
        # 只在测试脚本旁创建临时目录，绝不读写用户已有的模拟磁盘。
        with tempfile.TemporaryDirectory(prefix="case_", dir=str(HERE)) as tmp:
            disk = Disk(exe, Path(tmp))
            try:
                test(disk)
                print(f"{i:02d} 通过  {title}")
            except (AssertionError, OSError, UnicodeError, subprocess.SubprocessError) as err:
                failed += 1
                print(f"{i:02d} 失败  {title}\n{err}\n{disk.last}")
    print(f"共 {len(CASES)} 项，通过 {len(CASES)-failed} 项，失败 {failed} 项")
    return int(failed != 0)


if __name__ == "__main__":
    raise SystemExit(main())
