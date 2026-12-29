"""回收站与故障隔离验收。运行 python -B -X utf8 tests/recycle.py [程序目录]。
通过真实 Studio 接口工作。每项启动独立的临时卷，故障注入不访问个人存档。
"""
import argparse
from datetime import datetime
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

sys.dont_write_bytecode = True
from practical import ROOT, check, content, select
from merge import file, folder, lookup
from workspace import WorkspaceLab
from organize import free, ident


CASES = []


def case(title):
    def register(fn):
        CASES.append((title, fn))
        return fn
    return register


def collect(s, *paths):
    st = s.state()
    ids = "\n".join(str(ident(st, path)) for path in paths)
    after = s.op("trash", ids=ids, rev=st["rev"])
    check(after["rev"] == st["rev"] + 1 and not after["trashError"], "回收提交异常")
    check(after["trashCount"] == st["trashCount"] + len(paths), "回收数量不符")
    return after


def records(s):
    info = s.op("bin")
    rows = info["items"]
    check(len(rows) == s.state()["trashCount"] and
          sum(r["bytes"] for r in rows) == info["bytes"], "索引总数或字节数不符")
    check(len(set(r["id"] for r in rows)) == len(rows), "重复记录编号")
    for row in rows:
        datetime.strptime(row["time"], "%Y-%m-%d %H:%M:%S")
        check(row["path"].startswith("/") and row["path"].split("/")[-1] == row["name"],
              "路径与原名不符")
    return rows


def extract(s, row):
    sample = s.op("binFile", id=row["id"])
    raw = bytes.fromhex(sample["hex"])
    check(len(raw) == row["bytes"] and sample["name"] == row["name"]
          and sample["binary"] is row["binary"], "提取结果与回收记录不符")
    return raw


def restore(s, row, name=None, dest=0):
    return s.request("binRestore", name=row["name"] if name is None else name,
                     dest=dest, id=row["id"])


def purge(s, key):
    return s.request("binPurge", id=key, token=s.op("bin")["token"])


def reject_collect(s, **fields):
    with s.stable():
        check(s.request("trash", ok=False, **fields).get("output"), "回收失败未说明原因")


@case("教学盘用尽 256 块，无历史保护也能回收并在重启后逐字节取回")
def full_disk(s):
    raw = bytes(range(256)) * 64
    st = s.put(("全盘.bin", raw, True))
    check(free(st) == 0 and not st["protection"], "初始盘未用尽或自动保护已开")
    check(free(collect(s, "全盘.bin")) == 256 and not s.items(), "未释放块或产生了历史")
    old = records(s)
    check(not s.restart()["canUndo"] and records(s) == old, "重启后记录或撤销栈异常")
    with s.stable():
        check(extract(s, old[0]) == raw, "导出字节不符")
    st = restore(s, old[0])
    content(st, "全盘.bin", raw, True)
    check(free(st) == 0 and records(s) == old, "分配异常或副本丢失")
    content(s.restart(), "全盘.bin", raw, True)


@case("跨目录同名文件按路径和提交顺序区分，可取回到指定子目录")
def nested(s):
    st = s.merge(file("甲/报告", b"A"), file("乙/报告", b"B"), folder("交付/初稿"))
    dest = ident(st, "交付/初稿")
    s.cmd("CD 乙")
    out = collect(s, "乙/报告", "甲/报告")
    check(out["path"] == "/乙" and all(e["dir"] for e in out["entries"]), "目录被修改")
    rows = records(s)
    check([r["path"] for r in rows] == ["/乙/报告", "/甲/报告"], "原路径或顺序有误")
    for row, text in zip(rows, ("B", "A")):
        target = "报告 " + text
        st = restore(s, row, target, dest)
        check(lookup(st, "交付/初稿/" + target)["text"] == text and st["path"] == "/乙",
              "取回内容、目标目录或工作目录错误")


@case("中文及特殊字符、UTF-8 签名、换行、二进制尾零、空文件原样保留")
def exact_bytes(s):
    files = [("课 设.txt", "\ufeff记录 % + &\r\n😀\n".encode(), False),
             ("附件", bytes(range(256)) + b"\0\n\0", True),
             ("空白", b"", False), ("空附件", b"", True)]
    s.put(*files)
    collect(s, *(f[0] for f in files))
    s.restart()
    for row, (name, raw, binary) in zip(records(s), files, strict=True):
        check(extract(s, row) == raw and row["binary"] is binary, "导出内容或类型变化")
        content(restore(s, row), name, raw, binary)


@case("空预留取回只建目录项，原预留块不占用回收站正文限额")
def reserve(s):
    st = s.cmd("MK 空白 256")
    check(free(st) == 0, "预留失败")
    check(free(collect(s, "空白")) == 256 and s.op("bin")["bytes"] == 0, "空预留未释放")
    st = restore(s, records(s)[0])
    check(not content(st, "空白", b"", False)["blocks"], "错误重建预留空间")


@case("整批回收和单件取回各占一个撤销步骤，重做不增加副本")
def undo(s):
    first = s.merge(file("a", b"A" * 65), file("b", b"B"))
    emptied = collect(s, "b", "a")
    rows = records(s)
    restored = restore(s, rows[0])
    for action, target in (("undo", emptied), ("undo", first), ("redo", emptied), ("redo", restored)):
        check(s.op(action)["entries"] == target["entries"] and records(s) == rows,
              action + " 未整步执行或改变了回收记录")


@case("带草稿文件回收后停用原位恢复，撤销重新定位且回收副本只含已保存正文")
def draft(s):
    st = s.merge(file("作文", b"saved"))
    token = s.save(select(st, "作文"), "修改中")
    collect(s, "作文")
    d = s.op("draft")
    check(d["token"] == token and d["text"] == "修改中" and d["id"] == -1, "草稿丢失或错位")
    check(extract(s, records(s)[0]) == b"saved", "草稿混入回收站")
    s.op("undo")
    check(s.op("draft")["id"] == ident(st, "作文"), "撤销未找回原件")


@case("重建同名文件及同名目录均不覆盖，支持多次另存")
def conflict(s):
    s.merge(file("报告", b"old"), folder("附件"))
    collect(s, "报告")
    row = records(s)[0]
    s.merge(file("报告", b"new"))
    with s.stable():
        for name in ("报告", "附件"):
            s.request("binRestore", id=row["id"], dest=0, name=name, ok=False)
    restore(s, row, "旧稿")
    st = restore(s, row, "复印件")
    content(st, "报告", b"new", False)
    for name in ("旧稿", "复印件"):
        content(st, name, b"old", False)


@case("剩余空间不足时拒绝取回，仍可导出并在扩容后按需分配")
def capacity(s):
    raw = b"1" * 65
    s.put(("样本", raw, False))
    collect(s, "样本")
    row = records(s)[0]
    s.cmd("MK 占位 255")
    with s.stable():
        s.request("binRestore", id=row["id"], dest=0, name="样本", ok=False)
        check(extract(s, row) == raw, "空间不足时导出失败")
    s.cmd("EXPAND")
    check(len(content(restore(s, row), "样本", raw, False)["blocks"]) == 1, "未按新块长分配")


@case("相同路径的两次回收独立保存，按编号清理及清空不改变主卷与历史")
def purge_one(s):
    s.protect()
    for raw in (b"old", b"new"):
        s.put(("记录", raw, False))
        collect(s, "记录")
    rows = records(s)
    check([extract(s, row) for row in rows] == [b"new", b"old"], "新旧副本混淆")
    disk, history = s.disk.read_bytes(), s.history.read_bytes()
    purge(s, rows[1]["id"])
    check(records(s) == rows[:1], "清理范围不符")
    with s.stable():
        s.op("binFile", id=rows[1]["id"], ok=False)
        s.request("binRestore", id=rows[1]["id"], name="旧稿", dest=0, ok=False)
    purge(s, "*")
    check(not s.restart()["trashCount"] and not records(s), "清空后重现旧记录")
    check(s.disk.read_bytes() == disk and s.history.read_bytes() == history, "清理改动主卷或历史")


@case("旧页面和缺少版本号的回收、取回、清理均被拒绝")
def stale(s):
    s.merge(file("a"), file("b"))
    old = collect(s, "a")
    row = records(s)[0]
    token = s.op("bin")["token"]
    s.cmd("MK 新建 1")
    with s.stable():
        for args in ({}, {"rev": old["rev"]}):
            s.op("trash", ids=ident(old, "b"), ok=False, **args)
            s.op("binRestore", id=row["id"], name="a", dest=0, ok=False, **args)
            s.op("binPurge", id="*", token=token, ok=False, **args)


@case("空计划、重复编号、错误行尾、目录及失效编号均不部分执行")
def malformed(s):
    st = s.merge(file("a"), folder("目录"))
    key = str(ident(st, "a"))
    reject_collect(s)
    for item in ("", "0", "-1", "999999", key, key + "x", str(ident(st, "目录"))):
        reject_collect(s, ids=key + "\n" + item)
    for ids in ("", "\n" + key, key + "\r"):
        reject_collect(s, ids=ids)


@case("取回拒绝空名、非法名、普通文件目标和缺失目标")
def invalid_target(s):
    st = s.merge(file("a"), file("b"))
    collect(s, "a")
    row = records(s)[0]
    with s.stable():
        for name, dest in (("", 0), ("a/b", 0), ("..", 0), ("a", ident(st, "b")), ("a", 999999)):
            s.request("binRestore", ok=False, id=row["id"], name=name, dest=dest)
        s.request("binRestore", ok=False, id=row["id"], name="a")


@case("即使卷版本正确，缺失或过期的列表令牌也不能清除新记录")
def token(s):
    s.merge(file("a"), file("b"))
    collect(s, "a")
    old = s.op("bin")
    collect(s, "b")
    check(old["token"] != s.op("bin")["token"], "新增后列表令牌未变")
    with s.stable():
        for key in ("*", old["items"][0]["id"]):
            s.request("binPurge", ok=False, id=key, token=old["token"])
            s.request("binPurge", ok=False, id=key)
        s.request("binPurge", ok=False, id="失效", token=s.op("bin")["token"])


@case("单批 512 项、总数 1 024 项的边界，多一项拒绝，清理后可重试")
def count_limit(s):
    names = [f"样本{i}" for i in range(512)]
    s.merge(*(file(n) for n in names))
    st = s.cmd("MK 另件 0")
    reject_collect(s, ids="\n".join(str(e["id"]) for e in st["entries"]))
    collect(s, *names)
    s.op("undo")
    st = collect(s, *names)
    rows = records(s)
    check(len(rows) == 1024 and len(st["entries"]) == 1, "刚好达到限额时数量异常")
    reject_collect(s, ids=ident(st, "另件"))
    purge(s, rows[-1]["id"])
    check(collect(s, "另件")["trashCount"] == 1024, "清理后仍不能回收")


@case("4 MiB 正文上限按有效字节累计，超一字节整批拒绝")
def byte_limit(s):
    s.cmd("EXPAND")
    raw = bytes(range(256)) * 4096
    s.put(("整卷", raw, True))
    for i in range(4):
        if i:
            s.op("undo")
        collect(s, "整卷")
    st = s.merge(file("空白"), file("追加", b"x"))
    reject_collect(s, ids=f"{ident(st, '空白')}\n{ident(st, '追加')}")
    collect(s, "空白")
    info = s.op("bin")
    check(info["bytes"] == 4194304 and extract(s, info["items"][-1]) == raw, "限额内数据异常")
    purge(s, info["items"][-1]["id"])
    check(collect(s, "追加")["trashCount"] == 5, "释放容量后回收失败")


@case("另存项目只克隆主卷，回收站按项目隔离，重启仍可读取")
def projects(s):
    s.merge(file("a", b"local"), file("b", b"project"))
    old = collect(s, "a")
    local = records(s)[0]
    clone = s.switch("课程副本", size=64, clone=True)
    check(not records(s) and clone["entries"] == old["entries"], "克隆带入旧记录或丢失主卷")
    with s.stable():
        s.op("binFile", id=local["id"], ok=False)
        s.op("trash", ids=ident(old, "b"), rev=old["rev"], ok=False)
    collect(s, "b")
    project = records(s)[0]
    s.restart()
    check(records(s) == [local] and extract(s, local) == b"local", "默认盘记录受损")
    s.switch("课程副本")
    check(records(s) == [project] and extract(s, project) == b"project", "项目盘记录受损")


@case("沙盒只在内存回收，更换样例清空临时记录，返回本地恢复原站")
def sandbox(s):
    s.merge(file("本地", b"live"))
    collect(s, "本地")
    old = records(s)
    path = s.path / "vdisk.trash"
    before = path.read_bytes(), s.disk.read_bytes()
    s.op("empty")
    check(not records(s), "新实验盘继承本地记录")
    s.merge(file("演示", b"demo"))
    collect(s, "演示")
    content(restore(s, records(s)[0]), "演示", b"demo", False)
    s.op("example")
    check(not records(s), "样例切换后保留了沙盒记录")
    s.op("live")
    check(records(s) == old and before == (path.read_bytes(), s.disk.read_bytes()), "沙盒写入了本地")


@case("回收正文损坏后隔离读写，主卷仍可使用，换回原件后正常读取")
def damaged(s):
    s.merge(file("a", b"original"), file("b"))
    st = collect(s, "a")
    old = s.op("bin")
    path = s.path / "vdisk.trash"
    good = path.read_bytes()
    bad = good.replace(b"original", b"modified")
    check(good != bad, "未能注入损坏")
    s.stop()
    path.write_bytes(bad)
    s.start()
    check(s.state()["trashError"] and not s.state()["trashCount"], "损坏未提示")
    with s.stable():
        s.op("bin", ok=False)
        s.op("binFile", id=old["items"][0]["id"], ok=False)
        s.request("binRestore", id=old["items"][0]["id"], name="副本", dest=0, ok=False)
        s.request("binPurge", id="*", token=old["token"], ok=False)
    reject_collect(s, ids=ident(st, "b"))
    s.cmd("WRITE b 正常")
    check(path.read_bytes() == bad, "原件被覆盖")
    s.stop()
    path.write_bytes(good)
    s.start()
    content(s.state(), "b", "正常".encode(), False)
    check(s.op("bin") == old, "恢复回收站后读取错误")


@case("回滚残留阻止覆盖，移除后可继续，支持硬链接的卷另测同文件多名")
def guard(s):
    s.merge(file("a"), file("b"))
    st = collect(s, "a")
    old = records(s)
    for name in ("vdisk.trash.rollback", "副本"):
        path = s.path / name
        if name.endswith("rollback"):
            path.write_bytes(b"pending")
        else:
            try:
                path.hardlink_to(s.path / "vdisk.trash")
            except OSError as error:
                # FAT32 等文件系统不提供硬链接。在 NTFS 上仍需实际验证同文件多名。
                if getattr(error, "winerror", None) not in (1, 50):
                    raise
                continue
        try:
            check(s.state()["trashError"], "未提示异常 " + name)
            reject_collect(s, ids=ident(st, "b"))
            check(path.exists(), "冲突现场被清除")
        finally:
            path.unlink()
    check(records(s) == old and collect(s, "b")["trashCount"] == 2, "冲突解除后无法重试")


@case("回收站暂存文件被占用时拒绝回收和清理，已有正文仍可读取")
def staging(s):
    s.merge(file("a", b"A"), file("b"))
    st = collect(s, "a")
    row = records(s)[0]
    blocker = s.path / "vdisk.trash.tmp"
    blocker.write_bytes(b"occupied")
    reject_collect(s, ids=ident(st, "b"))
    with s.stable():
        s.request("binPurge", id="*", token=s.op("bin")["token"], ok=False)
        check(extract(s, row) == b"A", "暂存冲突影响了读取")
    blocker.unlink()
    check(collect(s, "b")["trashCount"] == 2 and not blocker.exists(), "重试后仍有暂存残留")


@case("首次回收遇主卷提交失败，撤回新建的回收文件并保留原件")
def first_failure(s):
    st = s.merge(file("a", b"preserve"))
    blocker = s.path / "vdisk.dat.tmp"
    blocker.mkdir()
    reject_collect(s, ids=ident(st, "a"))
    check(not list(s.path.glob("vdisk.trash*")), "失败后遗留回收站文件")
    blocker.rmdir()
    content(s.restart(), "a", b"preserve", False)
    collect(s, "a")


@case("历史或主卷提交失败时整批回滚，原回收站、还原点和重做栈保持不变")
def rollback(s):
    s.merge(file("a", b"A"), file("b", b"B"), file("c", b"C"))
    s.protect()
    collect(s, "a")
    s.cmd("MK 临时 1")
    st = s.op("undo")
    check(st["canRedo"] and s.items(), "未建立重做或还原点")
    for name in ("vdisk.history.tmp", "vdisk.dat.tmp"):
        blocker = s.path / name
        blocker.write_bytes(b"occupied")
        reject_collect(s, ids=f"{ident(st, 'b')}\n{ident(st, 'c')}")
        blocker.unlink()
    select(s.op("redo"), "临时")
    check(collect(s, "b", "c")["trashCount"] == 3, "故障排除后批次未完整提交")


@case("取回提交失败不丢失副本，重试创建可核对的操作前还原点")
def restore_failure(s):
    s.put(("文档", b"restore", False))
    collect(s, "文档")
    row = records(s)[0]
    s.protect()
    s.manage("clearHistory")
    before = s.image()
    for name in ("vdisk.history.tmp", "vdisk.dat.tmp"):
        blocker = s.path / name
        blocker.mkdir()
        with s.stable():
            s.request("binRestore", ok=False, id=row["id"], dest=0, name="另存")
        blocker.rmdir()
    content(restore(s, row, "另存"), "另存", b"restore", False)
    check(len(s.items()) == 1 and s.version(s.items()[0]) == before and records(s) == [row],
          "重试后历史或副本不符")


@case("命令行可读取取回内容，DEL 直接删除时不写入回收站")
def cli(s):
    s.merge(file("来源", b"from_recycle"), file("临时"))
    collect(s, "来源")
    old = records(s)
    restore(s, old[0], "取回")
    s.cmd("DEL 临时")
    log = s.cli("TYPE 取回", "DEL 取回")
    check("from_recycle" in log.splitlines() and not s.state()["entries"] and records(s) == old,
          "命令行取回内容或直接删除结果不符")


def main():
    parser = argparse.ArgumentParser(description="回收站与故障隔离验收")
    parser.add_argument("programs", type=Path, nargs="?", default=ROOT)
    programs = parser.parse_args().programs.resolve()
    for name in ("Studio.exe", "FileSystem.exe", "studio.html"):
        if not (programs / name).is_file():
            parser.error("程序目录缺少 " + name)
    work = Path(__file__).resolve().parent
    failed = 0
    for i, (title, fn) in enumerate(CASES, 1):
        label = f"R{i:02d}"
        try:
            with TemporaryDirectory(prefix=label + "_", dir=work) as folder:
                lab = WorkspaceLab(programs, folder)
                try:
                    lab.start()
                    fn(lab)
                finally:
                    lab.stop()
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
