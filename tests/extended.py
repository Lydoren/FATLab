"""VFS2 独立回归测试。无第三方包，运行 python -B -X utf8 tests/extended.py [程序路径]。"""

import argparse
from pathlib import Path
import subprocess
import sys
import tempfile
import zlib


HERE = Path(__file__).resolve().parent
CASES = []


def case(title):
    def register(test):
        CASES.append((title, test))
        return test
    return register


def expect(ok, why):
    if not ok:
        raise AssertionError(why)


def quote(s):
    return '"' + s.replace('"', '""') + '"'


def with_sum(body):
    """使用独立的标准库实现，避免把被测程序的算法当成测试依据。"""
    return body + b"ADLER32 " + str(zlib.adler32(body)).encode() + b"\n"


class Session:
    def __init__(self, exe, wd):
        self.exe = str(exe)
        self.wd = Path(wd)
        self.disk = self.wd / "vdisk.dat"

    def run(self, *cmds, errors=0, fail=False, option=None):
        args = [self.exe] if option is None else [self.exe, option]
        data = "".join(s + "\n" for s in cmds)
        r = subprocess.run(args, cwd=self.wd, input=data, encoding="utf-8",
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=12)
        out = r.stdout
        expect((r.returncode != 0) == fail, f"退出码 {r.returncode}，输出 {out[-240:]}")
        actual = sum(s.startswith("错误：") for s in out.splitlines())
        expect(actual == errors, f"报错应有 {errors} 次，实际 {actual} 次。输出 {out[-240:]}")
        return out

    def check(self):
        expect(self.run("CHECK") == "一致性检查通过\n", "卷校验未通过")

    def read(self, name, expected, folder="/"):
        actual = self.run("CD " + quote(folder), "TYPE " + quote(name))
        expect(actual == expected + "\n", f"读取 {name} 内容不符。实际 {actual[:100]!r}")

    def chain(self, name, blocks):
        target = name + ": " + "".join(f"{b} -> " for b in blocks) + "EOF"
        out = self.run("FAT")
        expect(target in out.splitlines(), f"期望 {target}。实际 {out[:160]}")

    def check_failure(self, cmd, reason):
        old = self.disk.read_bytes()
        out = self.run(cmd, "CHECK", errors=1)
        expect(reason in out and "一致性检查通过" in out, f"意外输出 {out}")
        expect(self.disk.read_bytes() == old, "被拒绝的操作修改了镜像")

    def corrupt(self, change, reason):
        """有意构造结构错误，重算校验值，使测试直达内部一致性检查。"""
        rows = self.disk.read_bytes().splitlines()[:-1]
        change(rows)
        bad = with_sum(b"\n".join(rows) + b"\n")
        self.disk.write_bytes(bad)
        out = self.run("DIR", errors=1, fail=True)
        expect(reason in out, "未触发预期的结构检查：" + out)
        expect(self.disk.read_bytes() == bad, "拒绝损坏镜像时改动了原件")


@case("预分配、空正文与覆盖缩容")
def prealloc(s):
    s.run("MK log 8")
    s.chain("log", range(8))
    s.read("log", "")
    s.run("WRITE log abc")
    s.chain("log", [0])
    s.run('WRITE log ""')
    s.chain("log", [])
    s.read("log", "")
    expect("空闲 256/256 块" in s.run("STAT"), "清空后容量不符")


@case("UTF-8 汉字与四字节码点跨块")
def cross_block(s):
    msg = "a"*63 + "文" + "b"*61 + "🌱"
    s.run("MK 记录 0", "WRITE 记录 " + quote(msg))
    s.chain("记录", [0, 1, 2])
    s.read("记录", msg)
    rows = s.disk.read_bytes().splitlines()
    start = 3 + int(rows[0].split()[1])
    raw = bytes.fromhex(b"".join(rows[start:start+3]).decode())
    expect(raw == msg.encode().ljust(192, b"\0"), "数据块拼接或末块补零不符")


@case("恰好 64 字节与追加第 65 字节")
def boundary(s):
    s.run("MK f 0", "WRITE f " + "A"*64)
    s.chain("f", [0])
    s.run("MK other 2", "APPEND f B")
    s.chain("f", [0, 3])
    s.read("f", "A"*64 + "B")


@case("正文中的双引号、反斜杠和首尾空格")
def escaping(s):
    msg = '   路径 C:\\lab\\a  "引号"  '
    s.run('MK "file name" 0', 'WRITE "file name" ' + quote(msg),
          'APPEND "file name" ' + quote('"'))
    s.read("file name", msg + '"')


@case("填满 16 KiB 后拒绝追加并保留原文")
def full(s):
    text = "q"*(64*256)
    s.run("MK f 0", "WRITE f " + text)
    s.chain("f", range(256))
    s.check_failure("APPEND f !", "磁盘空间不足")
    s.read("f", text)


@case("磁盘剩余空间不足时覆盖失败回滚")
def rollback(s):
    s.run("MK f 0", "WRITE f original", "MK other 254")
    s.check_failure("WRITE f " + "a"*129, "磁盘空间不足")
    s.read("f", "original")
    s.chain("f", [0])


@case("独立复制后修改、删除原件")
def duplicate(s):
    msg = "可独立修改的副本"*12
    s.run("MK a 0", "WRITE a " + msg, "COPY a b", "WRITE a new")
    s.read("a", "new")
    s.read("b", msg)
    s.run("DEL a", "MK reused 5")
    s.read("b", msg)
    s.check()


@case("重命名文件和非空目录，原有块链保持不变")
def rename(s):
    s.run("MD lab", "CD lab", "MK old 0", "WRITE old 文本", "REN old new",
          "CD ..", 'REN lab "new lab"')
    s.read("new", "文本", "/new lab")
    expect("new: 0 -> EOF" in s.run('CD "new lab"', "FAT"), "重命名改变了块链")


@case("重名、复制目录和写入目录保护")
def invalid(s):
    s.run("MD dir", "MK f 1")
    for cmd in ("REN f dir", "COPY f dir"):
        s.check_failure(cmd, "名称已存在")
    for cmd in ("WRITE dir a", "APPEND dir b", "TYPE dir", "COPY dir b"):
        s.check_failure(cmd, "类型不符")


@case("BEST 优先最短适配区并在重启后保持策略")
def shortest(s):
    s.run("MK hole1 7", "MK wall 2", "MK hole2 4", "MK tail 1",
          "DEL hole1", "DEL hole2", "POLICY best")
    expect("策略 BEST" in s.run("STAT"), "分配策略未持久化")
    s.run("MK test 3")
    s.chain("test", [9, 10, 11])
    s.run("POLICY first", "MK low 3")
    s.chain("low", [0, 1, 2])
    s.check_failure("POLICY random", "策略应为")


@case("BEST 等长适配区选择较低块号")
def tie(s):
    s.run("POLICY BEST", "MK begin 1", "MK a 3", "MK b 1", "MK c 3",
          "MK last 1", "DEL a", "DEL c", "MK x 2")
    s.chain("x", [1, 2])


@case("BEST 无足够连续区时回退分散分配")
def fallback(s):
    s.run("MK a 2", "MK b 2", "MK c 2", "MK d 250", "DEL a", "DEL c",
          "POLICY BEST", "MK f 4")
    s.chain("f", [0, 1, 4, 5])
    out = s.run("STAT")
    expect("空闲段 0" in out and "非连续链接 1" in out, out)


@case("碎片整理跨目录移动，保持内容、预分配与路径")
def compact(s):
    txt = "跨段移动"*20
    s.run("MK a 2", "MK b 3", "DEL a", "MK c 4", "WRITE c " + txt,
          "MD sub", "CD sub", "MK note 0", "WRITE note 课堂记录")
    s.chain("c", [0, 1, 5, 6])
    out = s.run("CD sub", "DEFRAG", "TYPE note", "STAT")
    expect("课堂记录" in out and "非连续链接 0" in out, out)
    s.chain("c", range(4))
    s.chain("b", range(4, 7))
    s.read("c", txt)
    s.read("note", "课堂记录", "sub")
    expect("空闲 248/256 块" in out, out)


@case("稳定整理再次执行后镜像完全相同")
def idempotent(s):
    s.run("MK a 2", "MK b 8", "DEL a", "MK c 3", "MK empty 0", "DEFRAG")
    old = s.disk.read_bytes()
    s.run("DEFRAG")
    expect(s.disk.read_bytes() == old, "重复整理改变了稳定布局")


@case("删除与缩容后数据区清零")
def wipe(s):
    s.run("MK a 0", "WRITE a " + "x"*172, "WRITE a z", "MK b 2")
    rows = s.disk.read_bytes().splitlines()
    start = 3 + int(rows[0].split()[1])
    expect(rows[start] == b"7a" + b"00"*63, "末块留有覆盖前数据")
    expect(rows[start+1:start+3] == [b"00"*64]*2, "回收块含有旧数据")
    s.run("DEL a", "DEL b")
    expect(s.disk.read_bytes().splitlines()[start:-1] == [b"00"*64]*256,
           "删除后存在残留数据")


@case("VFS1 只读打开与首次修改时升级")
def legacy(s):
    date = '"2026-01-01 10:00:00"'
    rows = ["VFS1 4", "128 " + "0 "*31, "-1 " + "-2 "*255,
            f'1 -1 1 -1 0 {date} "/"', f'1 2 0 -1 0 {date} "."',
            f'1 3 0 -1 0 {date} ".."', f'2 -1 -1 0 1 {date} "old"']
    data = ("\r\n".join(rows) + "\r\n").encode()
    s.disk.write_bytes(data)
    s.chain("old", [0])
    s.read("old", "")
    expect(s.disk.read_bytes() == data, "只读打开时覆盖了旧盘")
    s.run("WRITE old 新版")
    expect(s.disk.read_bytes().startswith(b"VFS2 4 FIRST\n"), "版本头不符")
    s.read("old", "新版")


@case("独立验证 Adler-32，拒绝单字节正文损坏")
def checksum(s):
    s.run("MK f 0", "WRITE f A")
    raw = s.disk.read_bytes()
    expect(with_sum(raw.rsplit(b"ADLER32 ", 1)[0]) == raw, "与标准库校验结果不同")
    bad = raw.replace(b"\n41" + b"00"*63, b"\n42" + b"00"*63, 1)
    expect(raw != bad, "测试未能修改首字节")
    s.disk.write_bytes(bad)
    out = s.run("TYPE f", fail=True, errors=1)
    expect("镜像校验失败" in out and s.disk.read_bytes() == bad, out)


@case("重算校验后仍可检出 FAT 自环")
def cycle(s):
    s.run("MK f 2")
    def make_cycle(rows):
        fat = rows[2].split()
        fat[0] = b"0"
        rows[2] = b" ".join(fat)
    s.corrupt(make_cycle, "块号越界或重复")


@case("重算校验后仍可检出位示图与 FAT 冲突")
def bitmap(s):
    s.run("MK f 2")
    def clear_bitmap(rows):
        rows[1] = b"0 "*32
    s.corrupt(clear_bitmap, "位示图与 FAT 不一致")


@case("重算校验后仍可检出跨文件共享块")
def shared(s):
    s.run("MK f 1", "MK g 1")
    def share_block(rows):
        fcb = rows[7].split()
        fcb[3] = b"0"
        rows[7] = b" ".join(fcb)
    s.corrupt(share_block, "块号越界或重复")


@case("临时卷、演示卷与持久卷隔离")
def isolated(s):
    s.run("MK keep 0", "WRITE keep permanent")
    old = s.disk.read_bytes()
    out = s.run("MK keep 0", "WRITE keep temp", "TYPE keep", option="--volatile")
    expect("temp" in out and "permanent" not in out, out)
    expect("一致性检查通过" in s.run(option="--demo"), "演示未完成")
    expect(s.disk.read_bytes() == old, "临时会话改写了持久卷")
    s.read("keep", "permanent")


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("program", nargs="?", type=Path,
                        default=HERE.parent / "FileSystem.exe")
    exe = parser.parse_args().program.resolve()
    if not exe.is_file():
        parser.error(f"未找到程序 {exe}")
    failed = 0
    for i, (title, test) in enumerate(CASES, 1):
        with tempfile.TemporaryDirectory(prefix="vfs2_", dir=str(HERE)) as folder:
            try:
                test(Session(exe, folder))
                print(f"E{i:02d} 通过  {title}")
            except (AssertionError, OSError, ValueError, IndexError, subprocess.SubprocessError) as err:
                failed += 1
                print(f"E{i:02d} 失败  {title}  {err}")
    print(f"共 {len(CASES)} 项，通过 {len(CASES)-failed} 项，失败 {failed} 项")
    return int(failed != 0)


if __name__ == "__main__":
    raise SystemExit(main())
