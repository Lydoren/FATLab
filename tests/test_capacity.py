"""用真实命令重放目录槽位和数据块分别耗尽的边界。无需写入本地卷。"""
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory


HERE = Path(__file__).resolve().parent


def run(commands, expected):
    with TemporaryDirectory(dir=HERE, prefix="capacity_") as work:
        result = subprocess.run(
            [HERE.parent / "FileSystem.exe", "--volatile"],
            cwd=work, input="\n".join(commands + ["EXIT", ""]),
            encoding="utf-8", capture_output=True, check=True, timeout=45,
        )
        if (Path(work) / "vdisk.dat").exists():
            raise AssertionError("内存模式不应保存卷文件")
    lines = result.stdout.splitlines()
    errors = [s for s in lines if s.startswith("错误")]
    if errors != expected or lines.count('一致性检查通过') != commands.count('CHECK'):
        raise ValueError((errors, lines[-20:]))
    return lines


def test():
    a = run(["MK big 256", "MK empty 0", "MD lab", "MK one 1", "STAT", "CHECK",
             "DEL big", "MK one 1", "STAT", "CHECK"], ["错误：磁盘空间不足"])
    b = run([f"MK f{i} 0" for i in range(997)] +
            ["MK one 1", "STAT", "CHECK", "DEL f0", "MK one 1", "STAT", "CHECK"],
            ["错误：目录项表已满"])
    c = run([f"MD d{i}" for i in range(332)] +
            ["MD overflow", "MK last 0", "STAT", "CHECK", "RD d0", "MD overflow", "STAT", "CHECK"],
            ["错误：目录项表已满"])
    for lines, desc, files, free in [(a, "数据块耗尽", 2, [0, 255]),
                                     (b, "普通文件耗尽槽位", 997, [256, 255]),
                                     (c, "新目录需三个槽位", 1, [256, 256])]:
        actual = [s for s in lines if s.startswith("策略 ")]
        expected = [f"策略 FIRST，文件 {files}，正文 0 字节，空闲 {n}/256 块" for n in free]
        if expected != actual:
            raise ValueError((expected, actual))
        print(desc)
        print("\n".join(s for s in lines if s.startswith(("策略 ", "错误", "一致性"))))
    print("三组容量边界验证通过。")


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    test()
