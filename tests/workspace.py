"""项目盘与编辑草稿的独立验收。运行 python -B -X utf8 tests/workspace.py [程序目录]。
每项使用新的临时目录和真实 Studio 进程。所有故障注入仅针对该项的测试副本。
"""
import argparse
from contextlib import contextmanager
from pathlib import Path
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
from practical import ROOT, Lab, check, content, fields, select
from merge import MergeLab, file


CASES = []


def case(title):
    def register(fn):
        CASES.append((title, fn))
        return fn
    return register


class WorkspaceLab(MergeLab):
    def folder(self, name):
        return self.path / "项目磁盘" / name if name else self.path

    def listing(self):
        rows = self.op("projects")["projects"]
        by_name = {row["name"]: row for row in rows}
        check(len(rows) == len(by_name) and rows[0]["name"] == "", "缺默认盘或项目重名")
        return by_name

    def request(self, op, **values):
        return self.op(op, rev=self.state()["rev"], **values)

    def switch(self, name="", *, size=None, clone=False):
        before = self.state()
        if size is None:
            st = self.request("openProject", name=name)
        else:
            st = self.request("newProject", name=name, size=size, clone=int(clone))
        check(st["rev"] > before["rev"] and st["project"] == name and st["mode"] == "live",
              "切换后版本、盘名或模式异常")
        check(st["path"] == "/" and not st["canUndo"] and not st["canRedo"], "切换后仍保留旧操作栈或目录")
        return st

    def save(self, entry, text, token=""):
        info = self.request("draftSave", id=entry["id"], text=text, token=token)
        check(bool(info["token"]) and info["time"], "未返回草稿时间或令牌")
        return info["token"]

    @contextmanager
    def stable(self):
        def snapshot():
            # vdisk.lock 由服务独占，不能以普通文件方式读取。
            return {p.relative_to(self.path): p.read_bytes()
                    for p in self.path.rglob("vdisk.*") if p.name != "vdisk.lock" and p.is_file()}
        before, raw = self.state(), snapshot()
        yield
        check(self.state() == before, "失败或只读操作改变了工作盘、会话或操作栈")
        check(snapshot() == raw, "失败或只读操作改变了镜像、历史、草稿或临时文件")


@case("默认盘与中文项目独立统计文件、目录、有效字节和预留块")
def list_projects(s):
    s.cmd("MK 预留 3", "MD 课程", "CD 课程", "MK 说明 0", "WRITE 说明 汉字")
    st = s.switch("实验 A（春）", size=4096)
    check(not st["entries"] and st["blockSize"] == 4096, "新建大盘非空或块长异常")
    s.put(("说明", b"x"*4097, False))
    with s.stable():
        rows = s.listing()
        check(set(rows) == {"", "实验 A（春）"}, "项目列表遗漏")
        for name, expected in [("", (2, 1, 6, 4, 64)), ("实验 A（春）", (1, 0, 4097, 2, 4096))]:
            row = rows[name]
            got = tuple(row[k] for k in ("files", "dirs", "bytes", "used", "blockSize"))
            check(not row["error"] and row["exists"] and got == expected, f"{name} 统计为 {got}")
    check(s.restart()["project"] == "" and s.listing() == rows, "重启后目录或项目统计变化")


@case("两个项目各自写满 16 KiB 和 1 MiB，切回后核对全部字节")
def capacity(s):
    small = ("数据.bin", bytes(range(256))*64, True)
    large = ("数据.bin", bytes(range(255, -1, -1))*4096, True)
    for name, size, item in [("小卷", 64, small), ("大卷", 4096, large)]:
        s.switch(name, size=size)
        check(len(content(s.put(item), *item)["blocks"]) == 256, "未写满 256 块")
        s.op("import", ok=False, **fields(("溢出", b"x", False)))
    check(not s.restart()["entries"], "写满项目影响了默认盘")
    for name, item in [("大卷", large), ("小卷", small)]:
        content(s.switch(name), *item)


@case("切换清空会话撤销栈，持久历史和分配策略仍按盘隔离")
def independent_history(s):
    s.cmd("MK 计划 0", "POLICY BEST")
    s.protect()
    s.cmd("WRITE 计划 甲")
    root_versions = s.items()
    project = s.switch("乙", size=64)
    check(not project["best"] and not project["protection"] and not s.items(), "新盘继承了默认盘设置")
    s.cmd("MK 计划 0", "WRITE 计划 乙")
    image = s.image()
    s.request("checkpoint")
    s.cmd("MD 临时")
    s.op("undo")
    old = s.switch()
    check(old["best"] and old["protection"] and s.items() == root_versions, "默认盘历史或策略改变")
    content(old, "计划", "甲".encode(), False)
    s.op("redo", ok=False)
    s.restart()
    content(s.switch("乙"), "计划", "乙".encode(), False)
    rows = s.items()
    check(len(rows) == 1 and s.version(rows[0]) == image, "项目还原点被其他盘替代")


@case("拒绝设备名、路径、重复名和非法容量，允许 24 个中文字符")
def validate(s):
    s.switch("Lab", size=64)
    s.switch("课"*24, size=64)
    with s.stable():
        for name in ("", "默认盘", ".", "..", "../外部", r"x\y", "a:b", "起 ", " 首", "A.B",
                     "课"*25, "cOn", "NUL", "Lpt1", "COM9", "Lab", "lab"):
            s.request("newProject", name=name, size=64, ok=False)
        for name in ("lab", "../外部", "不存在"):
            s.request("openProject", name=name, ok=False)
        for others in ({"size": 512}, {"size": 4096, "clone": 1}, {"size": 64, "clone": 9}):
            s.request("newProject", name="容量", ok=False, **others)
    check(set(s.listing()) == {"", "Lab", "课"*24}, "无效请求遗留项目")


@case("24 个命名盘达到上限后拒绝再建，最早的盘仍可读写")
def maximum(s):
    for n in range(24):
        s.switch(f"课题-{n}", size=64)
    with s.stable():
        s.request("newProject", name="超量", size=64, ok=False)
    check(len(s.listing()) == 25 and not s.folder("超量").exists(), "上限或项目数量错误")
    s.switch("课题-0")
    s.cmd("MK 记录 0", "WRITE 记录 正常")
    s.switch()
    content(s.switch("课题-0"), "记录", "正常".encode(), False)


@case("建盘、切换和跨盘预览拒绝过期版本或缺失的必要字段")
def revisions(s):
    old = s.state()["rev"]
    fresh = s.switch("目标", size=64)["rev"]
    with s.stable():
        for action, args in (("newProject", {"name": "新建", "size": 64}),
                             ("openProject", {"name": ""}), ("projectImage", {"name": ""})):
            s.op(action, ok=False, **args)
            s.op(action, rev=old, ok=False, **args)
            s.op(action, rev=fresh, ok=False)
        s.request("projectImage", name="目标", ok=False)


@case("第二进程占用目标时保留原盘写锁和重做栈，释放后可接续操作")
def lock(s):
    s.switch("占用", size=64)
    s.switch()
    s.cmd("MD 当前", "CD 当前", "MK 待重做 0")
    s.op("undo")
    other = Lab(s.bin, s.folder("占用"))
    try:
        other.start()
        other.cmd("MK 第二进程 0")
        with s.stable():
            s.request("openProject", name="占用", ok=False)
            cli = subprocess.run([str(s.bin / "FileSystem.exe")], cwd=s.path,
                                 input=b"EXIT\n", capture_output=True, timeout=15)
            check(cli.returncode != 0 and "写锁" in cli.stdout.decode(), "切换失败后原盘写锁丢失")
        select(s.op("redo"), "待重做")
    finally:
        other.stop()
    select(s.switch("占用"), "第二进程")
    released = subprocess.run([str(s.bin / "FileSystem.exe")], cwd=s.path,
                              input=b"CHECK\nEXIT\n", capture_output=True, timeout=15)
    check(released.returncode == 0 and "一致性检查通过" in released.stdout.decode(), "切换成功后未释放原锁")


@case("区分截断、缺失和异常类型的镜像，正常盘和待重做操作不受影响")
def broken_project(s):
    names = ["截断", "缺失", "目录"]
    for name in names:
        s.switch(name, size=64)
    s.switch()
    (s.folder("截断") / "vdisk.dat").write_bytes(b"VFS3 damaged")
    (s.folder("缺失") / "vdisk.dat").unlink()
    wrong = s.folder("目录") / "vdisk.dat"
    wrong.unlink()
    wrong.mkdir()
    # 某些移动磁盘不支持硬链接。在支持的文件系统上补测双名文件。
    alias = s.folder("硬链接")
    alias.mkdir()
    copy = s.path / "临时镜像"
    copy.write_bytes(s.disk.read_bytes())
    try:
        (alias / "vdisk.dat").hardlink_to(copy)
    except OSError:
        alias.rmdir()
    else:
        names.append("硬链接")
    s.cmd("MK 保留 0", "MD 可重做")
    s.op("undo")
    with s.stable():
        rows = s.listing()
        for name in names:
            check(rows[name]["error"], "列表遗漏异常项目")
            for op in ("openProject", "projectImage"):
                s.request(op, name=name, ok=False)
    select(s.op("redo"), "可重做")


@case("跨盘只读预览后合并所选文件，保留源盘空目录及目标独有数据")
def transfer(s):
    raw = b"\xff\x00A\x00"
    s.switch("来源", size=64)
    s.cmd("MD 资料", "CD 资料", "MD 空", "MK 不选 0")
    s.put(("原始.bin", raw, True))
    saved = s.image()
    s.switch()
    s.cmd("MK 本地 0")
    with s.stable():
        image = s.request("projectImage", name="来源")["image"]
        check(image == saved, "跨盘读取的镜像与源盘不同")
        view = s.op("contents", image=image)
        selected = content(view, "原始.bin", raw, True)
    st = s.merge(file("导入/原始.bin", bytes.fromhex(selected["hex"]), binary=True))
    content(st, "原始.bin", raw, True)
    check({e["name"] for e in st["entries"]} == {"导入", "本地", "原始.bin"}, "合并范围错误")
    select(s.op("undo"), "本地")
    s.switch("来源")
    check(s.image() == saved and select(s.state(), "空")["dir"], "源盘被改写")


@case("复制本地盘保留文件和 FAT 布局，独立修改副本且不复制历史和草稿")
def clone_local(s):
    st = s.cmd("MK hole 1", "MK 中间 2", "DEL hole", "MK 说明 3", "POLICY BEST")
    s.protect()
    token = s.save(select(st, "说明"), "未提交")
    saved = s.image()
    cloned = s.switch("独立副本", size=64, clone=True)
    check(s.image() == saved and not cloned["hasDraft"] and not cloned["protection"] and not s.items(),
          "副本布局改变或带入原盘私有记录")
    s.cmd("WRITE 说明 仅副本")
    s.switch()
    check(s.image() == saved and s.op("draft")["token"] == token, "副本改动影响原盘")


@case("沙盒另存为真实项目，重启后可打开且默认盘保持原样")
def clone_practice(s):
    s.cmd("MK 原有 0")
    original = s.disk.read_bytes()
    sandbox = s.op("practice")
    saved = s.image()
    st = s.switch("演练结果", size=sandbox["blockSize"], clone=True)
    check(not st["practice"] and s.image() == saved, "演练副本状态不符")
    check(s.disk.read_bytes() == original, "演练副本覆盖了默认盘")
    select(s.restart(), "原有")
    s.switch("演练结果")
    check(s.image() == saved, "演练副本未持久化")


@case("草稿逐字节保留签名、换行和控制字符，不占用数据块或增加还原点")
def save_text(s):
    original = "\ufeff中文 & + %\r\n第二行\r\n"
    draft = original + "😀\n\x00\nADLER32 10\n"
    s.cmd("MD 课程", "CD 课程")
    entry = select(s.put(("计划 书.txt", original.encode(), False)), "计划 书.txt")
    s.protect()
    s.cmd("MK 临时 0")
    s.op("undo")
    before, image, history = s.state(), s.image(), s.history.read_bytes()
    token = s.save(entry, draft)
    after = s.state()
    check(after == dict(before, hasDraft=True), "暂存改变了正式文件、版本或撤销栈")
    check(s.image() == image and s.disk.read_bytes() == image.encode() and
          s.history.read_bytes() == history, "暂存改写了正式卷或历史")
    with s.stable():
        d = s.op("draft")
        check(d["path"] == "/课程/计划 书.txt" and d["id"] == entry["id"] and d["time"] and
              d["created"] == entry["created"] and d["original"] == original and
              d["text"] == draft and d["token"] == token, "草稿无法无损读回")
    select(s.op("redo"), "临时")


@case("强制终止测试进程后重启，取回最后成功暂存的编辑并另存副本")
def crash(s):
    s.cmd("MD 笔记", "CD 笔记")
    row = select(s.put(("讲义", b"old", False)), "讲义")
    token = s.save(row, "初稿")
    token = s.save(row, "终稿\r\n", token)
    # 仅终止本用例创建的临时服务，跳过 quit 和正常析构。
    s.proc.kill()
    s.proc.wait(10)
    st = s.restart()
    check(st["hasDraft"] and st["path"] == "/", "异常退出后未提示草稿")
    content(st, "讲义", b"old", False)
    d = s.op("draft")
    check(d["path"] == "/笔记/讲义" and d["id"] == row["id"] and d["token"] == token and
          d["text"] == "终稿\r\n", "最后一次已确认的草稿未保留")
    s.put(("讲义_恢复", d["text"].encode(), False))
    s.request("draftClear", token=token)
    again = s.restart()
    check(not again["hasDraft"], "清理草稿后重新出现")
    content(again, "讲义", b"old", False)
    content(again, "讲义_恢复", "终稿\r\n".encode(), False)


@case("并发编辑令牌过期、换目标及删除后重建时均拒绝旧请求")
def conflict(s):
    st = s.cmd("MK 甲 0", "MK 乙 0")
    a, b = select(st, "甲"), select(st, "乙")
    first = s.save(a, "同一文本")
    second = s.save(a, "同一文本", first)
    check(second != first, "重复写入未换令牌")
    with s.stable():
        for token in ("", first):
            s.request("draftSave", id=a["id"], text="冲突", token=token, ok=False)
            s.request("draftClear", token=token, ok=False)
        s.request("draftSave", id=b["id"], text="换目标", token=second, ok=False)
    s.request("draftClear", token=second)
    s.request("draftSave", id=a["id"], text="迟到", token=second, ok=False)
    third = s.save(a, "同一文本")
    check(third != second, "重建草稿沿用了旧令牌")
    with s.stable():
        s.request("draftClear", token=second, ok=False)


@case("拒绝草稿缺参、过期会话、非法槽号、目录及二进制目标")
def inputs(s):
    old = s.cmd("MD 目录")["rev"]
    st = s.put(("文件", b"", False), ("附件", b"\x00\xff", True))
    row = select(st, "文件")
    with s.stable():
        for args in ({}, {"rev": old}):
            s.op("draftSave", id=row["id"], text="冲突", ok=False, **args)
        for idx in (0, -1, 1000, "3a", select(st, "目录")["id"], select(st, "附件")["id"]):
            s.request("draftSave", id=idx, text="草稿", ok=False)
        s.request("draftSave", id=row["id"], ok=False)
        s.request("draftSave", text="草稿", ok=False)
        s.op("draft", ok=False)
    token = s.save(row, "")
    check(s.op("draft")["text"] == "", "空文本被拒绝")
    with s.stable():
        s.op("draftClear", token=token, ok=False)
        s.op("draftClear", rev=old, token=token, ok=False)


@case("命令行改写原文后停用直接写回，按新名称恢复两版内容")
def changed(s):
    entry = select(s.put(("说明", b"v1", False)), "说明")
    token = s.save(entry, "v2")
    s.cli("WRITE 说明 v3")
    with s.stable():
        d = s.op("draft")
        check(d["id"] == -1 and d["original"] == "v1" and d["text"] == "v2", "未识别原文变化")
        s.request("draftSave", id=entry["id"], text="v4", token=token, ok=False)
    merged = s.put(("说明_恢复", d["text"].encode(), False))
    content(merged, "说明", b"v3", False)
    content(merged, "说明_恢复", b"v2", False)


@case("原件移动、删除、同槽位被二进制文件复用后拒绝原位恢复")
def moved(s):
    st = s.cmd("MD 其他", "MK 文本 0")
    row = select(st, "文本")
    s.save(row, "暂存")
    s.cmd("MOVE 文本 其他")
    check(s.op("draft")["id"] == -1, "改路径后仍可自动写回")
    s.op("undo")
    check(s.op("draft")["id"] == row["id"], "恢复原路径后未能识别原件")
    s.cmd("DEL 文本")
    check(s.op("draft")["id"] == -1, "删除后仍可写回")
    binary = select(s.put(("文本", b"", True)), "文本")
    check(binary["id"] == row["id"], "未构造槽位复用")
    check(s.op("draft")["id"] == -1 and s.op("draft")["text"] == "暂存", "误认二进制替代项")


@case("16 KiB 满盘仍可暂存 1 MiB，多一字节失败并保留原草稿")
def draft_limit(s):
    entry = select(s.cmd("MK 预留 256", "MK 正文 0"), "正文")
    text = "汉"*349525 + "!"
    check(len(text.encode()) == 1048576, "边界样本长度不符")
    token = s.save(entry, text)
    with s.stable():
        s.request("draftSave", id=entry["id"], text=text+"?", token=token, ok=False)
        s.op("cmd", line="WRITE 正文 x", ok=False)
    check(s.restart()["hasDraft"] and s.op("draft")["text"] == text, "超限或满卷导致草稿丢失")


@case("暂存临时路径被占用时保留原稿，解除阻塞后原令牌可重试")
def draft_failure(s):
    row = select(s.cmd("MK 原稿 0"), "原稿")
    token = s.save(row, "读回")
    blocked = s.path / "vdisk.draft.tmp"
    blocked.mkdir()
    with s.stable():
        s.request("draftSave", id=row["id"], text="新稿", token=token, ok=False)
    blocked.rmdir()
    check(s.op("draft")["text"] == "读回", "写入失败破坏了旧稿")
    s.save(row, "新稿", token)
    check(s.op("draft")["text"] == "新稿" and not blocked.exists(), "重试失败或残留临时文件")


@case("草稿校验损坏不妨碍正常读写，仅允许清理确认过的损坏副本")
def draft_corrupt(s):
    row = select(s.put(("原稿", b"raw", False)), "原稿")
    token = s.save(row, "abcdefg")
    path = s.path / "vdisk.draft"
    raw = path.read_bytes()
    check(b"abcdefg" in raw, "未找到草稿正文")
    path.write_bytes(raw.replace(b"abcdefg", b"bbcdefg"))
    st = s.restart()
    check(st["hasDraft"] and st["draftError"] and st["draftClearToken"], "未标记损坏草稿")
    with s.stable():
        s.op("draft", ok=False)
        s.request("draftSave", id=row["id"], text="覆盖", ok=False)
        s.request("draftClear", token=token, ok=False)
    content(s.cmd("MK 新文件 0", "CHECK"), "原稿", b"raw", False)
    path.write_bytes(raw[:20])
    with s.stable():
        s.request("draftClear", token=st["draftClearToken"], ok=False)
    s.request("draftClear", token=s.state()["draftClearToken"])
    check(not path.exists() and not s.state()["draftError"], "损坏草稿未清理")


@case("空盘、示例和恢复演练均不能读取、改写或删除真实草稿")
def sandbox(s):
    row = select(s.cmd("MK 原稿 0"), "原稿")
    token = s.save(row, "原稿草稿")
    for op in ("empty", "example", "practice"):
        st = s.op(op)
        check(st["mode"] == "sandbox" and st["project"] == "" and not st["hasDraft"],
              "沙盒暴露了本地盘名称或草稿状态")
        entry = select(s.cmd("MK 沙盒文件 0"), "沙盒文件")
        with s.stable():
            s.op("draft", ok=False)
            s.request("draftSave", id=entry["id"], text="演练", ok=False)
            s.request("draftClear", token=token, ok=False)
    check(s.op("live")["hasDraft"] and s.op("draft")["token"] == token, "返回本地时草稿丢失")


@case("同名同槽文件分盘暂存，切换和重启后令牌、内容及清除范围独立")
def isolated(s):
    entry = select(s.cmd("MK 讲义 0"), "讲义")
    first = s.save(entry, "默认盘草稿")
    st = s.switch("课程", size=64, clone=True)
    other = select(st, "讲义")
    check(other == entry, "副本条目身份不同")
    second = s.save(other, "项目盘草稿")
    with s.stable():
        s.request("draftClear", token=first, ok=False)
        s.request("draftSave", id=entry["id"], token=first, text="错误盘", ok=False)
    check(all(r["hasDraft"] for r in s.listing().values()), "盘列表未标注两份草稿")
    check(s.restart()["hasDraft"] and s.op("draft")["text"] == "默认盘草稿", "默认盘草稿错误")
    s.request("draftClear", token=first)
    rows = s.listing()
    check(not rows[""]["hasDraft"] and rows["课程"]["hasDraft"], "清除影响其他项目")
    s.switch("课程")
    d = s.op("draft")
    check(d["token"] == second and d["text"] == "项目盘草稿", "项目草稿内容错误")


def main():
    parser = argparse.ArgumentParser(description="项目盘与编辑草稿验收")
    parser.add_argument("programs", nargs="?", type=Path, default=ROOT)
    programs = parser.parse_args().programs.resolve()
    for name in ("Studio.exe", "FileSystem.exe", "studio.html"):
        if not (programs / name).is_file():
            parser.error("程序目录缺失 " + name)
    work = Path(__file__).resolve().parent
    failed = 0
    for index, (title, fn) in enumerate(CASES, 1):
        label = f"W{index:02d}"
        try:
            with tempfile.TemporaryDirectory(prefix=label + "_", dir=work) as folder:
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
