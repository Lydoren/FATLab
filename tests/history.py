"""持久历史与选择性恢复验收。运行 python -B -X utf8 tests/history.py [程序目录]。

仅需 Python 3.10+ 标准库及同目录的 practical.py。每个用例使用独立的临时工作
目录，以真实 Studio 和 CLI 进程验证同一卷，故障注入只在临时目录内进行。
"""
import argparse
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path
import sys
import tempfile

sys.dont_write_bytecode = True
from practical import ROOT, Lab, check, content, fields, select, signed


CASES = []


def case(title):
    def register(fn):
        CASES.append((title, fn))
        return fn
    return register


class HistoryLab(Lab):
    @property
    def history(self):
        return self.path / "vdisk.history"

    def items(self):
        rows = self.op("timeline")["items"]
        check(isinstance(rows, list) and len(rows) <= 8, "历史列表超过 8 项或格式异常")
        for row in rows:
            check(isinstance(row["id"], str) and row["id"].isdigit(), "版本编号应为数字字符串")
            datetime.strptime(row["created"], "%Y-%m-%d %H:%M:%S")
            check(any("\u4e00" <= c <= "\u9fff" for c in row["reason"]), "缺少中文操作原因")
            check(type(row["bytes"]) is int and row["bytes"] > 0, "版本长度非法")
        ids = [int(row["id"]) for row in rows]
        check(ids == sorted(set(ids), reverse=True), "版本编号重复或未按新到旧排列")
        return rows

    def version(self, row):
        raw = self.op("version", id=row["id"])["image"]
        check(len(raw.encode("utf-8")) == row["bytes"], "版本镜像字节数与索引不符")
        return raw

    def manage(self, action, **params):
        before = self.state()
        current = self.disk.read_bytes()
        after = self.op(action, rev=before["rev"], **params)
        check(after["rev"] > before["rev"], action + " 未更新会话版本")
        check(self.disk.read_bytes() == current, action + " 改写了当前卷")
        for key in ("entries", "cwd", "best", "blockSize", "canUndo", "canRedo"):
            check(after[key] == before[key], action + " 修改了 " + key)
        return after

    def protect(self, enabled=True):
        st = self.manage("protection", enabled=int(enabled))
        check(st["protection"] is enabled, "保护开关与操作不符")

    @contextmanager
    def unchanged(self):
        """核对内存、磁盘、撤销栈、版本号以及整份历史文件。"""
        def saved():
            return self.history.read_bytes() if self.history.exists() else None
        before = saved()
        with self.untouched():
            yield
        check(saved() == before, "只读或失败操作改写了磁盘历史")


def recovered(entry, name):
    """按界面的提取流程，取预览中的原始字节，用选定的新名称提交。"""
    check(not entry["dir"], "不能把目录当作文件恢复")
    raw = bytes.fromhex(entry["hex"]) if entry["binary"] else entry["text"].encode("utf-8")
    return name, raw, entry["binary"]


@case("默认关闭自动保护，手动创建的还原点重启后可读")
def manual(s):
    s.cmd("MD 资料", "CD 资料", "MK 计划 0")
    check(s.state()["protection"] is False and not s.items(), "默认已开启或产生了自动记录")
    check(not s.history.exists(), "未使用历史时不应建立历史文件")
    image = s.image()
    s.manage("checkpoint")
    rows = s.items()
    check(len(rows) == 1 and s.version(rows[0]) == image, "手动记录与当前卷不符")
    check(s.restart()["protection"] is False, "手动留点开启了自动保护")
    with s.unchanged():
        check(s.items() == rows and s.version(rows[0]) == image, "重启后手动记录异常")


@case("首次开启保存当前卷，只有实际写入才自动保留修改前的版本")
def previous(s):
    s.cmd("MD 课程")
    initial = s.image()
    s.protect()
    rows = s.items()
    check(len(rows) == 1 and s.version(rows[0]) == initial, "开启保护时未保留当前卷")
    s.cmd("CD 课程", "DIR", "CHECK", "POLICY FIRST")
    with s.unchanged():
        s.op("cmd", line="DEL 无", ok=False)
        s.op("preview", size=1)
        s.op("protection", enabled=2, ok=False)
        s.op("version", id="0", ok=False)
    check(s.items() == rows, "无实际改动时产生了版本")
    s.cmd("MK 笔记 0")
    before_write = s.image()
    s.cmd("WRITE 笔记 第一行")
    rows = s.items()
    check(len(rows) == 3 and s.version(rows[0]) == before_write and s.version(rows[1]) == initial,
          "自动还原点未准确保留每次操作前的卷")


@case("命令行覆盖后在 Studio 另名找回旧稿，两份正文均可由命令行读取")
def across_clients(s):
    original = ("讲义.txt", "原稿第 1 版".encode(), False)
    s.put(original)
    s.protect()
    s.cli("TYPE 讲义.txt", "WRITE 讲义.txt 新稿", "DEL 无", errors=1)
    rows = s.items()
    check(len(rows) == 2 and s.state()["protection"] is True, "CLI 的改动未单独留点")
    saved = s.op("contents", image=s.version(rows[0]))
    old = content(saved, *original)
    with s.unchanged():
        s.op("import", ok=False, **fields(recovered(old, old["name"])))
    st = s.put(recovered(old, "讲义_旧稿.txt"))
    content(st, "讲义.txt", "新稿".encode(), False)
    content(st, "讲义_旧稿.txt", original[1], False)
    output = s.cli("TYPE 讲义.txt", "TYPE 讲义_旧稿.txt")
    check("新稿\n原稿第 1 版\n" in output and len(s.items()) == 3, "另名恢复后跨端读取不符")


@case("按目录区分同名文件，选择性恢复二进制与带签名文本，可整批撤销")
def selected(s):
    data = bytes(range(256)) + b"\0\xff\0"
    note = "\ufeff课设\r\nA & + %\r\n".encode()
    s.cmd("MD 源", "MD 目标", "CD 源")
    s.put(("样本.bin", data, True), ("摘要.txt", note, False), ("排除项", b"skip", False))
    s.cmd("CD /目标")
    s.put(("样本.bin", b"new", True))
    s.protect()
    s.cli("CD 源", "DEL 样本.bin", "DEL 摘要.txt")
    before = s.cmd("CD /目标")
    with s.unchanged():
        saved = s.op("contents", image=s.version(s.items()[1]))
        source = select(saved, "源")["id"]
        copies = [recovered(select(saved, "样本.bin", source), "找回.bin"),
                  recovered(select(saved, "摘要.txt", source), "摘要.txt")]
    restored = s.put(*copies)
    for name, raw, binary in [("找回.bin", data, True), ("摘要.txt", note, False),
                              ("样本.bin", b"new", True)]:
        check(content(restored, name, raw, binary)["parent"] == before["cwd"], "恢复到了错误目录")
    other = [e for e in restored["entries"] if e["name"] not in ("找回.bin", "摘要.txt")]
    check(other == before["entries"], "恢复了未选中的项目或改变了其他文件")
    check(s.op("undo")["entries"] == before["entries"], "整批恢复无法一次撤销")
    s.op("redo")
    check(s.restart()["entries"] == restored["entries"], "重启后恢复内容变化")


@case("只读浏览 VFS2/VFS3，拒绝 VFS1、截断、校验损坏及重算校验的 FAT 环")
def preview_validation(s):
    old = s.put(("旧", "原文".encode(), False))
    v2 = s.image()
    s.cmd("EXPAND", "POLICY BEST", "MD 子目录", "CD 子目录")
    new = s.put(("数据", b"\x00\xff", True))
    v3 = s.image()
    check(v2.startswith("VFS2 ") and v3.startswith("VFS3 "), "测试卷格式异常")
    s.protect()
    s.op("undo")
    date = '"2026-01-01 10:00:00"'
    legacy = "\n".join(["VFS1 3", "0 " * 32, "-2 " * 256, f'1 -1 1 -1 0 {date} "/"',
                        f'1 2 0 -1 0 {date} "."', f'1 -1 0 -1 0 {date} ".."']) + "\n"
    cycle = v3.splitlines()[:-1]
    fat = cycle[2].split()
    block = select(new, "数据")["blocks"][0]
    fat[block] = str(block)
    cycle[2] = " ".join(fat)
    with s.unchanged():
        for image, expected in ((v2, old), (v3, new)):
            view = s.op("contents", image=image)
            for key in ("entries", "blockSize", "best"):
                check(view[key] == expected[key], "镜像浏览与原卷不符 " + key)
        for bad in (legacy, v3[:-6], v2.replace("FIRST", "BEST", 1), signed(cycle)):
            s.op("contents", image=bad, ok=False)
    check(s.op("redo")["entries"] == new["entries"], "只读浏览丢失待重做操作")


@case("旧标签页不能修改保护设置、清空历史或向切换后的目录恢复文件")
def stale(s):
    s.cmd("MD 新目录")
    s.protect()
    rev = s.state()["rev"]
    fresh = s.cmd("CD 新目录")["rev"]
    file = ("找回", b"draft", False)
    with s.unchanged():
        for op, params in [("protection", {"enabled": 0}), ("clearHistory", {}),
                           ("checkpoint", {}), ("import", fields(file))]:
            s.op(op, ok=False, rev=rev, **params)
    st = s.op("import", rev=fresh, **fields(file))
    check(content(st, *file)["parent"] == st["cwd"], "刷新后的提交未生效")


@case("空白和示例沙盒都无法查看或修改本地还原点")
def sandbox(s):
    local = s.cmd("MD 私有")
    s.protect()
    rows = s.items()
    before = s.disk.read_bytes(), s.history.read_bytes()
    for mode in ("empty", "example"):
        s.op(mode)
        with s.unchanged():
            for op, params in [("timeline", {}), ("version", {"id": rows[0]["id"]}),
                               ("protection", {"enabled": 0}), ("checkpoint", {}),
                               ("clearHistory", {})]:
                s.op(op, ok=False, **params)
        s.cmd("MK 沙盒文件 1")
        check((s.disk.read_bytes(), s.history.read_bytes()) == before, "沙盒写入影响了本地文件")
    back = s.op("live")
    check(back["entries"] == local["entries"] and back["protection"] and s.items() == rows,
          "切回本地卷时状态丢失")


@case("只留最近八份，清空后保留开关且不复用旧编号")
def retention(s):
    s.cmd("MK 记录 0")
    s.protect()
    first = s.items()[0]
    expected = []
    for i in range(10):
        expected.insert(0, s.image())
        s.cmd(f"WRITE 记录 轮次{i}")
    s.restart()
    rows = s.items()
    check([s.version(row) for row in rows] == expected[:8], "保留数量、内容或顺序不符")
    s.op("version", ok=False, id=first["id"])
    s.manage("clearHistory")
    check(s.restart()["protection"] and not s.items(), "清空改变了开关或残留历史")
    check(b"VFS2 " not in s.history.read_bytes(), "清空后历史文件中仍残留旧镜像")
    s.cmd("WRITE 记录 继续")
    current = s.items()
    check(len(current) == 1 and int(current[0]["id"]) > int(rows[0]["id"]), "清空后复用了编号")
    s.op("version", ok=False, id=rows[0]["id"])


@case("关闭后跨端写入不再自动留点，旧版仍可读取并支持手动留点")
def disabled(s):
    s.protect()
    s.cmd("MK note 0", "WRITE note 保留")
    rows = s.items()
    images = [s.version(row) for row in rows]
    s.protect(False)
    s.cli("WRITE note 更新")
    s.cmd("APPEND note 正文")
    check(s.state()["protection"] is False and s.items() == rows, "关停后仍在自动留点")
    check([s.version(row) for row in rows] == images, "关停删除或改变了旧版本")
    s.manage("checkpoint")
    check(s.version(s.items()[0]) == s.image(), "关停后无法手动留点")
    s.manage("clearHistory")
    check(not s.restart()["protection"] and not s.items(), "关停后的清空未持久化")


@case("恢复批次第二项超出可用容量时，当前卷和历史均不改变")
def full_batch(s):
    files = [("第一项", b"a", False), ("第二项", b"\xff" * 65, True)]
    s.put(*files)
    s.protect()
    s.cmd("DEL 第一项", "DEL 第二项", "MK 预留 254")
    view = s.op("contents", image=s.version(s.items()[-1]))
    restore = [recovered(select(view, name), name) for name, _, _ in files]
    with s.unchanged():
        s.op("import", ok=False, **fields(*restore))
    s.cmd("TRIM")
    count = len(s.items())
    st = s.put(*restore)
    check(len(s.items()) == count + 1, "整批恢复产生多个还原点")
    for file in files:
        content(st, *file)


@case("整卷恢复、撤销和重做分别保留切换前的版本")
def restore_and_undo(s):
    s.cmd("MK 旧稿 2")
    s.protect()
    old = s.version(s.items()[0])
    s.cmd("MD 新目录", "EXPAND")
    new = s.image()
    for op, params, before, after in [("restore", {"image": old}, new, old),
                                      ("undo", {}, old, new), ("redo", {}, new, old)]:
        previous = s.items()
        s.op(op, **params)
        rows = s.items()
        check(rows[1:] == previous and s.version(rows[0]) == before and s.image() == after,
              op + " 切换前后版本不符")
    s.restart()
    check(s.image() == old and s.items() == rows, "历史与整卷恢复结果未持久化")


@case("临时文件被占用及主盘替换失败时，主盘与历史同步回滚")
def storage_failure(s):
    s.protect()
    s.cmd("MD 已有")
    for name in ("vdisk.dat.tmp", "vdisk.history.tmp"):
        reserved = s.path / name
        reserved.write_bytes(b"reserved")
        with s.unchanged():
            s.op("cmd", line="MK 新文件 1", ok=False)
            s.op("undo", ok=False)
            if name == "vdisk.history.tmp":
                s.op("checkpoint", ok=False)
                s.op("clearHistory", ok=False)
        check(reserved.read_bytes() == b"reserved", "覆盖或删除了其他程序的临时文件")
        reserved.unlink()
    # Windows 普通读句柄不允许替换。此处使历史已经发布后的主盘替换失败。
    with s.disk.open("rb"), s.unchanged():
        error = s.op("import", ok=False, **fields(("新文件", b"new", False)))
        check("vdisk.dat" in error["output"], "失败原因不是主盘替换受阻")
    for name in ("vdisk.dat.tmp", "vdisk.history.tmp", "vdisk.history.rollback"):
        check(not (s.path / name).exists(), "提交失败残留 " + name)
    check(not s.op("undo")["entries"], "失败的提交改变撤销栈或导致后续写入受阻")
    # 模拟上次交换只完成第一步，旧历史改名后进程已退出。
    rows = s.items()
    original = s.history.read_bytes()
    previous = s.version(rows[0])
    s.stop()
    rollback = s.path / "vdisk.history.rollback"
    s.history.rename(rollback)
    s.start()
    with s.unchanged():
        check(s.items() == rows and s.version(rows[0]) == previous, "中断后无法读取旧历史")
        s.op("cmd", line="MK 新文件 1", ok=False)
        s.op("clearHistory", ok=False)
    check(rollback.read_bytes() == original, "中断现场被覆盖")


@case("单份历史损坏时隔离坏版本，保留其他版本并阻止继续写入")
def bad_version(s):
    s.cmd("MK 稿件 0")
    s.protect()
    s.cmd("WRITE 稿件 首版", "WRITE 稿件 次版")
    rows = s.items()
    bad, good = s.version(rows[0]), s.version(rows[1])
    s.stop()
    raw = s.history.read_bytes()
    check(raw.count(bad.encode()) == 1, "预期唯一的受损版本")
    s.history.write_bytes(raw.replace(bad.encode(), bad.replace("FIRST", "FIRXT", 1).encode()))
    s.start()
    with s.unchanged():
        s.op("version", ok=False, id=rows[0]["id"])
        check(s.version(rows[1]) == good, "独立的正常版本无法读取")
        s.op("cmd", line="DEL 稿件", ok=False)
    s.manage("clearHistory")
    s.cmd("WRITE 稿件 三版")
    check(len(s.items()) == 1, "清空坏版本后无法恢复保护")


@case("历史索引损坏时保留原件，允许导出当前卷，拒绝两端写入")
def bad_index(s):
    s.protect()
    s.cmd("MK 有效 1")
    original = s.image()
    s.stop()
    broken = b"VFSH1 damaged index"
    s.history.write_bytes(broken)
    s.start()
    with s.unchanged():
        check(s.state()["historyError"] and s.image() == original, "未提示历史故障或当前卷无法导出")
        for action in ("timeline", "checkpoint", "clearHistory"):
            s.op(action, ok=False)
        s.op("cmd", ok=False, line="DEL 有效")
    s.cli("DEL 有效", errors=1)
    check(s.image() == original and s.history.read_bytes() == broken, "CLI 覆盖了原件")


@case("主盘无法挂载时读取历史修复，损坏原件单独保留")
def repair(s):
    file = ("原件.bin", b"\x00\xfe\xaa\x00", True)
    s.put(file)
    s.protect()
    expected = s.image()
    s.stop()
    broken = b"VFS3 damaged disk"
    s.disk.write_bytes(broken)
    s.start()
    check(s.state()["recoveryError"], "损坏主盘未进入恢复模式")
    with s.unchanged():
        saved = s.version(s.items()[0])
        check(saved == expected, "损坏主盘时无法准确读取历史")
        content(s.op("contents", image=saved), *file)
        s.op("checkpoint", ok=False)
        s.op("clearHistory", ok=False)
        s.op("import", ok=False, **fields(file))
    s.op("repair", image=saved)
    st = s.restart()
    check(not st["recoveryError"] and st["protection"], "修复后未正常挂载或丢失保护")
    check((s.path / "vdisk.damaged-1.dat").read_bytes() == broken, "损坏原件未保留")
    content(st, *file)


@case("扩容卷整盘 1 MiB 二进制被命令行删除，重启后逐字节找回")
def large(s):
    s.cmd("EXPAND")
    payload = ("全盘.bin", bytes(range(256)) * 4096, True)
    s.put(payload)
    s.protect()
    s.cli("DEL 全盘.bin")
    check(not s.state()["entries"], "命令行删除未生效")
    with s.unchanged():
        view = s.op("contents", image=s.version(s.items()[0]))
        old = content(view, *payload)
    s.put(recovered(old, old["name"]))
    restored = content(s.restart(), *payload)
    check(restored["blocks"] == list(range(256)), "恢复后未覆盖全部 256 块")


def main():
    parser = argparse.ArgumentParser(description="持久历史与选择性恢复验收")
    parser.add_argument("programs", nargs="?", type=Path, default=ROOT)
    programs = parser.parse_args().programs.resolve()
    for name in ("Studio.exe", "FileSystem.exe", "studio.html"):
        if not (programs / name).is_file():
            parser.error("程序目录缺失 " + name)
    work = Path(__file__).resolve().parent
    failed = 0
    for number, (title, fn) in enumerate(CASES, 1):
        label = f"H{number:02d}"
        try:
            with tempfile.TemporaryDirectory(dir=work, prefix=label + "_") as folder:
                s = HistoryLab(programs, folder)
                try:
                    s.start()
                    fn(s)
                finally:
                    s.stop()
            print(label, "通过 ", title, flush=True)
        except Exception as error:
            failed += 1
            print(label, "失败 ", title, type(error).__name__, error, flush=True)
    print(f"共 {len(CASES)} 项，通过 {len(CASES)-failed} 项，失败 {failed} 项")
    return int(bool(failed))


if __name__ == "__main__":
    if not sys.stdout.isatty() and hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    raise SystemExit(main())
