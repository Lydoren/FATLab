"""Studio 和命令行的端到端验收。运行 python -B -X utf8 tests/practical.py [程序目录]。
仅使用标准库，每项测试单独建盘，不打开浏览器，不访问原来的 vdisk.dat。
"""
import argparse
from contextlib import contextmanager
from http.client import HTTPConnection
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from urllib.parse import urlencode, urlsplit
import zlib

ROOT = Path(__file__).resolve().parents[1]
CASES = []


def case(title):
    def register(fn):
        CASES.append((title, fn))
        return fn
    return register


def check(ok, why):
    if not ok:
        raise AssertionError(why)


def select(st, name, parent=None):
    found = [e for e in st["entries"] if e["name"] == name
             and (parent is None or e["parent"] == parent)]
    check(len(found) == 1, f"{name} 应有一项，实际 {len(found)}")
    return found[0]


def content(st, name, raw, binary):
    """按原输入字节校验，保留 BOM、尾零和 CRLF。"""
    f = select(st, name)
    check(f["binary"] is binary and f["bytes"] == len(raw), name + " 类型或长度错误")
    if binary:
        check(f["text"] == "" and f["hex"] == raw.hex(), name + " 二进制内容错误")
    else:
        check(f["text"].encode("utf-8") == raw, name + " 文本内容错误")
    return f


def fields(*files):
    form = {"count": str(len(files))}
    for i, (name, raw, binary) in enumerate(files):
        form.update({f"name{i}": name, f"hex{i}": raw.hex(), f"binary{i}": int(binary)})
    return form


class Lab:
    def __init__(self, programs, folder):
        self.bin = programs
        self.path = Path(folder)
        self.disk = self.path / "vdisk.dat"
        self.proc = None

    def start(self):
        self.proc = subprocess.Popen([str(self.bin / "Studio.exe"), "--no-open"],
                                     cwd=self.path, stdout=subprocess.PIPE,
                                     stderr=subprocess.STDOUT)
        first = self.proc.stdout.readline().decode("utf-8", "replace").strip()
        addr = urlsplit(first)
        check(addr.hostname == "127.0.0.1" and addr.port, "Studio 启动异常 " + first)
        self.host = addr.netloc

    def stop(self):
        if self.proc is not None and self.proc.poll() is None:
            try:
                self.op("quit")
                check(self.proc.wait(10) == 0, "Studio 未正常退出")
            finally:
                if self.proc.poll() is None:
                    self.proc.terminate()
                    self.proc.wait(10)
        if self.proc is not None:
            self.proc.stdout.close()
            self.proc = None

    def restart(self):
        self.stop()
        self.start()
        return self.state()

    def cli(self, *commands, errors=0):
        self.stop()  # 退出后再由 CLI 打开同一卷，不绕过写锁
        request = ("\n".join(commands) + "\nCHECK\nEXIT\n").encode()
        run = subprocess.run([str(self.bin / "FileSystem.exe")], cwd=self.path,
                             input=request, capture_output=True, timeout=20)
        text = run.stdout.decode("utf-8").replace("\r\n", "\n")
        check(run.returncode == 0 and text.endswith("一致性检查通过\n"), text[-250:])
        check(text.count("错误：") == errors, text[-250:])
        self.start()
        return text

    def op(self, action=None, ok=True, **params):
        conn = HTTPConnection(self.host, timeout=25)
        try:
            if action is None:
                conn.request("GET", "/api/state")
            else:
                conn.request("POST", "/api/action", urlencode(dict(op=action, **params)),
                             {"X-VFS": "1", "Origin": "http://" + self.host,
                              "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"})
            response = conn.getresponse()
            data = response.read()
            check(response.status == 200, f"HTTP {response.status} {data[:100]!r}")
            answer = json.loads(data)
            check(answer["ok"] is ok, f"{action} 预期 ok={ok}，实际 {answer.get('output','')[:130]}")
            return answer
        finally:
            conn.close()

    def state(self):
        return self.op()

    def cmd(self, *lines):
        for line in lines:
            result = self.op("cmd", line=line)
        return result

    def put(self, *files):
        return self.op("import", **fields(*files))

    def image(self):
        return self.op("backup")["image"]

    @contextmanager
    def untouched(self):
        first, stored = self.state(), self.disk.read_bytes()
        yield
        check(first == self.state(), "失败或只读操作改变了状态、版本号或撤销记录")
        check(stored == self.disk.read_bytes(), "失败或只读操作修改了磁盘镜像")


@case("混合导入保留 UTF-8 签名、中文、换行和零字节，整批撤销与重做")
def mixed(s):
    files = [("中文 讲义.txt", ("\ufeff"+"A"*60+"汉字\r\n🍓 + % &\n").encode(), False),
             ("原始.bin", b"\0\xff\x80\x00\x04\0", True),
             ("空白.txt", b"", False), ("空白.bin", b"", True)]
    first = s.put(*files)
    check(not s.op("undo")["entries"], "一次撤销未移除整批文件")
    for state in (first, s.op("redo"), s.restart()):
        for record in files:
            f = content(state, *record)
            check(len(f["blocks"]) == (len(record[1])+63)//64, "导入块数不正确")


@case("批量上限、缺失字段、十六进制格式和文本编码校验")
def limits(s):
    files = [(f"b{i}", bytes([i]), True) for i in range(33)]
    with s.untouched():
        for bad in [fields(), fields(*files), {"count": 1},
                    *[dict(fields(files[0]), **issue) for issue in
                      ({"hex0": "F"}, {"hex0": "XY"}, {"binary0": 2},
                       {"hex0": "fffe", "binary0": 0})]]:
            s.op("import", ok=False, **bad)
    st = s.put(*files[:32])
    check(len(st["entries"]) == 32, "32 个文件未全部导入")
    for record in files[:32]:
        content(st, *record)


@case("第二个文件重名或超出容量时整批回滚")
def batch_failure(s):
    s.cmd("MK 已有 254")
    first = ("新增", b"ok", False)
    with s.untouched():
        for name in ("新增", "已有", "非法?", "超限"):
            other = (name, b"x"*(65 if name == "超限" else 1), True)
            s.op("import", ok=False, **fields(first, other))
    check(not s.op("undo")["entries"], "失败导入污染了历史记录")


@case("跨段二进制文件独立复制、整理、文本操作保护及重启")
def binary_ops(s):
    raw = bytes(range(250)) + b"\0"*6
    s.cmd("MK hole 2", "MK keep 3", "DEL hole")
    st = s.put(("a.bin", raw, True))
    check(select(st, "a.bin")["blocks"] == [0, 1, 5, 6], "未得到预定的跨段布局")
    with s.untouched():
        for line in ("TYPE a.bin", "WRITE a.bin xx", "APPEND a.bin y"):
            err = s.op("cmd", ok=False, line=line)
            check("二进制" in err["output"], "二进制操作报错原因不符")
    cp = s.cmd("COPY a.bin b.bin")
    check(set(select(cp, "a.bin")["blocks"]).isdisjoint(content(cp, "b.bin", raw, True)["blocks"]),
          "复制文件共用了块")
    s.cmd("DEL a.bin", "DEFRAG")
    content(s.restart(), "b.bin", raw, True)


@case("碎片卷扩容保留原链、正文、预分配和策略，禁止重复扩容")
def expand(s):
    files = [("x", b"\0\xff"*120, True), ("y", ("扩容"*40).encode(), False)]
    s.cmd("MK hole 2", "MK reserve 3", "DEL hole")
    s.put(*files)
    old = s.cmd("POLICY BEST")
    bigger = s.cmd("EXPAND")
    check(bigger["entries"] == old["entries"] and bigger["blockSize"] == 4096 and bigger["best"],
          "扩容后文件状态或策略改变")
    with s.untouched():
        s.op("cmd", line="EXPAND", ok=False)
    check(s.op("undo")["blockSize"] == 64, "扩容无法撤销")
    check(s.op("redo")["blockSize"] == 4096, "扩容无法重做")
    restart = s.restart()
    check(restart["entries"] == old["entries"] and restart["blockSize"] == 4096, "扩容未持久化")
    after = s.cmd("WRITE y " + "扩容"*40)
    check(len(content(after, *files[1])["blocks"]) == 1, "覆盖时未按大块缩容")


@case("1 MiB 上限、超限拒绝、全盘备份与恢复")
def capacity(s):
    s.cmd("EXPAND")
    raw = bytes(range(256))*4096
    with s.untouched():
        s.op("import", ok=False, **fields(("过大", raw+b"x", True)))
    st = s.put(("整盘", raw, True))
    check(content(st, "整盘", raw, True)["blocks"] == list(range(256)), "最后一块未被使用")
    s.op("import", ok=False, **fields(("溢出", b"X", True)))
    snapshot = s.image()
    info = s.op("inspect", image=snapshot)
    check(info["bytes"] == len(raw) and info["used"] == 256, "大文件镜像预检不符")
    s.cmd("DEL 整盘")
    s.op("restore", image=snapshot)
    content(s.restart(), "整盘", raw, True)


@case("命令行与图形端共享扩容卷，4 KiB 边界跨块读写")
def cli_shared(s):
    s.cli("EXPAND", "MK note 0", "WRITE note "+"a"*4095, "MK wall 1")
    st = s.cmd("APPEND note 汉")
    orig = "a"*4095+"汉"
    check(content(st, "note", orig.encode(), False)["blocks"] == [0, 2], "汉字跨块扩展异常")
    out = s.cli("TYPE note", "MD 收件箱", "MOVE note 收件箱", "CD 收件箱", "TYPE note")
    check(out.count(orig+"\n") == 2, "跨端读取或移动后文本不符")
    st = s.state()
    check(select(st, "note")["parent"] == select(st, "收件箱")["id"], "CLI 移动未持久化")


@case("文件跨目录移动保留槽位、时间戳与块链")
def move_file(s):
    s.cmd("MD A", 'MD "资料 库"', "CD A")
    f = select(s.put(("a.bin", bytes(range(128)), True)), "a.bin")
    dest = s.cmd('MOVE a.bin "../资料 库"')
    target = select(dest, "资料 库")["id"]
    check(dest["path"] == "/A" and select(dest, "a.bin") == dict(f, parent=target),
          "移动改变了当前目录、文件标识或块链")
    check(select(s.op("undo"), "a.bin") == f, "撤销文件移动失败")
    s.op("redo")
    s.cmd('CD "/资料 库"', "MOVE a.bin /A")
    check(select(s.restart(), "a.bin") == f, "往返移动后元数据变化")


@case("非空子树迁移、父目录回溯、环路与同名保护")
def move_tree(s):
    s.cmd("MD A", "MD B", "CD A", "MD C", "CD C", "MK f 1", "CD /", "CD B", "MD A", "CD /")
    with s.untouched():
        for line in ("MOVE A A", "MOVE A A/C", "MOVE A B", "MOVE A .", "MOVE A 无", "MOVE .. B"):
            s.op("cmd", ok=False, line=line)
    old = s.cmd("CD B", "RD A", "CD /")
    s.cmd("MOVE A /B")
    st = s.restart()
    for name in ("C", "f"):
        check(select(st, name) == select(old, name), "子树身份发生变化")
    st = s.cmd("CD /B/A/C", "CD ../..", "CHECK")
    check(st["path"] == "/B", "移动后的 .. 未更新")

@case("备份和预检只读，恢复替换全卷且可撤销重做")
def restore(s):
    s.cmd("MD lab", "CD lab", "POLICY BEST")
    saved = s.put(("甲", b"x"*65, True), ("乙", b"OK", False))
    with s.untouched():
        image = s.image()
        check(image.startswith("VFS3 "), "含二进制文件的备份应为 VFS3")
        info = s.op("inspect", image=image)
        want = dict(files=2, dirs=1, bytes=67, used=3, best=True, blockSize=64)
        check(all(info[k] == v for k, v in want.items()), "镜像预检统计不符")
    future = s.cmd("EXPAND", "POLICY FIRST", "MK temp 1")
    result = s.op("restore", image=image)
    check(result["entries"] == saved["entries"] and result["path"] == "/" and
          result["best"] and result["blockSize"] == 64, "恢复结果与原卷不符")
    undo = s.op("undo")
    check(undo["entries"] == future["entries"] and undo["path"] == "/lab"
          and undo["blockSize"] == 4096 and not undo["best"], "恢复无法完整撤销")
    s.op("redo")
    check(s.restart()["entries"] == saved["entries"], "恢复结果未保存")


def signed(lines):
    body = "\n".join(lines) + "\n"
    return body + f"ADLER32 {zlib.adler32(body.encode())}\n"


@case("独立生成旧版 VFS2 镜像，预检、恢复并迁移到 VFS3")
def vfs2(s):
    date = '"2026-01-01 10:00:00"'
    lines = ["VFS2 4 FIRST", "128 "+"0 "*31, "-1 "+"-2 "*255,
             f'1 -1 1 -1 0 0 {date} "/"', f'1 2 0 -1 0 0 {date} "."',
             f'1 3 0 -1 0 0 {date} ".."', f'2 -1 -1 0 1 3 {date} "old"']
    image = signed(lines + ["旧".encode().hex()+"00"*61] + ["00"*64]*255)
    with s.untouched():
        info = s.op("inspect", image=image)
        check(info["bytes"] == 3 and info["used"] == 1 and info["files"] == 1, "VFS2 统计错误")
    content(s.op("restore", image=image), "old", "旧".encode(), False)
    s.cli("EXPAND", "APPEND old 版")
    content(s.state(), "old", "旧版".encode(), False)
    check(s.image().startswith("VFS3 "), "扩容未迁移到 VFS3")


@case("拒绝截断、校验损坏、FAT 环及非法块长，保留待重做历史")
def damaged(s):
    s.put(("x", b"\xff"*65, True))
    s.cmd("MD 临时")
    s.op("undo")
    good = s.image()
    rows = good.splitlines()[:-1]
    cycle = rows.copy()
    cycle[2] = "0 " + rows[2].split(" ", 1)[1]
    bad_size = rows.copy()
    bad_size[0] = rows[0].rsplit(" ", 1)[0] + " 512"
    with s.untouched():
        for corrupted in (good[:len(good)//2], good.replace("FIRST", "BEST", 1),
                          signed(cycle), signed(bad_size), "VFS1 3\n"):
            for action in ("inspect", "restore"):
                s.op(action, ok=False, image=corrupted)
    select(s.op("redo"), "临时")


@case("人为阻塞临时文件，验证导入、移动、扩容和整卷恢复失败回滚")
def failed_save(s):
    backup = s.image()
    s.cmd("MD box", "MK old 1")
    (s.path / "vdisk.dat.tmp").mkdir()
    with s.untouched():
        s.op("import", ok=False, **fields(("x", b"x", False)))
        s.op("cmd", ok=False, line="MOVE old box")
        s.op("cmd", ok=False, line="EXPAND")
        s.op("restore", ok=False, image=backup)
    (s.path / "vdisk.dat.tmp").rmdir()
    check([f["name"] for f in s.op("undo")["entries"]] == ["box"], "写入失败污染历史")


@case("过期版本无法提交，沙盒恢复、扩容与导入不影响本地盘")
def stale(s):
    rev = s.cmd("MD box")["rev"]
    fresh = s.cmd("CD box")["rev"]
    with s.untouched():
        s.op("import", ok=False, rev=rev, **fields(("stale", b"a", False)))
    s.op("import", rev=fresh, **fields(("live", b"A", False)))
    before = s.disk.read_bytes()
    snapshot = s.image()
    s.op("empty")
    s.op("restore", image=snapshot)
    s.cmd("EXPAND")
    s.put(("sandbox", b"X", True))
    check(s.disk.read_bytes() == before, "沙盒操作改写了本地盘")
    back = s.op("live")
    check(back["blockSize"] == 64 and [e["name"] for e in back["entries"]] == ["box","live"],
          "本地盘内容被沙盒污染")


@case("满盘扩容、释放预留整块、撤销与重启后逐字节核对")
def trim_full(s):
    payload = ("满卷.bin", bytes(range(256)) * 64, True)
    original = content(s.put(payload), *payload)
    full = content(s.cmd("EXPAND"), *payload)
    check(len(full["blocks"]) == 256 and original == full, "扩容改变原链")
    compact = content(s.cmd("TRIM"), *payload)
    check(compact["blocks"] == full["blocks"][:4], "没有保留链前四块")
    check(content(s.op("undo"), *payload) == full, "撤销未恢复完整预分配")
    s.op("redo")
    check(content(s.restart(), *payload) == compact, "重启后数据改变")
    s.cmd("MK 预留.txt 252", "TRIM")
    check(select(s.state(), "预留.txt")["blocks"] == [], "空文件预分配未回收")
    check(content(s.state(), *payload) == compact, "重复执行影响二进制数据")


@case("本地盘损坏时进入恢复模式，拒绝普通写入并另存原件")
def recovery(s):
    file = ("备份验证.bin", b"\0\xff123\x80\0", True)
    s.put(file)
    good = s.image()
    s.stop()
    bad = b"VFS3 damaged data"
    s.disk.write_bytes(bad)
    old = s.path / "vdisk.damaged-1.dat"
    old.write_bytes(b"earlier")
    s.start()
    check(bool(s.state()["recoveryError"]), "未进入恢复模式")
    with s.untouched():
        s.op("cmd", ok=False, line="MK x 1")
        s.op("restore", ok=False, image=good)
        s.op("repair", ok=False, image=good[:-6])
        s.op("inspect", image=good)
    check(not (s.path / "vdisk.damaged-2.dat").exists(), "预检写盘")
    s.disk.write_bytes(b"changed")
    s.op("repair", ok=False, image=good)
    check(s.disk.read_bytes() == b"changed", "覆盖外部更新")
    s.disk.write_bytes(bad)
    st = s.op("repair", image=good)
    check(not st["recoveryError"] and not st["canUndo"], "恢复状态异常")
    check(old.read_bytes()==b"earlier", "覆盖已有损坏副本")
    check((s.path / "vdisk.damaged-2.dat").read_bytes()==bad, "未保留原件")
    content(s.restart(), *file)


def main():
    parser = argparse.ArgumentParser(description="批量文件、扩容、移动、备份和故障回滚验收")
    parser.add_argument("programs", nargs="?", type=Path, default=ROOT)
    programs = parser.parse_args().programs.resolve()
    for name in ("Studio.exe", "FileSystem.exe", "studio.html"):
        if not (programs / name).is_file():
            parser.error("程序目录缺失 " + name)
    work = Path(__file__).resolve().parent
    failed = 0
    for number, (title, fn) in enumerate(CASES, 1):
        with tempfile.TemporaryDirectory(dir=work, prefix=f"P{number:02d}_") as folder:
            s = Lab(programs, folder)
            try:
                try:
                    s.start()
                    fn(s)
                finally:
                    s.stop()
                print(f"P{number:02d} 通过  {title}", flush=True)
            except Exception as e:
                failed += 1
                print(f"P{number:02d} 失败  {title}  {type(e).__name__} {e}", flush=True)
    print(f"共 {len(CASES)} 项，通过 {len(CASES)-failed} 项，失败 {failed} 项")
    return int(bool(failed))


if __name__ == "__main__":
    if not sys.stdout.isatty() and hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    raise SystemExit(main())
