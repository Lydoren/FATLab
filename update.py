"""离线增量更新工具。FATUPD01 与工作台及“compare.html”互通。

create 从两个目录生成更新包。check 验证旧目录和更新包是否匹配。
restore 按目标清单生成新 ZIP。空目录、权限和时间戳不在传输范围。
输出必须在输入目录之外，且不得已存在。只处理可信来源的包。
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import struct
import sys
import tempfile
from unicodedata import normalize
from zipfile import BadZipFile, ZipFile, ZipInfo

BLOCK = 65536
MAX_BYTES, MAX_TEXT, MAX_FILES = 512 << 20, 8 << 20, 5000
HEADER = struct.Struct("<8sI32s")
MAGIC = b"FATUPD01"
INVALID = re.compile(r'[\\:*?"<>|\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069\ufeff\ud800-\udfff]')
DEVICE = re.compile(r'(con|prn|aux|nul|clock\$|conin\$|conout\$|(?:com|lpt)[0-9¹²³]) *(?:\.|$)', re.I | re.ASCII)
HEX = re.compile('[0-9a-f]{64}')


def require(ok, message):
    if not ok:
        raise ValueError(message)


def reserve(tree, name):
    """按目录逐层检查，防止解压后不同名称占用同一路径。"""
    require(isinstance(name, str) and not INVALID.search(name), "文件路径含特殊字符")
    parts = name.split('/')
    require(len(parts) <= 128 and len(name.encode()) <= 4096, "文件路径过长或目录过深")
    for i, part in enumerate(parts):
        require(part and not part.endswith((".", " ")) and not DEVICE.match(part)
                and len(part.encode()) <= 255, f"不适用于 Windows 的路径 {name}")
        key = normalize("NFC", normalize("NFC", part).upper())
        end = i == len(parts) - 1
        if key in tree:
            label, child = tree[key]
            require(not end and child is not None and label == part,
                    f"重复路径、拼写差异或文件与目录同名 {name}")
        else:
            child = None if end else {}
            tree[key] = part, child
        tree = child


def regular(p, directory=False):
    s = p.lstat()
    require(not (getattr(s, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT)
            and (stat.S_ISDIR(s.st_mode) if directory else stat.S_ISREG(s.st_mode)),
            f"请使用普通{'目录' if directory else '文件'}，不接收符号链接或重解析点 {p}")
    return s


def listing(root):
    """只列举普通文件。文件名比较忽略根目录自身的名称。"""
    regular(root, True)
    tree, entries, total = {}, {}, 0

    def visit(directory, level):
        nonlocal total
        require(level <= 128, "目录层级超过 128")
        with os.scandir(directory) as items:
            for item in items:
                p = Path(item.path)
                if item.is_dir(follow_symlinks=False):
                    regular(p, True)
                    visit(p, level + 1)
                else:
                    s = regular(p)
                    name = p.relative_to(root).as_posix()
                    reserve(tree, name)
                    total += s.st_size
                    require(total <= MAX_BYTES and len(entries) < MAX_FILES,
                            f"每版上限为 512 MiB、5,000 个文件 {root}")
                    entries[name] = s.st_size, s.st_mtime_ns, s.st_dev, s.st_ino

    visit(root, 1)
    require(entries, f"目录中没有文件 {root}")
    return entries


def exact(stream, count):
    data = stream.read(count)
    require(len(data) == count, f"文件被截断或已变化 {stream.name}")
    return data


def scan(root):
    # 块索引只记录文件、偏移和长度，不把整个目录装入内存。
    snapshot = listing(root)
    rows, sources = [], {}
    for name in sorted(snapshot, key=lambda s: s.encode("utf-8")):
        path = root / name
        size = snapshot[name][0]
        hashes = []
        with path.open("rb") as f:
            for start in range(0, size, BLOCK):
                data = exact(f, min(BLOCK, size-start))
                key = hashlib.sha256(data).hexdigest()
                hashes.append(key)
                sources.setdefault(key, (path, start, len(data)))
            require(not f.read(1), f"读取期间文件长度已变化 {name}")
        rows.append([name, size, hashes])
    return rows, sources, snapshot


def validate(m):
    """同时核对两棵树与新增块表。块摘要一致时，块长度也应一致。"""
    require(type(m) is dict and set(m) == {"base", "target", "add"}, "更新清单字段错误")
    known, needed = {}, {}
    for side in ("base", "target"):
        rows = m[side]
        require(type(rows) is list and 1 <= len(rows) <= MAX_FILES, "清单文件数量越界")
        tree, total = {}, 0
        for row in rows:
            require(type(row) is list and len(row) == 3, "清单文件项格式错误")
            name, size, hashes = row
            reserve(tree, name)
            require(type(size) is int and 0 <= size <= MAX_BYTES - total, "文件长度越界")
            total += size
            require(type(hashes) is list and len(hashes) == (size + BLOCK - 1) // BLOCK,
                    f"块数与文件长度不符 {name}")
            for pos, key in enumerate(hashes):
                require(type(key) is str and HEX.fullmatch(key), "块摘要格式错误")
                length = min(size-pos*BLOCK, BLOCK)
                if side == "target" and key not in known:
                    needed[key] = length
                require(known.setdefault(key, length) == length, "相同摘要对应不同长度")
    require(type(m["add"]) is list and len(m["add"]) == len(needed), "新增块数量不正确")
    for item in m["add"]:
        require(type(item) is list and len(item) == 2, "新增块表格式错误")
        key, size = item
        require(type(key) is str and type(size) is int and needed.pop(key, None) == size,
                "新增块重复、缺失或长度不符")


def read_block(source, digest):
    # 扫描后文件仍可能被更换。写出时核对实际读到的这一块。
    path, pos, size = source
    regular(path)
    with path.open("rb") as f:
        f.seek(pos)
        data = exact(f, size)
    require(hashlib.sha256(data).hexdigest() == digest, f"数据块在写出前已变化 {path}")
    return data


def encode(m):
    return json.dumps(m, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def unpack(data):
    def fields(pairs):
        result = dict(pairs)
        require(len(result) == len(pairs), "清单含重复字段")
        return result

    try:
        text = data.decode("utf-8")
        # 先限制容器数量。两表文件行和块号行至多 20,000 条，
        # 新增块行小于 5,000 + 512 MiB / 64 KiB，另有三个顶层数组。
        if text.count("[") + text.count("{") > 34000:
            count = 0
            quoted = escaped = False
            for c in text:
                if escaped:
                    escaped = False
                elif quoted and c == chr(92):
                    escaped = True
                elif c == '"':
                    quoted = not quoted
                elif not quoted and c in "[{":
                    count += 1
                    require(count <= 34000, "清单数据项过多")
        m = json.loads(text, object_pairs_hook=fields)
    except (json.JSONDecodeError, UnicodeError, RecursionError) as exc:
        raise ValueError("无法解析更新清单，请使用无 BOM 的 UTF-8 JSON") from exc
    validate(m)
    return m


def read_patch(path):
    length = regular(path).st_size
    require(HEADER.size < length <= HEADER.size + MAX_TEXT + MAX_BYTES, "更新包长度越界")
    sources = {}
    with path.open("rb") as f:
        magic, size, checksum = HEADER.unpack(exact(f, HEADER.size))
        require(magic == MAGIC, "请选择 FATUPD01 格式的 .fupd 更新包")
        require(0 < size <= MAX_TEXT, "清单为空或大于 8 MiB")
        raw = exact(f, size)
        require(hashlib.sha256(raw).digest() == checksum, "清单已损坏")
        m = unpack(raw)
        require(length == HEADER.size+size+sum(n for _, n in m["add"]), "更新包缺块或尾部多出数据")
        for key, n in m["add"]:
            sources[key] = path, f.tell(), n
            require(hashlib.sha256(exact(f, n)).hexdigest() == key, "新增块损坏，请重传更新包")
        require(not f.read(1), "更新包尾部存在多余数据")
    return m, sources


def destination(path, suffix, roots):
    reserve({}, path.name)
    require(path.suffix.lower() == suffix, f"请使用 {suffix} 后缀")
    require(not os.path.lexists(path), f"输出已存在，请另取文件名 {path}")
    parent = path.parent.resolve(strict=True)
    require(parent.is_dir(), "输出目录不存在")
    require(all(not parent.is_relative_to(root.resolve()) for root in roots),
            "输出不能位于原目录或新目录内")
    return parent / path.name


def publish(temp, output):
    # 在目标的同一文件系统上完成发布。即使检查后目标才被占用，也不能替换已有文件。
    if os.name == "nt":
        os.rename(temp, output)  # Windows 目标已存在时失败。
    else:
        os.link(temp, output)    # POSIX 仅创建新名称，不替换已有目录项。


def create(base, target, output):
    output = destination(output, ".fupd", [base, target])
    old, a, initial = scan(base)
    new, b, latest = scan(target)
    m = {"base": old, "target": new,
         "add": [[key, loc[2]] for key, loc in b.items() if key not in a]}
    validate(m)
    raw = encode(m)
    require(len(raw) <= MAX_TEXT, "两版清单超过 8 MiB，请缩短路径或减少文件")
    with tempfile.TemporaryDirectory(prefix=".fatupd-", dir=output.parent) as tmp:
        temp = Path(tmp) / "delta"
        with temp.open("xb") as f:
            f.write(HEADER.pack(MAGIC, len(raw), hashlib.sha256(raw).digest()))
            f.write(raw)
            for key, _ in m["add"]:
                f.write(read_block(b[key], key))
        require(listing(base) == initial and listing(target) == latest, "目录已变化，请重试")
        read_patch(temp)
        publish(temp, output)
    return m


def match(expected, actual):
    x = {row[0]: row[1:] for row in expected}
    y = {row[0]: row[1:] for row in actual}
    for kind, paths in [("缺少", x.keys()-y.keys()), ("多出", y.keys()-x.keys()),
                        ("内容变化", {p for p in x.keys() & y.keys() if x[p] != y[p]})]:
        if paths:
            raise ValueError(f"旧版不匹配，{kind} {len(paths)} 项，包括 {min(paths)}。请选择原始旧版。")


def restore(base, patch, output=None):
    if output is not None:
        output = destination(output, ".zip", [base])
    m, added = read_patch(patch)
    old, available, initial = scan(base)
    match(m["base"], old)
    available.update(added)
    if output is None:
        require(listing(base) == initial, "旧目录在核对期间发生变化")
        return m
    with tempfile.TemporaryDirectory(prefix=".fatupd-", dir=output.parent) as tmp:
        temp = Path(tmp) / "target.zip"
        with ZipFile(temp, "x") as z:
            for path, size, hashes in m["target"]:
                with z.open(ZipInfo(path), "w") as file:
                    written = sum(file.write(read_block(available[key], key)) for key in hashes)
                    require(written == size, f"重建文件长度不符 {path}")
        with ZipFile(temp) as z:
            require(z.testzip() is None, "重建 ZIP 校验失败")
        require(listing(base) == initial, "旧目录在重建期间发生变化")
        publish(temp, output)
    return m


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="command", required=True)
    for cmd, help_text in [("create", "生成增量更新包"), ("check", "只核对旧目录和更新包"),
                           ("restore", "核对后生成新版 ZIP")]:
        p = commands.add_parser(cmd, help=help_text)
        p.add_argument("base", metavar="旧目录", type=Path)
        p.add_argument("other", metavar="新目录" if cmd == "create" else "更新包.fupd", type=Path)
        if cmd != "check":
            p.add_argument("-o", "--output", required=True, type=Path,
                           metavar="更新包.fupd" if cmd == "create" else "新版.zip")
    args = cli.parse_args()
    if args.command == "create":
        m = create(args.base, args.other, args.output)
    else:
        m = restore(args.base, args.other, getattr(args, "output", None))
    print(f"核对通过　旧版 {len(m['base']):,} 个文件，新版 {len(m['target']):,} 个文件")
    print(f"新增 {len(m['add']):,} 个不同数据块，共 {sum(n for _, n in m['add']):,} B")
    if args.command != "check":
        print(f"已生成 {args.output}　{args.output.stat().st_size:,} B")
    print("校验只核对数据完整性，不能证明发送者身份。请保留原目录并另行解压。")


if __name__ == "__main__":
    if not sys.stdout.isatty():
        sys.stdout.reconfigure(encoding="utf-8")
    try:
        main()
    except (OSError, ValueError, RuntimeError, BadZipFile) as exc:
        print(f"未完成　{exc}", file=sys.stderr)
        raise SystemExit(1)
