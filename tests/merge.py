"""目录合并验收。运行 python -B -X utf8 tests/merge.py [程序目录]。

使用 Python 3.10+ 标准库与同目录的 practical.py 和 history.py。
逐例创建独立临时卷，从真实 Studio HTTP 接口提交，检查命令行可读性与历史快照。
"""
import argparse
from pathlib import Path
import sys
import tempfile

sys.dont_write_bytecode = True
from practical import ROOT, check, content, select
from history import HistoryLab


CASES = []


def case(title):
    def register(fn):
        CASES.append((title, fn))
        return fn
    return register


def folder(path):
    return "d\tadd\t" + path + "\t"


def file(path, data=b"", *, binary=False, replace=False):
    kind = "b" if binary else "t"
    policy = "replace" if replace else "add"
    return "\t".join((kind, policy, path, data.hex()))


def lookup(st, path):
    parent = 0
    for part in path.split("/"):
        row = select(st, part, parent)
        parent = row["id"]
    return row


class MergeLab(HistoryLab):
    def merge(self, *lines, ok=True, **options):
        revision = self.state()["rev"]
        result = self.op("merge", rev=revision, ok=ok, manifest="\n".join(lines), **options)
        if ok:
            check(result["rev"] in (revision, revision + 1), "一次合并推进了多个版本")
            actual = self.state()
            for field in ("entries", "cwd", "rev", "canUndo", "canRedo", "blockSize", "best"):
                check(result[field] == actual[field],
                      "返回状态缺少或错误 " + field)
        return result


@case("父目录自动补全，显式目录可后置，同名文件按路径区分，空目录被保留")
def hierarchy(s):
    st = s.merge(file("实验/一/结果", b"A"), folder("实验/二/空目录"),
                 file("实验/二/结果", b"B"), folder("实验/一"), folder("实验"))
    check(len(st["entries"]) == 6, "目录重复创建或缺失")
    for name, value in [("一", "A"), ("二", "B")]:
        check(lookup(st, f"实验/{name}/结果")["text"] == value, "同名文件混淆")
    check(lookup(st, "实验/二/空目录")["dir"], "缺少空目录")


@case("以当前目录为基准，保留中文、空格、UTF-8 签名、换行、末尾零与空文件")
def exact_bytes(s):
    note = "\ufeff甲 & 乙 + %\r\n正文 😀\r\n".encode()
    payload = bytes(range(256)) + b"\0\0"
    s.cmd("MD 目标", "CD 目标")
    st = s.merge(file("课 设/文档.txt", note), file("课 设/附件", payload, binary=True),
                 file("课 设/空文本"), file("课 设/空附件", binary=True))
    parent = lookup(st, "目标/课 设")["id"]
    check(st["path"] == "/目标", "提交后切换了工作目录")
    for name, raw, binary in [("文档.txt", note, False), ("附件", payload, True),
                              ("空文本", b"", False), ("空附件", b"", True)]:
        row = content(st, name, raw, binary)
        check(row["parent"] == parent and len(row["blocks"]) == (len(raw) + 63) // 64,
              "目录或占用块数错误 " + name)


@case("原位更新保留槽号、创建时间与链前缀，支持文件类型切换，保留目标独有文件")
def update(s):
    before = s.merge(file("包/说明", b"x" * 65), file("包/目标独有", b"keep"),
                     file("包/附件", b"abc", binary=True))
    data = b"\0\xff" * 80
    st = s.merge(folder("包"), file("包/说明", data, binary=True, replace=True),
                 file("包/附件", b"abc", replace=True))
    content(st, "说明", data, True)
    content(st, "附件", b"abc", False)
    for name in ("说明", "附件"):
        old, new = select(before, name), select(st, name)
        check(all(old[k] == new[k] for k in ("id", "created", "parent")), "原项身份改变")
        check(new["blocks"][:len(old["blocks"])] == old["blocks"], "链前缀被替换")
    check(select(st, "目标独有") == select(before, "目标独有"), "目标独有文件被修改")


@case("无改动合并不回收预留，不增加版本，不影响待重做记录")
def no_change(s):
    s.cmd("MD 目录", "CD 目录", "MK 预留 3", "CD /")
    s.protect()
    original = s.cmd("MK 待重做 1")
    s.op("undo")
    with s.unchanged():
        st = s.merge(folder("目录"), file("目录/预留", replace=True))
        check(len(select(st, "预留")["blocks"]) == 3, "未变化文件的预留被回收")
    check(s.op("redo")["entries"] == original["entries"], "无改动清单影响重做内容")


@case("拒绝缺项、多列、未知类型、非法策略、错误十六进制与非法文本")
def syntax(s):
    valid = file("文档")
    with s.unchanged():
        s.op("merge", rev=s.state()["rev"], ok=False)
        for malformed in ("", valid + "\n", "\n" + valid, "t\tadd\t缺少末列",
                          "u\tadd\tx\t", "b\tskip\tx\t", "d\treplace\tx\t",
                          "d\tadd\tx\t00", "b\tadd\tx\t0", "b\tadd\tx\tgh",
                          "t\tadd\tx\tfffe", "t\tadd\tx\t\textra"):
            s.merge(malformed, ok=False)
        s.merge(valid, trim=2, ok=False)
        s.merge(valid, expand="yes", ok=False)


@case("拒绝绝对路径、回溯、非法名称，按 UTF-8 字节校验分量与总长")
def paths(s):
    # 15 个 255 字节的分量、一个 254 字节分量、16 个斜杠和文件名 x 共 4096 字节。
    last = "/".join(["字" * 85] * 15 + ["y" * 254, "x"])
    check(len(last.encode()) == 4096, "边界样本长度错误")
    with s.unchanged():
        for name in ("", ".", "..", "/a", "a/", "a//b", "./a", "a/../b", "a/./b",
                     "a\\b", "C:/b", "a:*", "a/？", "a/ b", "a /b", "a\rb",
                     "x\0y", "字" * 85 + "x", last + "x"):
            s.merge(file("合法项"), file(name), ok=False)
    st = s.merge(file(last, b"1"))
    check(lookup(st, last)["text"] == "1", "合法边界路径未写入")


@case("同一批次不允许重复路径、文件与目录互占或文件充当父目录")
def collisions(s):
    with s.unchanged():
        for a, b in [(file("a"), file("a")), (folder("a"), folder("a")),
                     (file("a"), folder("a")), (file("a"), file("a/b")),
                     (file("a/b"), file("a")), (folder("a/b/c"), file("a/b"))]:
            s.merge(a, b, ok=False)


@case("新增不得覆盖旧项，替换必须命中普通文件，拒绝穿过已有文件")
def policies(s):
    s.merge(file("a", b"old"), folder("dir"))
    with s.unchanged():
        for bad in (file("a", b"old"), file("a", b"new"), folder("a"),
                    file("dir"), file("dir", replace=True), file("空/缺失", replace=True),
                    file("a/子项"), folder("a/b/c")):
            s.merge(file("合法/新文件"), bad, ok=False)


@case("满盘先回收后增长，清单首项即使为新增也能完成等量置换")
def shrink_first(s):
    before = s.merge(file("扩", b"A"), file("缩", b"B" * (255 * 64)))
    check(sum(len(f["blocks"]) for f in before["entries"]) == 256, "初始盘未占满")
    st = s.merge(file("新增", b"X"), file("扩", b"a" * 129, replace=True),
                 file("缩", b"b" * (252 * 64), replace=True))
    for name, raw in [("新增", b"X"), ("扩", b"a" * 129), ("缩", b"b" * (252 * 64))]:
        content(st, name, raw, False)
    chain = [b for e in st["entries"] for b in e["blocks"]]
    check(sorted(chain) == list(range(256)), "等量置换后出现重复块或漏块")
    check(s.op("undo")["entries"] == before["entries"], "撤销没有恢复满盘原值")


@case("回收后仍缺一块时拒绝整批，不留下缩短的旧稿或新建目录")
def short_by_one(s):
    s.merge(file("旧稿", b"z" * 128), file("占位", b"x" * (254 * 64)))
    s.protect()
    with s.unchanged():
        s.merge(file("旧稿", b"a", replace=True), file("待建/新稿", b"b" * 65), ok=False)
    st = s.merge(file("旧稿", b"a", replace=True), file("待建/新稿", b"b" * 64))
    content(st, "新稿", b"b" * 64, False)


@case("扩容、全盘回收预留与目录写入一次提交，撤销重做同时改变块长和布局")
def capacity(s):
    before = s.merge(file("已有", bytes(range(256)) * 64, binary=True))
    original = s.image()
    record = file("资源/标本", b"\xff" * 24577, binary=True)
    with s.unchanged():
        s.merge(record, expand=1, ok=False)
        s.merge(record, trim=1, ok=False)
    st = s.merge(record, expand=1, trim=1)
    check(st["blockSize"] == 4096 and len(select(st, "已有")["blocks"]) == 4, "未按大块回收")
    check(len(select(st, "标本")["blocks"]) == 7, "新增标本应占七块")
    saved = s.image()
    check(s.op("undo")["blockSize"] == before["blockSize"] and s.image() == original,
          "撤销未恢复小盘及原链")
    check(s.op("redo")["entries"] == st["entries"] and s.image() == saved, "重做镜像不一致")


@case("单批最多 512 项，零字节文件可突破旧批量导入的 32 项限制")
def rows(s):
    lines = [file(f"源/{i}.txt") for i in range(512)]
    with s.unchanged():
        s.merge(*lines, file("额外"), ok=False)
    st = s.merge(*lines)
    check(len(st["entries"]) == 513 and all(not f["blocks"] for f in st["entries"]),
          "512 个空文件或父目录未正确创建")


@case("按三槽计入隐式目录，槽位不足时回滚，表满时仍能原位更新")
def slots(s):
    # 根目录 3 槽，332 个子目录共 996 槽，只剩一个普通文件槽。
    s.merge(*(folder(f"d{i}") for i in range(332)))
    with s.unchanged():
        s.merge(file("需另建目录/a"), ok=False)
        s.merge(file("a"), file("b"), ok=False)
    s.merge(file("d0/最后一项", b"v1"))
    with s.unchanged():
        s.merge(file("d1/额外"), ok=False)
    st = s.merge(file("d0/最后一项", b"v2", replace=True))
    content(st, "最后一项", b"v2", False)


@case("拒绝合计超过 1 MiB 的批次，允许恰好满卷的二进制数据")
def bytes_limit(s):
    data = bytes(range(256)) * 4096
    full = file("数据/满盘", data, binary=True)
    with s.unchanged():
        s.merge(full, file("超额", b"1"), expand=1, ok=False)
    st = s.merge(full, expand=1)
    check(content(st, "满盘", data, True)["blocks"] == list(range(256)), "未占满 256 个大块")
    content(s.restart(), "满盘", data, True)


@case("提交必须带当前会话版本，旧页面不得写入已切换的目录")
def revisions(s):
    old = s.cmd("MD 新位置")["rev"]
    new = s.cmd("CD 新位置")["rev"]
    line = file("文档", b"new")
    with s.unchanged():
        s.op("merge", manifest=line, ok=False)
        s.op("merge", manifest=line, rev=old, ok=False)
    st = s.op("merge", manifest=line, rev=new)
    check(select(st, "文档")["parent"] == st["cwd"], "使用新版本仍写入了旧目录")


@case("整批合并只产生一份历史，单次撤销重做覆盖全批，重启可核对原镜像")
def version(s):
    s.merge(file("目录/备忘", b"old"))
    s.protect()
    rows, before = s.items(), s.image()
    s.merge(folder("目录/子目录"), file("目录/子目录/附件", b"\xff\x00", binary=True),
            file("目录/备忘", b"new", replace=True), expand=1)
    current, after = s.items(), s.image()
    check(current[1:] == rows and current[0]["reason"] == "合并目录", "留存数量或原因不符")
    check(s.version(current[0]) == before, "历史未记录合并前完整状态")
    s.op("undo")
    check(s.image() == before, "单次撤销不完整")
    s.op("redo")
    s.restart()
    check(s.image() == after and s.version(current[0]) == before, "重启后合并结果或历史改变")


@case("空白沙盒与示例沙盒的合并不写入本地卷或版本文件")
def sandbox(s):
    s.protect()
    s.cmd("MD 本地独有")
    original = s.disk.read_bytes(), s.history.read_bytes()
    for mode in ("empty", "example"):
        before = s.op(mode)
        st = s.merge(file("演练/附件", b"1"), expand=1)
        content(st, "附件", b"1", False)
        check(s.op("undo")["entries"] == before["entries"], "沙盒合并不能撤销")
        check((s.disk.read_bytes(), s.history.read_bytes()) == original, "沙盒写入本地卷或版本")
    check(len(s.op("live")["entries"]) == 1, "切回本地后出现沙盒内容")


@case("主卷损坏时禁止目录合并，保留损坏原件和可读旧版")
def damaged(s):
    s.put(("原稿", b"old", False))
    s.protect()
    old = s.image()
    s.stop()
    s.disk.write_bytes(b"damaged")
    s.start()
    check(bool(s.state()["recoveryError"]), "损坏盘没有进入恢复模式")
    with s.unchanged():
        s.merge(file("目录/文件"), expand=1, trim=1, ok=False)
        check(s.version(s.items()[0]) == old, "损坏挂载时旧版不可读")


@case("主卷替换被阻止时撤回新历史和目录树，之后仍可重新提交")
def publish_failure(s):
    s.cmd("MK 预留 30")
    s.protect()
    change = file("资料/新项", b"A")
    with s.disk.open("rb"), s.unchanged():
        result = s.merge(change, trim=1, expand=1, ok=False)
        check("vdisk.dat" in result["output"], "失败未发生在主卷替换阶段")
    for name in ("vdisk.dat.tmp", "vdisk.history.tmp", "vdisk.history.rollback"):
        check(not (s.path / name).exists(), "失败后遗留 " + name)
    updated = s.merge(change, trim=1, expand=1)
    check(not select(updated, "预留")["blocks"], "重试没有回收未用块")
    content(updated, "新项", b"A", False)


@case("命令行读取合并子树并修改，图形端重启后可再次更新同一文件")
def cross_client(s):
    s.cmd("POLICY BEST")
    s.merge(file("项目/子目录/说明", "首稿".encode()), folder("项目/空目录"))
    output = s.cli("CD /项目/子目录", "TYPE 说明", "WRITE 说明 次稿", "CD /项目/空目录")
    check("首稿\n" in output, "命令行读取的首稿错误")
    content(s.state(), "说明", "次稿".encode(), False)
    st = s.merge(file("项目/子目录/说明", "终稿".encode(), replace=True))
    check(st["best"], "丢失原有分配策略")
    check("终稿\n" in s.cli("CD /项目/子目录", "TYPE 说明"), "再合并未持久化")


def main():
    parser = argparse.ArgumentParser(description="目录合并回归验收")
    parser.add_argument("programs", nargs="?", type=Path, default=ROOT)
    programs = parser.parse_args().programs.resolve()
    for name in ("Studio.exe", "FileSystem.exe", "studio.html"):
        if not (programs / name).is_file():
            parser.error("程序目录缺失 " + name)
    work = Path(__file__).resolve().parent
    failed = 0
    for index, (title, fn) in enumerate(CASES, 1):
        label = f"M{index:02d}"
        try:
            with tempfile.TemporaryDirectory(prefix=label + "_", dir=work) as folder_path:
                lab = MergeLab(programs, folder_path)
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
