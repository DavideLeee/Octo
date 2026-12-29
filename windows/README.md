# Octo for Windows (10 / 11)

推荐使用官网的 windows-setup.exe，已内置 Node.js。下列要求仅适用于便携 ZIP 版。

安装 WorkBuddy 后，打开「测试本地 Agent」，点刷新。若仍未识别，点 WorkBuddy，选择包含 WorkBuddy.exe 的安装目录，再点运行连接测试。

## 运行要求
- Windows 10 / 11 (x64 / arm64)
- **Node.js 22.18 及以上版本**（`https://nodejs.org`）
- Microsoft Edge（系统内置）或 Google Chrome
- 已在本机安装并登录至少一个本地 Agent（例如 `codex`、`opencode`、`claude`）

## 启动方式
1. 解压 `Octo-<version>-windows.zip` 到任意文件夹。
2. 双击 **`Octo.vbs`**（无控制台黑框，直接以独立桌面窗口启动）或 **`Octo.cmd`**。
3. 项目数据保存在 `%LOCALAPPDATA%\Octo\Projects`，与 Mac 版数据结构兼容。

## 说明与限制
- Windows 版复用同一套 Core / Dispatcher / Sub / Chat 四角色引擎、Done / Chat / Plan 视图、跨网络协同与手机远程控制。
- PDF 文本层自动提取助手（`ReadPDF`）目前仅内置于 macOS 原生包；在 Windows 上建议直接附加 Markdown / TXT / CSV 材料，或让具备对应工具的本地 Agent 直接读取工作目录中的文件。
