"""跨目录批量整理验收。运行 python -B -X utf8 tests/organize.py [程序目录]。
每项在新的临时卷上执行，不访问用户存档。依赖同目录的工作区与历史验收工具。
"""
import argparse
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

sys.dont_write_bytecode = True
from practical import ROOT, check, content, select
from merge import file, folder, lookup
from workspace import WorkspaceLab


CASES = []


def case(title):
    def register(fn):
        CASES.append((title, fn))
        return fn
    return register


def free(st):
    blocks = [b for e in st["entries"] for b in e["blocks"]]
    check(len(set(blocks)) == len(blocks), "块链重叠")
    return 256 - len(blocks)


def ident(st, path):
    return lookup(st, path)["id"] if path else 0


def plan(st, kind, pairs, dest=None):
    rows = []
    for src, target in pairs:
        key = str(ident(st, src))
        rows.append(key if kind == "delete" else key + "\t" + target)
    args = dict(kind=kind, plan="\n".join(rows), rev=st["rev"])
    if dest is not None:
        args["dest"] = ident(st, dest)
    return args


def refuse(s, *requests):
    """首个错误不得留下任何可见修改。预演、直接提交两条路径分别执行。"""
    with s.stable():
        for req in requests:
            for op in ("organizePreview", "organize"):
                check(s.op(op, ok=False, **req).get("output"), op + " 失败但缺少说明")


def apply(s, kind, pairs, dest=None):
    st = s.state()
    req = plan(st, kind, pairs, dest)
    expected = []
    for src, name in pairs:
        parent = src.rpartition("/")[0] if kind == "rename" else dest
        new = "" if kind == "delete" else "/" + (parent + "/" if parent else "") + name
        expected.append(dict(id=ident(st, src), oldPath="/" + src, newPath=new,
                             changed=new != "/" + src))
    changed = sum(row["changed"] for row in expected)
    with s.stable():
        preview = s.op("organizePreview", **req)
        check(preview["files"] == expected, "预演的源路径、目标路径或变化标记不符")
        check(preview["changed"] == changed and preview["freeBefore"] == free(st), "预演统计不符")
    result = s.op("organize", **req)
    check(result["rev"] == st["rev"] + int(changed > 0), "会话版本推进次数不符")
    check(result["cwd"] == st["cwd"] and result["path"] == st["path"], "整理改变了工作目录")
    check(preview["freeAfter"] == free(result), "预演与实际空闲块数不同")
    actual = s.state()
    for key in ("rev", "entries", "canUndo", "canRedo", "project", "protection", "cwd"):
        check(result[key] == actual[key], "提交结果未反映真实状态 " + key)
    return result


@case("从两个子目录收集同名文件，逐项预演并保持当前工作目录")
def collect(s):
    s.merge(file("甲/记录", b"a"), file("乙/记录", b"b"), folder("作业/附件"))
    src = s.cmd("CD 乙")
    dst = apply(s, "move", [("甲/记录", "甲 记录"), ("乙/记录", "乙 记录")], "作业/附件")
    for prefix in ("甲", "乙"):
        expected = lookup(src, prefix + "/记录") | dict(name=prefix+" 记录", parent=ident(src, "作业/附件"))
        check(lookup(dst, "作业/附件/" + prefix + " 记录") == expected, "同名文件来源或块链错误")


@case("连续摘除首、中、尾节点并按清单顺序接到根目录")
def unlink(s):
    s.merge(file("保留"), *(file("组/" + n, n.encode()) for n in "abcde"))
    pairs = [("组/" + n, n) for n in "edab"]
    st = apply(s, "move", pairs, "")
    check([e["name"] for e in st["entries"] if not e["parent"] and not e["dir"]] ==
          ["保留", "e", "d", "a", "b"], "目标目录顺序错误")
    check([e["name"] for e in st["entries"] if e["parent"]] == ["c"], "未选文件被摘除")
    check(s.restart()["entries"] == st["entries"], "重启后目录链变化")


@case("移入目标目录并占用本批另一文件刚让出的名称")
def exchange_move(s):
    first = s.merge(file("a", b"root"), file("组/a", b"group"), file("组/b", b"fixed"))
    st = apply(s, "move", [("a", "a"), ("组/a", "a0"), ("组/b", "b")], "组")
    check(ident(st, "组/a") == ident(first, "a") and ident(st, "组/a0") == ident(first, "组/a"),
          "合法让名被覆盖")
    check(lookup(st, "组/b") == lookup(first, "组/b"), "同批未变项被修改")


@case("教学盘已满仍能移动预留文件，不改变槽号、创建时间或块链")
def full_move(s):
    first = s.cmd("MD 归档", "MK a 255", "MK b 1")
    end = apply(s, "move", [("a", "a"), ("b", "b")], "归档")
    check(free(end) == 0, "移动后损失预留块")
    for name in "ab":
        check(select(first, name) | {"parent": ident(end, "归档")} == select(end, name),
              "移动重新分配了文件")


@case("在同一目录交换文件名并进行三项循环改名")
def cycle(s):
    st = s.merge(*(file(x, x.encode()) for x in "abcde"))
    names = {"a": "b", "b": "a", "c": "d", "d": "e", "e": "c"}
    out = apply(s, "rename", list(names.items()))
    for src, dest in names.items():
        check(select(st, src) | {"name": dest} == select(out, dest), "循环改名破坏文件身份")
    check([r["id"] for r in st["entries"]] == [r["id"] for r in out["entries"]], "原顺序变化")


@case("不同目录允许改为同名，精确保留空格、加号、百分号和 255 字节名称")
def distinct(s):
    s.merge(file("甲/原稿", b"A"), file("乙/原稿", b"B"), file("数字"))
    name = "记录 + 100% & 😀"
    out = apply(s, "rename", [("甲/原稿", name), ("乙/原稿", name), ("数字", "字"*85)])
    check(lookup(out, "甲/" + name)["text"] == "A" and lookup(out, "乙/" + name)["text"] == "B",
          "目录之间同名串写")
    select(out, "字"*85)


@case("后项与未选文件、目录、同批目标冲突或名称非法时拒绝整批")
def bad_last(s):
    st = s.cmd("MK a 0", "MK b 0", "MK c 0", "MD d")
    refuse(s, *(plan(st, "rename", [("a", "新"), ("b", bad)]) for bad in (
        "c", "d", "新", ".", "..", "", "有/路径", " 尾", "末 ", "a*", "？", "字"*85+"x")))


@case("全部未变化时不增加历史、不推进版本、不丢失重做记录")
def no_changes(s):
    s.cmd("MK a 1", "MK b 2")
    s.protect()
    s.cmd("MK 临时 0")
    s.op("undo")
    with s.stable():
        for kind, dest in (("rename", None), ("move", "")):
            apply(s, kind, [("b", "b"), ("a", "a")], dest)
    select(s.op("redo"), "临时")


@case("复制中文正文与二进制附件，保留签名、换行、末尾零和独立块链")
def bytes_and_links(s):
    raw = "\ufeff第一行\r\n第二行\r\n".encode()
    data = bytes(range(256)) + b"\0"
    first = s.merge(file("甲/记录", raw), file("乙/附件", data, binary=True), folder("收件"))
    out = apply(s, "copy", [("甲/记录", "记录副本"), ("乙/附件", "附件副本")], "收件")
    for name, src, binary in (("记录", raw, False), ("附件", data, True)):
        row = content(out, name + "副本", src, binary)
        check(row["parent"] == ident(out, "收件") and select(first, name) == select(out, name),
              "源文件被改写或副本位置错误")
    check(free(first) - free(out) == 6, "复制的总块数不正确")
    content(s.cmd("CD 收件", "WRITE 记录副本 修改"), "记录", raw, False)


@case("复制空预留文件仅申请目录项，满盘时原文件仍保留全部块")
def empty_copy(s):
    st = s.cmd("MK 空文件 256")
    out = apply(s, "copy", [("空文件", "空副本")], "")
    check(select(st, "空文件") == select(out, "空文件") and not select(out, "空副本")["blocks"],
          "复制了无效的预留空间")


@case("复制时差一块则整批失败，释放预留后恰好用尽余量")
def short_by_one(s):
    s.put(("a", b"x"*65, False), ("b", b"y", False))
    st = s.cmd("MK 占位 251")
    pairs = [("a", "c"), ("b", "d")]
    refuse(s, plan(st, "copy", pairs, ""))
    s.cmd("DEL 占位", "MK 占位 250")
    check(free(apply(s, "copy", pairs, "")) == 0, "申请三块后没有恰好用满")


@case("扩容盘按文件分别向上取整，拒绝复制到原名及占用同批源名")
def large_blocks(s):
    s.cmd("EXPAND")
    st = s.put(("a", b"x"*4097, False), ("b", b"\0", True))
    refuse(s, plan(st, "copy", [("a", "a")], ""), plan(st, "copy", [("a", "b"), ("b", "c")], ""))
    out = apply(s, "copy", [("a", "c"), ("b", "d")], "")
    check(free(st) - free(out) == 3 and len(select(out, "c")["blocks"]) == 2, "大块卷取整错误")


@case("跨目录删除后只回收被选文件，空目录和未选文件继续可访问")
def remove(s):
    st = s.merge(file("甲/a", b"x"*65), file("甲/b", b"B"), file("乙/c", b"z"*128))
    out = apply(s, "delete", [("甲/a", ""), ("乙/c", "")])
    check(free(out) - free(st) == 4 and len(out["entries"]) == 3, "释放量或目录项数错误")
    check(lookup(out, "甲/b") == lookup(st, "甲/b") and lookup(out, "乙")["dir"], "误删未选项")
    check(s.op("undo")["entries"] == st["entries"], "撤销未恢复全部删除项")


@case("删除有暂存草稿的文件后停用原位恢复，整批撤销可重新定位")
def draft(s):
    st = s.merge(file("a", b"old"), file("b"))
    token = s.save(select(st, "a"), "暂存")
    apply(s, "delete", [("a", ""), ("b", "")])
    info = s.op("draft")
    check(info["id"] == -1 and info["token"] == token and info["text"] == "暂存", "草稿误丢失或误定位")
    s.op("undo")
    check(s.op("draft")["id"] == ident(st, "a"), "撤销后原位目标错误")


@case("严格解析操作类型、制表符、行尾、重复编号及缺失字段")
def format_guard(s):
    st = s.cmd("MK a 0")
    i = ident(st, "a")
    req = dict(rev=st["rev"], kind="rename", plan=f"{i}\tb")
    refuse(s, req | {"kind": "cut"}, req | {"dest": 0}, req | {"kind": "move"},
           req | {"kind": "delete"}, {"kind": "delete", "rev": st["rev"]},
           *(req | {"plan": p} for p in ("", str(i), f"{i}\tb\n", f"{i}\tb\n{i}\tc",
                                         f"{i}\tb\tc", f"+{i}\tb", f"0{i}\tb", f"{i}\tb\r")))


@case("根目录、特殊项、已释放槽位、目录和不存在槽位均不能作为源文件")
def slot_guard(s):
    before = s.cmd("MD 子目录", "MK 空 1", "MK a 1")
    st = s.cmd("DEL 空")
    base = plan(st, "delete", [("a", "")])
    refuse(s, *(base | {"plan": base["plan"] + "\n" + str(i)}
                for i in (0, 1, 2, ident(before, "子目录"), ident(before, "空"), 999, 1000, -1)))


@case("会话版本缺失或过期、槽号已复用时拒绝旧计划")
def stale(s):
    st = s.cmd("MK a 1")
    req = plan(st, "delete", [("a", "")])
    s.op("organizePreview", **req)
    other = s.cmd("DEL a", "MK b 2")
    check(ident(other, "b") == ident(st, "a"), "未构造出复用槽号")
    refuse(s, req, {"kind": "delete", "plan": req["plan"]})


@case("512 项改名全部成功，多一项即拒绝且不损伤最后一项")
def max_count(s):
    names = [f"f{i}" for i in range(513)]
    s.merge(*(file(n) for n in names[:-1]))
    st = s.cmd("MK f512 0")
    pairs = [(n, "新" + n) for n in names]
    refuse(s, plan(st, "rename", pairs))
    out = apply(s, "rename", pairs[:-1])
    check(len(out["entries"]) == 513 and select(out, "f512") == select(st, "f512"), "越界修改")
    check(all(ident(st, n) == ident(out, "新" + n) for n in names[:-1]), "改名不完整")


@case("目录表只余一个槽时拒绝两份空副本，重用释放槽后成功")
def slot_limit(s):
    s.merge(*(file(f"f{i}") for i in range(500)))
    st = s.merge(*(file(f"f{i}") for i in range(500, 996)))
    pairs = [("f0", "甲"), ("f1", "乙")]
    refuse(s, plan(st, "copy", pairs, ""))
    s.cmd("DEL f995")
    out = apply(s, "copy", pairs, "")
    check(len(out["entries"]) == 997 and free(out) == 256, "目录项边界或空文件分配错误")


@case("目标目录无效、被普通文件占用、被删空槽及同目录重名均拒绝")
def dest_guard(s):
    before = s.cmd("MD 空", "MK a 0", "MK b 0")
    st = s.cmd("RD 空")
    req = plan(st, "move", [("a", "c")], "")
    refuse(s, *(req | {"dest": i} for i in ("", "00", 1, 2, ident(st, "a"), ident(before, "空"), 999)),
           plan(st, "move", [("a", "b")], ""))


@case("一次提交仅写一份前态快照，撤销与重做逐字节复原")
def undo_redo(s):
    s.merge(file("a", b"X"), file("b", b"Y"), folder("收件"))
    s.protect()
    before, old = s.image(), s.items()
    apply(s, "move", [("a", "甲"), ("b", "乙")], "收件")
    after, rows = s.image(), s.items()
    check(rows[1:] == old and s.version(rows[0]) == before and before != after, "历史未按整批留点")
    s.op("undo")
    check(s.image() == before, "撤销后主卷与原件不同")
    s.op("redo")
    check(s.image() == after, "重做后主卷与提交结果不同")


@case("临时文件被占用时提交失败，历史、主卷和重做栈均保留")
def commit_error(s):
    s.cmd("MK a 1", "MK b 2", "MK 临时 0")
    s.op("undo")
    s.protect()
    st = s.state()
    req = plan(st, "delete", [("a", ""), ("b", "")])
    blocker = s.path / "vdisk.history.tmp"
    blocker.write_bytes(b"occupied")
    with s.stable():
        s.op("organizePreview", **req)
        s.op("organize", ok=False, **req)
    check(blocker.read_bytes() == b"occupied", "冲突文件被覆盖")
    blocker.unlink()
    select(s.op("redo"), "临时")


@case("命名盘重启后保留整理结果和独立快照，旧盘计划不能跨盘提交")
def project(s):
    first = s.merge(file("a", b"X"), file("b", b"Y"))
    stale_req = plan(first, "delete", [("a", "")])
    s.switch("课程", size=64, clone=True)
    refuse(s, stale_req)
    s.protect()
    before = s.image()
    result = apply(s, "rename", [("a", "b"), ("b", "a")])
    s.restart()
    check(s.image() == before, "污染默认盘")
    check(s.switch("课程")["entries"] == result["entries"] and s.version(s.items()[0]) == before,
          "重启后命名盘或快照丢失")


@case("沙盒整理可撤销且不落地，命令行能重读本地批量移动结果")
def entry_points(s):
    s.merge(file("a", b"X"), file("b", b"Y"), folder("资料"))
    apply(s, "move", [("a", "甲"), ("b", "乙")], "资料")
    saved = s.disk.read_bytes()
    s.op("empty")
    st = s.cmd("MK 临时 2", "MK 暂存 3")
    apply(s, "delete", [("临时", ""), ("暂存", "")])
    check(s.op("undo")["entries"] == st["entries"] and s.disk.read_bytes() == saved, "沙盒隔离失败")
    log = s.cli("CD 资料", "TYPE 甲", "TYPE 乙")
    check("X" in log.splitlines() and "Y" in log.splitlines() and s.disk.read_bytes() == saved,
          "命令行读取结果错误")


def main():
    parser = argparse.ArgumentParser(description="跨目录批量整理验收")
    parser.add_argument("programs", type=Path, nargs="?", default=ROOT)
    programs = parser.parse_args().programs.resolve()
    for name in ("Studio.exe", "FileSystem.exe", "studio.html"):
        if not (programs / name).is_file():
            parser.error("程序目录缺少 " + name)
    work = Path(__file__).resolve().parent
    failed = 0
    for i, (title, fn) in enumerate(CASES, 1):
        label = f"O{i:02d}"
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
