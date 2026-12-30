# Octo — 开发清单

依据 ../why_octo.md。One Creator. Thousandfold Output.

当前版本 0.9.33。已持续完善新版蓝图。勾选项严格区分代码/自动测试通过与真实外部环境实测范围。

## 发布验收（每次改动）

- 复核实际交互与自动化回归测试，构建并校验 Mac、Windows 安装包。
- 经源码及凭据审计后同步 GitHub main，发布带版本号与校验文件的 Release；等待 Windows 安装包构建验证成功。
- 同步官网、下载链接与相关手机版服务，核对公网版本、下载和服务状态。
- 更新本地 App 时保护已有项目和正在运行的工作；只在所有可执行步骤完成后汇报，明确记录未通过的测试或外部限制。
- 禁止将本地密钥、用户数据和私人项目文件提交到公开仓库。

## 第一阶段 · 项目与桌面
- [x] 三栏桌面界面，项目搜索、创建、置顶、免打扰字段
- [x] 新项目先讨论后启动，选择本地文件夹
- [x] Done / Chat / Plan 独立页面、圆点切换、成果在访达定位、计划视图
- [x] 项目详情右侧栏配置 Core / Dispatcher / Chat / Sub Agents
- [x] 普通对话与执行隔离，/start /stop /restart /steer /end
- [x] 本地附件保存（桌面单文件 6 MB）；关闭不可用的语音入口，仍可直接使用系统听写
- [x] 保留原生周报、材料读取、已有项目、局域网群聊、Magpie 和本地 Agent 接入代码
- [ ] 独立验证已有项目迁移及所有旧版桌面操作；免打扰与系统通知完整联动
- [ ] 原生启停录音与语音识别、任意大小文件附件

- [x] 项目详情统一管理角色与模型，Chat 显示实际调用与可确认的模型信息
- [x] 斜杠指令菜单、Enter 发送、Shift+Enter 换行，/restart 交接新增讨论并重新评估计划
- [x] Done 与 Plan 由 Core 决策时同时更新，自然语言概括与文件证据分开展示
- [ ] 历史调用记录无法追溯；部分 Harness 或路由只提供配置模型，仍需实测上游模型报告

- [x] 精简侧栏，统一图标，隐藏独立技能库、重复手机邀请、全局旧版 API 入口；旧版连接仍仅在原生模式可访问
- [x] 项目详情即时保存，点击外部或 Esc 保存后关闭，无确认或取消按钮
- [x] /steer 当前步骤结束后调整方向，不中断运行、不退出排队；兼容旧 /update 指令

- [x] 深色桌面主题，搜索和项目列表、聊天区及详情视觉统一
- [x] 项目头像（颜色、图标、上传本地照片并缩小为 JPEG），名称直接编辑，置顶/免打扰滑块
- [x] 紧凑的角色设置行，左侧 Harness、右侧已发现模型的双列选择器，选中后保存
- [ ] v0.8.3 真实窗口截图及真实照片上传回归（Chromium 测试进程未能启动；已通过后端与模拟界面测试）

- [x] 修复双列选择器左侧 Harness 点击误关闭；跨 Harness 选择、保存、重开回归
- [x] 中性黑灰主题、像素章鱼动画、单色 macOS 应用图标、图钉与居中次数调节器
- [x] 本地 Agent 测试和项目成员改为三栏工作台独立页面，切换保留已选项目和未发送文字
- [ ] 0.8.4 原生窗口视觉、真实连接测试及同事跨设备群聊现场回归

- [x] 模型选择器固定滚动区域，触控板滚动仅移动当前列，选择末尾模型回归
- [x] Gemini 自定义 Magpie 模型及思考档位、DSH headless 路由、OpenCode Magpie 插件本地模型快照读取；选择后传递实际参数
- [x] 全局紧凑尺寸与逐像素波动、触手起伏的动画
- [ ] 新增三个 Harness 的真实模型请求验证（当前测试仅检查本地配置与模拟启动参数，不消耗额度）

## 第二阶段 · 自主执行
- [x] Core 制定可检查目标，独立决策，按精简项目记录继续
- [x] Dispatcher 根据允许的 Agent/Model 列表、失败原因和历史选择一位帮手
- [x] 帮手独立交付目录，Core 验收、退回、重新调度
- [x] 保存每轮进度、已验收文件、调用次数、异常、返工上限
- [x] 暂停受管进程并等待退出，重启后保留检查点
- [x] 多项目队列，默认最多 3 个项目执行（Super Agent）；排队项目可暂停
- [ ] 单项目内多个帮手并行、依赖关系图与合并；并发能力与配置增强
- [ ] 将各原生 Skill 作为可调度资源；自定义 Harness 注册与共享
- [ ] 独立沙箱/权限强制、真实费用账本、长期语义记忆与完整证据核验
- [ ] Dispatcher 质量改进指标与跨项目经验统计

## 第三阶段 · 可靠性与规模化
- [x] 49 项自动测试通过（含原版 36 项），模拟四角色闭环、错误拒绝、暂停防迟到、并发排队
- [x] 使用实际桌面打包 HTML 与真实本地后端，模拟模型完成创建、详情、聊天、启动、Done 成果和 Plan（不扣模型额度）
- [x] 发现 Codex、WorkBuddy、OpenCode 本地模型 ID；其他 Agent 跟随自身设置
- [x] 隔离预览版 macOS 窗口实际启动验证
- [ ] 新四角色闭环用真实模型测试并验证各 Harness 指定模型、额度和权限的行为
- [ ] DSH、Gemini、Claude 等更完整的模型发现与调用兼容性
- [ ] 远程连接手机、跨网络可靠身份验证及多人指挥；现有局域网链接仅在可信网络使用
- [ ] 至少 48 小时实跑、断网、休眠和重启恢复验证
- [ ] 1 / 6 / 100 项目的真实资源调度与费用核算
- [ ] 测量人工介入时间、质量和成本，跑同一测试集对照

未通过实测的能力不标为已验证。先保证单个项目闭环，再扩大实际规模。

## 0.8.11 账户系统
- [x] 独立账户服务、邮箱验证码、浏览器配对、桌面端会话恢复与注销
- [x] Google OAuth 回调及签名验证、邮件发送配置和云端持久化配置模板
- [x] 账户服务与桌面页面通过本地请求处理器联调
- [ ] 真实本机 TCP 监听、真实邮件投递、Google 线上授权（需要网络权限、云端配置）
- [ ] macOS 钥匙串会话存储（当前本机私有 0600 文件）

## 0.9.0 跨网络协作
- [x] 同一账户服务下邮箱邀请、接受/拒绝、成员撤销、共享聊天历史
- [x] 持久远程指令队列、身份归属、重复指令防护、单主机冻结交接
- [x] 新主机导入项目目标、聊天、计划；本地文件与 Agent 会话不自动迁移
- [x] 跨账户、跨主机本地集成测试（真实服务路由、模拟模型）
- [ ] 实际云域名、邮件与 Google OAuth 凭据、异地设备上线验收

## 0.9.1 手机远程工作台与排版
- [x] 手机独立验证登录、账户关联、项目列表、Done / Chat / Plan、历史、控制指令和回执
- [x] 手机不作为主机候选；限制远程请求为项目内操作；同源校验、HttpOnly 会话、退出撤销
- [x] 手机入口、链接复制、浏览器打开；可添加到手机主屏幕
- [x] 桌面/移动字号 75%–155% 共 17 档，桌面预览与重置、自然文档式排版
- [x] 成员聊天在明确启动/继续时纳入 Core Agent 交接
- [ ] 公网账户服务真实部署、真机 Safari/Android 验收；不提供全系统远程桌面


## 0.9.2 · Core 计划、交付与体验
- [x] Core 输出结构化计划与验收总结；有效性校验、分支与限轮循环，缺少结构化输出时明确显示旧记录。
- [x] Dispatcher 从允许的帮手库并行安排独立任务，工作目录隔离；Core 验收交付后才登记完成。
- [x] Done 重点成果、验收证据、剩余工作、可折叠其他文件；历史记录与文件存在性分开。
- [x] Plan SVG 流程图、角色说明、真实调度/验收状态、横向滚动与节点明细；远程和手机共用安全快照。
- [x] 本地运行设置持久化、默认 Harness/模型、并行上限/调用预算/期限、工作区、协作入口以及发送键。
- [x] 12 种莫兰迪配色、28 个图标；深浅色与字体层次。
- [x] 模拟 Harness 并行/验收/文件/持久化回归测试和桌面与移动交互联调。
- [ ] 实际长周期真实 Harness 项目（需用户模型额度与真实研究目标）；云端配置与异地生产联调。
- [ ] 当前执行环境禁止 Chrome 进程启动，实际浏览器视觉截图回归需在正常 Mac 环境复验。

## 0.9.3 · Cloud readiness

- Verified public DNS, trusted HTTPS and actual Google mobile browser sign-in.
- Desktop pairing request reaches the deployed service; browser authorization still needs completion.
- Public account service is the default, with user-selected self-hosted and offline options preserved.
- Official public update check with honest offline fallback.
- Release snapshot audit, existing-repository history preservation, no forced push or release replacement.

## 0.9.4 · Official site, multi-day resilience, collaboration & mobile polish

- [x] 长周期稳健性：Agent 超时看门狗、断网/超时指数退避重试、JSON 格式自愈、限流冷却切换帮手、并行批次增量重跑、Dispatcher 跨项目经验账本、全局防休眠、重启检查点恢复、旧项目迁移、日志精简与置顶优先队列（已通过自动隔离测试）
- [x] Done 审核徽章与通俗总结、Plan 交互式动态 SVG 流程图（多循环无重叠通道、决策/里程碑节点、返工轨迹与 AlphaLab 多轮量化研究验证）、Chat 预算条与单项目预算/期限调整
- [x] 账号体系：Google 与邮箱验证码同邮箱统一账号、零依赖 SMTP + Resend 双通道、HEAD 健康检查、双语登录页与 `scripts/configure-email.py`
- [x] 跨网络协同与手机工作台：成员主动退出（`leave`）即时吊销权限、被移除/退出时拒绝在途指令、安全同步模型身份与预算信息、主机交接保留流程与交付上下文、手机端内嵌回执/成员/退出面板
- [x] 官网（`site/`）建设并部署至 DigitalOcean 服务器 `/var/www/octodesk` 与 Caddy，同时保持 `auth.octodesk.cn` 无中断运行
- [x] 修复 `scripts/publish.sh` 动态基于最新已发布标签校验，新增 `scripts/package-mac.sh` 统一构建与校验 macOS 安装包
- [ ] `octodesk.cn` 与 `www.octodesk.cn` 根域名公网 DNS A 记录指向 `139.59.224.34`（需域名持有人在阿里云 DNS 控制台添加，添加后 Caddy 将自动签发 HTTPS 证书）
- [ ] 生产环境真实邮箱验证码投递（需用户选择并配置 Resend 或 SMTP 发信凭据及域名 SPF/DKIM 记录）
- [ ] 48 小时以上真实付费模型长跑、多台异地物理设备真机交叉联调与 Apple Developer 公证

## 0.9.5 · Desktop Mobile View, Windows Launcher & Installable Mobile PWA

- [x] 桌面端左栏「手机远程控制」改为与项目/Agent 检测一致的三栏工作台视图（不再弹窗），直接显示连接说明、二维码与本机项目一键远程开关
- [x] 手机端（`auth.octodesk.cn/mobile`）升级为可安装独立桌面应用的 PWA（新增 `/mobile/sw.js` Service Worker、Android 一键安装提示与 iOS 添加到主屏幕指引），并新增 `mobile/` Capacitor 原生打包工程模板
- [x] 跨平台 Windows 支持：`src/agents.mjs` 支持 Windows `.exe`/`.cmd`/`.bat` Agent 发现与 `taskkill` 进程树清理，`src/server.mjs` 与 `web/app.js` 支持 Windows 目录选择与资源管理器定位，新增 `windows/` 独立桌面启动器与 `scripts/package-win.sh` 打包流程
- [ ] Windows 物理机端到端实测（当前开发与构建环境为 macOS，Windows 逻辑已通过跨平台单元测试，仍需在真实 Windows 10/11 设备复验）；原生 `.apk`/`.ipa` 打包需另行安装 Android SDK / 完整版 Xcode
