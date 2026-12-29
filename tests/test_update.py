"""通过 update.py 的命令行测试 FATUPD01，不依赖示例目录或预制二进制包。"""

from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile


HERE = Path(__file__).resolve().parent
UPDATE = HERE.parent / "update.py"


class UpdateTests(unittest.TestCase):
    def cli(self, *args, error=None):
        result = subprocess.run(
            [sys.executable, "-B", "-X", "utf8", UPDATE, *args],
            cwd=self.root, capture_output=True, encoding="utf-8", timeout=20,
        )
        self.assertEqual(result.returncode, 0 if error is None else 1, result.stderr)
        if error is not None:
            self.assertIn(error, result.stderr)

    def setUp(self):
        tmp = TemporaryDirectory(dir=HERE, prefix="update_")
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.patch = self.root / "change.fupd"
        self.output = self.root / "result.zip"
        # 第一个块改名后继续使用，尾块被替换，两个新文件共用同一份内容。
        block = bytes(range(256)) * 256
        self.old = {"原稿.bin": block + b"old", "removed.txt": b"remove"}
        self.new = {"归档/修订.bin": block + b"new", "copy.txt": b"new", "empty": b""}
        for folder, files in (("base", self.old), ("target", self.new)):
            for name, data in files.items():
                path = self.root / folder / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(data)
        self.cli("create", "base", "target", "-o", self.patch)

    def test_rebuild(self):
        self.cli("check", "base", self.patch)
        self.assertFalse(self.output.exists())
        # 接收端只有旧目录和更新包，重建时不能依赖发送端的新目录。
        (self.root / "target").rename(self.root / "offline")
        self.cli("restore", "base", self.patch, "-o", self.output)
        with ZipFile(self.output) as archive:
            self.assertCountEqual(archive.namelist(), self.new.keys())
            for name, expected in self.new.items():
                self.assertEqual(archive.read(name), expected, name)
        base = self.root / "base"
        self.assertEqual({p.name: p.read_bytes() for p in base.iterdir()}, self.old)

    def rejected(self, reason):
        self.cli("check", "base", self.patch, error=reason)
        self.cli("restore", "base", self.patch, "-o", self.output, error=reason)
        self.assertFalse(self.output.exists(), "校验失败时不能留下部分 ZIP")

    def test_wrong_base_same_size(self):
        # 这个文件在新版已删除，仍须核对原目录的全部内容。
        (self.root / "base" / "removed.txt").write_bytes(b"REMOVE")
        self.rejected("旧版不匹配")

    def test_modified_patch(self):
        original = self.patch.read_bytes()
        self.assertEqual(original[:8], b"FATUPD01")
        manifest_size = int.from_bytes(original[8:12], "little")
        # 固定包头 44 B，清单之后只应传输一次 new，且不重复携带旧块。
        self.assertEqual(original[44 + manifest_size:], b"new")
        for offset, reason in ((44, "清单已损坏"), (-1, "新增块损坏")):
            with self.subTest(reason=reason):
                damaged = bytearray(original)
                damaged[offset] ^= 1
                self.patch.write_bytes(damaged)
                self.rejected(reason)


if __name__ == "__main__":
    unittest.main()
