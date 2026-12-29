# FATLab

FATLab 是一个用 C++17 实现的文件系统模拟器。用命令行创建、删除文件，或在图形工作台选中一个文件，就能沿着文件分配表（FAT）追踪它占用的每个数据块。工作台还提供版本恢复、目录合并和离线交付工具。

默认实验盘有 256 个数据块，每块 64 字节。目录项与数据块分别计数，因此即使盘上还有空闲字节，创建文件也可能因目录项不足而失败。FATLab 使用自己的模拟盘格式，不能挂载或修复真实 FAT 分区。

## 快速开始

完整构建需要 Windows x64、Visual Studio 2022 或 Build Tools 中的“使用 C++ 的桌面开发”工作负载以及 Windows SDK。界面使用本机浏览器，推荐 Edge 或 Chrome。在 PowerShell 中运行以下命令。

```powershell
git clone https://github.com/Lydoren/FATLab.git
cd FATLab
.\build.cmd
.\Studio.exe --example
```

初次体验建议使用示例沙盒。选中根目录的 `存储布局.md`，观察第 12 个逻辑块（从 0 开始）如何跳到物理块 30。再试分配 10 个块，比较 `FIRST` 与 `BEST` 的选择。沙盒退出后清空。

| 入口 | 用途 |
| --- | --- |
| `Studio.exe` | 打开本地模拟盘，可以新建项目盘、恢复草稿、比较历史版本 |
| `Studio.exe --practice` | 在独立沙盒中演练误删和覆盖后的恢复 |
| `FileSystem.exe --demo` | 自动演示分配、删除、碎片整理与一致性检查 |
| `FileSystem.exe --volatile` | 在空白内存盘上交互操作，输入 `HELP` 查看命令 |
| `FileSystem.exe` | 在命令行读写当前工作目录下的默认模拟盘 |

工作台只监听本机回环地址。请保留启动窗口，使用页面上的退出按钮关闭服务。浏览器未自动打开时，复制终端显示的完整地址。直接打开 `studio.html` 无法连接后端。

### 复现一条不连续的 FAT 链

启动 `FileSystem.exe --volatile`，逐行输入以下命令。

```text
MK a.bin 2
MK b.bin 3
DEL a.bin
MK c.bin 4
FAT
STAT
DEFRAG
FAT
CHECK
EXIT
```

删除 `a.bin` 后，块 0 和 1 可重新分配。默认策略先使用这两个块，再跳过 `b.bin` 占用的块 2 至 4，因此 `c.bin` 的链为 `0 → 1 → 5 → 6 → EOF`。对照整理前后的两次 `FAT` 输出，最后用 `CHECK` 检查目录、块链和位示图是否一致。

## 离线比对与交付

只使用离线工具时，可以在 Windows 上执行 `.\build.cmd --web`，无需安装编译器。构建后直接打开仓库根目录下的页面。两个页面都可单独复制到其他电脑。

- **compare.html** 按相对路径和实际内容比较两个目录。点击“载入示例”可查看长度相同、正文不同的 CSV 文件。可以导出补交包、完整合并 ZIP 或分块更新包。
- **verify.html** 核对工作台“整理打包”生成的交付 ZIP，检查清单、缺失项、额外条目和内容校验值。普通 ZIP 和分块更新包另有用途。

### 只传输变化的数据块

`update.py` 和目录比对页面使用同一种 `.fupd` 格式。下面的例子假设发送方有 `old` 和 `new` 两个目录，接收方保留着与发送方一致的 `old`。命令行工具和测试使用 Python 3.10 及以上版本，仅依赖标准库。

```powershell
# 发送方生成更新包
python update.py create old new -o change.fupd

# 接收方先核对旧目录，再生成新版 ZIP
python update.py check old change.fupd
python update.py restore old change.fupd -o restored.zip
```

更新包按 64 KiB 分块，重复内容只需保存一份。重建过程保留旧目录，输出路径必须在输入目录之外且尚不存在。空目录、权限和时间戳不会传输。校验值用于发现内容差异，不能证明文件来源。

## 开发与测试

`src/` 包含共享的模拟盘、命令解释器和本地工作台服务。`web/` 包含页面模板及共用脚本，修改后重新运行 `.\build.cmd --web`。完整构建后运行以下命令，执行 164 项编号测试及工作台接口、容量边界、增量重建测试。

```powershell
python -B -X utf8 tests/accept.py
```

默认盘保存在当前工作目录的 `vdisk.dat` 中。同一份存档请只用一个程序写入。历史、草稿、回收站和项目盘可能含有原文件内容，分享前请检查导出范围。`vdisk.*`、`项目磁盘/`、本地导出文件及构建产物已加入忽略规则。
