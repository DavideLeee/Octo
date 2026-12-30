<h1 align="center">
  <a href="https://octodesk.cn"><img src="site/octo.svg" alt="Octo" width="60" valign="middle" /></a> Octo
</h1>

<p align="center">
  <a href="https://github.com/DavideLeee/Octo/releases/latest"><img src="https://img.shields.io/github/v/release/DavideLeee/Octo?style=flat&label=release&color=6d8c7e" alt="Latest release" /></a>
  <a href="https://github.com/DavideLeee/Octo/releases"><img src="https://img.shields.io/github/downloads/DavideLeee/Octo/total?style=flat&label=downloads&color=6f86a3" alt="Total downloads" /></a>
  <a href="https://github.com/DavideLeee/Octo/stargazers"><img src="https://img.shields.io/github/stars/DavideLeee/Octo?style=flat&label=%E2%98%85&color=b57b68" alt="GitHub stars" /></a>
  <img src="https://img.shields.io/badge/macOS%20%7C%20Windows%20%7C%20Mobile-a69279?style=flat" alt="Platforms: macOS, Windows, Mobile" />
  <a href="https://octodesk.cn"><img src="https://img.shields.io/badge/website-octodesk.cn-8c7e9e?style=flat" alt="Website" /></a>
</p>

<p align="center">
  <sub>English · <a href="docs/readme/README.zh-CN.md">简体中文</a></sub>
</p>

<h2 align="center">One Creator. Thousandfold Output.</h2>

<p align="center">
  Give every project its own AI lead. Octo plans the work, hands it to the agents you already use —<br/>
  Codex, Claude Code, Gemini, DeepSeek, OpenCode, WorkBuddy — reviews what comes back, sends it back when it isn't good enough,<br/>
  and keeps going for days. You check in when you want to, not because you have to.
</p>

<h3 align="center"><a href="https://octodesk.cn/#download"><ins>Download Octo</ins></a> &nbsp;·&nbsp; <a href="https://octodesk.cn/philosophy"><ins>Why we built it →</ins></a> &nbsp;·&nbsp; <a href="https://octodesk.cn/docs"><ins>Docs</ins></a></h3>

<p align="center">
  <img src="docs/assets/readme-hero.jpg" alt="Octo desktop app: a list of projects on the left and the Done view of a website redesign, showing accepted tasks with timestamps, the helper that did each one and a plain-English summary" width="960" />
</p>

## The problem isn't AI. It's your attention.

Opening six agent windows is easy. Keeping six projects moving is not: every window wants you to re-read the context, judge the output, and explain the fix again. The faster agents work, the longer the review queue in front of you gets.

Octo moves the *management* — planning, delegating, reviewing and rework — to AI as well. Each project gets one long-lived **Core** agent that owns it end to end and keeps a clean head, while short-lived helpers do the actual work and leave. You set the direction and read the results.

## Features

<table>
<tr>
<td width="50%" valign="middle">

### Done — what got finished, in ten seconds

Every accepted task shows up as a card with **who did it, when, and whether Core reviewed it**. Key deliverables are pinned at the top; everything else is folded away. Click a card to read the full reasoning and delivery notes.

[Docs →](https://octodesk.cn/docs#workflow)

</td>
<td width="50%">
  <img src="docs/assets/feature-done.jpg" alt="Done view with accepted task cards, timestamps, helpers and pinned deliverables" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Plan — live route front and center

Opening Plan puts Core's live interactive workflow graph right at the top: parallel branches, review gates, conditional paths and **bounded rework loops**, with every node displaying both its role and the actual helper harness & model (e.g. `Codex · GPT-6.3-Astra`). Detailed notes and acceptance criteria stay neatly folded underneath.

[Docs →](https://octodesk.cn/docs#workflow)

</td>
<td width="50%">
  <img src="docs/assets/feature-plan.jpg" alt="Plan view showing the next tasks, conditional branches and bounded loops" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### A live route, not a to-do list

Core draws the project as a dependency graph: parallel branches, review gates, conditional paths and **bounded rework loops** (e.g. "send back if the layout breaks, at most 3 rounds"). Node states come from real deliveries — never from what an agent claims.

</td>
<td width="50%">
  <img src="docs/assets/feature-route.jpg" alt="Workflow graph with parallel research, design and copy tasks feeding a build step with a review loop" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Every hand-off on the record

Project activity shows each decision as it happened — Core asked for a task, Dispatcher picked a helper, the helper delivered, Core approved or sent it back — with call counts and revisions at the top.

</td>
<td width="50%">
  <img src="docs/assets/feature-activity.jpg" alt="Project activity timeline with Core decisions, helper selections and approvals" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Chat that never interrupts — and controls Core naturally

Chat Agent is your sole conversation window — no slash commands to memorize. Ask questions or brainstorm freely without interrupting Core; when you explicitly tell Octo to start, pause, resume, or change direction, Chat Agent executes it against Core first and replies with a clear receipt badge (and follows up once Core adopts your changes). Every reply shows which agent and model actually answered.

</td>
<td width="50%">
  <img src="docs/assets/feature-chat.jpg" alt="Chat view with a question, a timestamped answer and the agent and model that produced it" width="100%" />
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Bring your own agents

Octo runs on top of the harnesses already installed and signed in on your machine. Pick a harness on the left, a model on the right, and a reasoning effort that matches what that model actually supports — and pick **multiple models per harness** for Sub Agents so Dispatcher can route across them. Octo never copies your API keys.

[Supported harnesses →](https://octodesk.cn/docs#harnesses)

</td>
<td width="50%">
  <img src="docs/assets/feature-picker.jpg" alt="Agent picker with official harness icons on the left and the model list on the right" width="100%" />
</td>
</tr>
</table>

**Also in the box:**

- **Reports in your voice.** Two three-stop sliders — length and technical depth — set how Chat, Done and Plan talk to you. The default is short and plain.
- **Runs for days.** Network back-off and retries, quota cooldowns that make Dispatcher switch helpers, watchdog timeouts, checkpoints that survive sleep and restarts, and per-project call budgets.
- **Many projects at once.** A queue with a concurrency limit; pinned projects go first. Each project lives in its own folder.
- **Your phone as a remote.** Sign in at [auth.octodesk.cn/mobile](https://auth.octodesk.cn/mobile) over any network to read Done / Chat / Plan and send `start`, `stop`, `restart` or `steer`. Your computer stays the host.
- **Team projects across networks.** Invite colleagues by their Octo email. Members see the same chat, Done and Plan and can direct the same Core agent. Hand a project to another host safely; removed members lose access immediately.
- **Local-first.** Projects, files and agent sessions stay on your computer. Only projects you choose to sync send their chat, goal, plan and summaries to your account.
- **English and Chinese UI**, dark and light themes, 17 font sizes.

## How it works

```mermaid
flowchart LR
    You([You]) -- natural language --> Chat[Chat Agent<br/>sole human interface]
    Chat -. answers & receipt badges .-> You
    Chat -- explicit start · steer · pause --> Core[Core Agent<br/>owns the project]
    Core -- task + criteria --> Dispatcher[Dispatcher<br/>picks helper & model]
    Dispatcher --> H1[Helper · Codex]
    Dispatcher --> H2[Helper · Gemini]
    Dispatcher --> H3[Helper · DeepSeek]
    H1 & H2 & H3 -- deliverables + evidence --> Core
    Core -- accept --> Done[(Done)]
    Core -- send back --> Dispatcher
    Core -- live route --> Plan[(Plan)]
```

| Role | What it does | Lifetime |
| --- | --- | --- |
| **Chat** | Your sole interface: answers questions without interrupting Core, and naturally detects explicit instructions (start, steer, pause, resume, end) to control Core with a visible receipt badge. | On demand |
| **Core** | Turns your goal into criteria and a route, reviews every delivery, decides to accept, rework or move on. | The whole project |
| **Dispatcher** | Chooses the right helper and model for each task, and changes strategy after a failure instead of retrying blindly. | Per task |
| **Sub agents** | Do the work in their own folder, return files plus evidence, then exit. | One task |

## Install

| Platform | Download | Notes |
| --- | --- | --- |
| **macOS** (Apple Silicon) | [`Octo-x.y.z-macos-arm64.dmg`](https://github.com/DavideLeee/Octo/releases/latest) | Open the disk image and drag Octo into Applications. Node.js is bundled. |
| **Windows** 10 / 11 | [`Octo-x.y.z-windows-setup.exe`](https://github.com/DavideLeee/Octo/releases/latest) | Guided installer with Start menu and desktop shortcuts. Node.js is bundled. |
| **Mobile** (iOS / Android) | [auth.octodesk.cn/mobile](https://auth.octodesk.cn/mobile) | Installable web app — Safari → *Add to Home Screen*, or Chrome → *Install*. |

> [!NOTE]
> macOS builds are not notarized yet. On first launch choose **Done** (not *Move to Trash*), then open **System Settings → Privacy & Security → Open Anyway**. You only need to do this once.

**Before your first project**, install and sign in to at least one supported harness. Octo uses your own accounts and quotas:

| Harness | How Octo finds it |
| --- | --- |
| [Codex](https://openai.com/codex) | `codex` CLI and `~/.codex/models_cache.json` |
| [Claude Code](https://www.anthropic.com/claude-code) | `claude` CLI with its own login and default model |
| [Gemini](https://gemini.google.com) / Antigravity | Signed-in native models via the bundled `agy` helper |
| DeepSeek Harness | `dsh headless` and its configured providers |
| [OpenCode](https://opencode.ai) | `opencode run` and a static read of its model snapshot |
| [WorkBuddy](https://www.codebuddy.cn/work) | WorkBuddy's bundled CLI and `~/.workbuddy/models.json` |

Open **Local Agents** in the left rail and press **Run test** to confirm each one works.

## Build from source

Requires Node.js ≥ 22.18. No npm dependencies are needed to run the core app.

```bash
git clone https://github.com/DavideLeee/Octo.git
cd Octo
npm test          # 100+ unit and integration tests, no live model calls
npm start         # prints a local, token-protected URL for the workspace
npm run mac       # build Octo.app (macOS, requires Xcode command line tools)
npm run package   # macOS .dmg / .zip and the Windows bundle
```

The account and relay service used for sync, mobile and team projects lives in [`auth/`](auth) and can be self-hosted (`npm run auth:dev` for local development).

## Privacy & security

- Agent credentials and API keys are never read, copied or synced. Octo only reads model identifiers from local harness config.
- Helpers run in isolated working folders; Core only marks work as done after reviewing real files.
- Synced data travels over TLS to the account service; it is **not end-to-end encrypted**. Don't paste secrets into shared chats.
- Sign-in uses Google OAuth (PKCE + nonce) or email one-time codes. Mobile sessions use HttpOnly cookies with same-origin checks.

Read the full [privacy policy](https://octodesk.cn/privacy).

## Status

Octo is pre-1.0 (`v0.9.x`) and moving fast. The four-role loop, parallel helpers, review and rework, sync, mobile and team projects are covered by automated tests and used daily by the author. Multi-day runs on paid models and cross-device team sessions are still being validated in the field — please [open an issue](https://github.com/DavideLeee/Octo/issues) when something breaks.

See [`DEVELOPMENT.md`](DEVELOPMENT.md) for the checklist of what is verified and what isn't.

## Links

- Website & docs — [octodesk.cn](https://octodesk.cn)
- Why we built Octo — [octodesk.cn/philosophy](https://octodesk.cn/philosophy)
- Releases — [GitHub Releases](https://github.com/DavideLeee/Octo/releases)
- Bugs & ideas — [GitHub Issues](https://github.com/DavideLeee/Octo/issues)
