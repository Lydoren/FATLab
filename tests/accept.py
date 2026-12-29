"""在 Windows 上运行 python -B -X utf8 tests/accept.py。仅使用 Python 标准库。"""

from pathlib import Path
import re
import subprocess
import sys


HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
# 除了检查进程退出码，还要检查每个编号只出现一次，防止误删或跳过用例。
SUITES = (
    ("基础命令与持久化", "verify.py", "", 21),
    ("分配、整理与一致性", "extended.py", "E", 21),
    ("真实文件与卷管理", "practical.py", "P", 16),
    ("版本保护与恢复", "history.py", "H", 16),
    ("目录合并与回滚", "merge.py", "M", 20),
    ("项目盘与离线草稿", "workspace.py", "W", 22),
    ("跨目录批量整理", "organize.py", "O", 24),
    ("回收站与故障隔离", "recycle.py", "R", 24),
)
EXTRA = (
    ("工作台接口与恢复演练", "studio_test.py", "", 0),
    ("数据块与目录槽位边界", "test_capacity.py", "", 0),
    ("增量更新与重建", "test_update.py", "", 0),
)


def run(script, prefix, count):
    result = subprocess.run(
        [sys.executable, "-B", "-X", "utf8", HERE / script],
        cwd=ROOT, capture_output=True, encoding="utf-8", errors="replace", timeout=180,
    )
    if result.returncode:
        raise RuntimeError((result.stdout + result.stderr).strip() or f"退出码 {result.returncode}")
    if count:
        actual = re.findall(r"^([A-Z]?[0-9]{2}) 通过 ", result.stdout, re.MULTILINE)
        expected = [f"{prefix}{i:02d}" for i in range(1, count + 1)]
        summary = f"共 {count} 项，通过 {count} 项，失败 0 项"
        if actual != expected or not result.stdout.rstrip().endswith(summary):
            raise RuntimeError("编号或汇总与预期不符\n" + result.stdout.strip())


def main():
    required = ("FileSystem.exe", "Studio.exe", "studio.html", "update.py")
    missing = [name for name in required if not (ROOT / name).is_file()]
    if missing:
        print("根目录缺少 " + "、".join(missing) + "。请检查项目文件并先完成构建。", file=sys.stderr)
        return 1

    checks = SUITES + EXTRA
    passed = 0
    failures = []
    for i, (label, script, prefix, count) in enumerate(checks, 1):
        print(f"[{i}/{len(checks)}] {label} … ", end="", flush=True)
        try:
            run(script, prefix, count)
        except (OSError, RuntimeError, subprocess.SubprocessError) as error:
            failures.append(script)
            print(f"未通过（tests/{script}）\n{error}", flush=True)
        else:
            passed += count
            print(f"通过 {count}/{count}" if count else "通过", flush=True)

    print(f"\n整组通过的编号测试 {passed}/{sum(s[3] for s in SUITES)} 项。")
    if failures:
        print("未通过的脚本：" + "、".join(failures), file=sys.stderr)
        return 1
    print("工作台接口、双重容量边界和增量更新验证通过。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
