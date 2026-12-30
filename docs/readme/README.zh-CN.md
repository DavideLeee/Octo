<h1 align="center">
  <a href="https://octodesk.cn"><img src="../../site/octo.svg" alt="Octo" width="60" valign="middle" /></a> Octo
</h1>

<p align="center">
  <a href="https://github.com/DavideLeee/Octo/releases/latest"><img src="https://img.shields.io/github/v/release/DavideLeee/Octo?style=flat&label=release&color=6d8c7e" alt="最新版本" /></a>
  <a href="https://github.com/DavideLeee/Octo/releases"><img src="https://img.shields.io/github/downloads/DavideLeee/Octo/total?style=flat&label=downloads&color=6f86a3" alt="下载量" /></a>
  <img src="https://img.shields.io/badge/macOS%20%7C%20Windows%20%7C%20Mobile-a69279?style=flat" alt="支持平台" />
  <a href="https://octodesk.cn"><img src="https://img.shields.io/badge/website-octodesk.cn-8c7e9e?style=flat" alt="官网" /></a>
</p>

<p align="center">
  <sub><a href="../../README.md">English</a> · 简体中文</sub>
</p>

<h2 align="center">一人创造，千倍产出。</h2>

<p align="center">
  给每个项目配一位 AI 负责人。Octo 负责制定计划，把活交给你电脑上已经在用的 Codex、Claude Code、Gemini、DeepSeek、OpenCode、WorkBuddy，<br/>
  审核交回来的成果，不达标就退回返工，一连推进好几天。你想看的时候再看，不用一直盯着。
</p>

<h3 align="center"><a href="https://octodesk.cn/#download"><ins>下载 Octo</ins></a> &nbsp;·&nbsp; <a href="https://octodesk.cn/philosophy"><ins>产品理念 →</ins></a> &nbsp;·&nbsp; <a href="https://octodesk.cn/docs"><ins>使用文档</ins></a></h3>

<p align="center">
  <img src="../assets/readme-hero.jpg" alt="Octo 桌面端：左侧项目列表，右侧为网站改版项目的 Done 页面" width="960" />
</p>

## 瓶颈不在 AI，而在你的注意力

多开几个 AI 窗口不难，难的是让六个项目同时往前走：每个窗口都要你重新回忆来龙去脉、判断成果好坏、再讲一遍怎么改。AI 干得越快，排在你面前等审核的东西就越多。

Octo 把**管理工作**——计划、调度、审核、返工——也交给 AI。每个项目有一位从头负责到尾、保持上下文干净的 **Core**，具体活由临时帮手完成后离开。你只负责定方向、看结果。

## 功能

| | |
| --- | --- |
| **Done · 十秒看懂做完了什么**<br/>每张卡片写清谁做的、什么时候、是否经过 Core 审核；关键成果置顶，次要文件折叠，点开卡片可看完整说明。 | <img src="../assets/feature-done.jpg" width="100%" alt="Done 页面" /> |
| **Plan · 打开即见实时流程图**<br/>点开 Plan 直接在最上方展示执行路线图，每个节点标明负责角色以及实际帮手与大模型（如 `Codex · GPT-6.3-Astra`），文字细则折叠在下方。 | <img src="../assets/feature-plan.jpg" width="100%" alt="Plan 页面" /> |
| **动态路线图，而不是待办清单**<br/>并行分支、审核关口、条件分支和限轮返工一目了然，节点状态来自真实交付与验收。 | <img src="../assets/feature-route.jpg" width="100%" alt="执行路线图" /> |
| **每一次交接都有记录**<br/>项目调度记录按时间展示 Core 派活、Dispatcher 选帮手、帮手交付、Core 验收或退回。 | <img src="../assets/feature-activity.jpg" width="100%" alt="项目调度记录" /> |
| **聊天不打断项目，指令由 Chat 转达**<br/>Chat Agent 是唯一对外对话窗口：普通聊天不影响后台运行；发送 `/start`、`/steer`、`/stop` 时由 Chat 转达给 Core 并立刻回复确认，Core 采纳后再次回执。 | <img src="../assets/feature-chat.jpg" width="100%" alt="聊天页面" /> |
| **用你自己的 Agent，支持同工具多模型**<br/>左边选 Harness，右边选模型，底部选思考强度；Sub Agents 支持同一 Harness 下勾选多个大模型由 Dispatcher 灵活调度。Octo 不读取、不复制你的密钥。 | <img src="../assets/feature-picker.jpg" width="100%" alt="Agent 选择器" /> |

**另外还有：** 汇报篇幅 / 专业程度三档滑块（默认简短大白话）· 清晰的绿/红/灰形状状态图标 · 断网、限额、休眠重启都能接着跑 · 多项目排队并行 · 手机公网远程查看和下指令 · 通过邮箱邀请异地同事共同指挥、安全交接主机 · 本地优先 · 中英文界面与深浅色主题。

## 工作流与四类角色

```mermaid
flowchart LR
    You([你]) -- 聊天与 /指令 --> Chat[Chat Agent<br/>唯一对外窗口]
    Chat -. 解释进展与回执确认 .-> You
    Chat -- 转达 /start · /steer · /stop --> Core[Core Agent<br/>项目唯一负责人]
    Core -- 任务与验收标准 --> Dispatcher[Dispatcher<br/>选帮手与大模型]
    Dispatcher --> H1[帮手 · Codex]
    Dispatcher --> H2[帮手 · Gemini]
    Dispatcher --> H3[帮手 · DeepSeek]
    H1 & H2 & H3 -- 真实交付与依据 --> Core
    Core -- 验收通过 --> Done[(Done)]
    Core -- 退回返工 --> Dispatcher
    Core -- 实时路线图 --> Plan[(Plan)]
```

## 安装

| 平台 | 下载 | 说明 |
| --- | --- | --- |
| **macOS**（Apple Silicon） | [`Octo-x.y.z-macos-arm64.dmg`](https://github.com/DavideLeee/Octo/releases/latest) | 打开后把 Octo 拖进「应用程序」，已内置 Node.js。 |
| **Windows** 10 / 11 | [`Octo-x.y.z-windows-setup.exe`](https://github.com/DavideLeee/Octo/releases/latest) | 安装向导，自动创建开始菜单和桌面快捷方式。 |
| **手机**（iOS / Android） | [auth.octodesk.cn/mobile](https://auth.octodesk.cn/mobile) | 可添加到主屏幕，任何网络都能用。 |

> [!NOTE]
> macOS 版暂未公证。首次打开如被拦截，先点「完成」（不要点「移到废纸篓」），再到「系统设置 → 隐私与安全性」点「仍要打开」，只需一次。

使用前请先安装并登录至少一个支持的 AI 工具，模型用量计入你自己的账号。详见 [接入说明](https://octodesk.cn/docs#harnesses)。

## 从源码运行

需要 Node.js ≥ 22.18：

```bash
git clone https://github.com/DavideLeee/Octo.git && cd Octo
npm test      # 自动测试，不调用真实模型
npm start     # 输出本机带令牌的访问地址
```

## 项目状态

Octo 仍处于 1.0 之前（`v0.9.x`），迭代很快。四角色闭环、并行帮手、审核返工、同步、手机与团队项目均有自动测试覆盖；多天付费模型长跑和多设备团队协作仍在实测中。遇到问题请 [提交 Issue](https://github.com/DavideLeee/Octo/issues)。
