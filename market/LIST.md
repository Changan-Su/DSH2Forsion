# 收录说明

这个文件由 `market/build.mjs` 生成，别手改。在 DSH `0.3.0-rc.4` 上体检，收了 64 个。怎么加一个、规则是什么，见 [README](../README.md)。

「工具」「提示词」是装上以后多出来的数量：提示词每一轮对话都要带上，越长越费额度。「启动时联网」是体检时实际量到的主机，不代表它用起来只连这些。

## 搜索与网页

| 插件 | 能做什么 | 为什么收 | 工具 | 提示词 | 启动时联网 | 许可 |
|---|---|---|---|---|---|---|
| [Union Search](https://www.npmjs.com/package/dsh-union-search/v/0.41.93) `0.41.93` | 多个搜索源合在一起查，免费的不用填 key，付费的填了 key 才用 | 联网搜索里下载量最高的一个，免 key 就能用 | 6 | +2,021 字 | 无 | MIT |
| [ModSearch](https://www.npmjs.com/package/@liustack/modsearch/v/5.10.19) `5.10.19` | 联网搜索、X 搜索和网页抓取，不注册也能用 | 不注册就能搜和抓网页，和 Union Search 二选一 | 2 | 0 | 无 | MIT |
| [Multi Search](https://www.npmjs.com/package/@kamitobi/dsh-multi-search/v/0.2.3) `0.2.3` | 用通义（DashScope）或小米 MiMo 的联网搜索，填自己的 key | 已经有这两家 key 的人直接用自己的额度 | 0 | 0 | 无 | MIT |
| [Sidebar Browser](https://www.npmjs.com/package/dsh-builtin-browser/v/1.3.0) `1.3.0` | 右栏里开一个浏览器，AI 能看页面、点按钮、引用网页内容 | 右栏里看网页、让 AI 操作网页 | 14 | +605 字 | 无 | MIT |
| [Reading Inbox](https://www.npmjs.com/package/dsh-reading-inbox/v/0.150.0) `0.150.0` | 把网页剪成 Markdown 存在本机，能全文搜、划线批注、订阅 RSS | 收集资料，数据都在本机 | 28 | +2,253 字 | 无 | MIT |
| [Research Report](https://www.npmjs.com/package/dsh-research-report/v/0.5.8) `0.5.8` | 写调研报告，每条结论都连着证据，能核对有没有被改过 | 结论带证据，适合要交差的调研 | 4 | +910 字 | 无 | Apache-2.0 |
| [Industry Research](https://www.npmjs.com/package/dsh-industry-research/v/0.3.45) `0.3.45` | 查行业和公司：产业链图、公司卡片、可追溯来源的报告 | 行业研究的现成方法和卡片 | 5 | 0 | 无 | Apache-2.0 |

## 文档与资料

| 插件 | 能做什么 | 为什么收 | 工具 | 提示词 | 启动时联网 | 许可 |
|---|---|---|---|---|---|---|
| [Office Kit](https://www.npmjs.com/package/dsh-office-kit/v/0.6.0) `0.6.0` | 读写 Word、PPT、Excel 和 PDF | 一个包管四种办公文档 | 1 | 0 | 无 | MIT |
| [Univer Office](https://www.npmjs.com/package/dsh-univer-office/v/0.8.3) `0.8.3` | 在对话里直接预览和协作编辑表格、文档 | 能在界面里看着改表格 | 14 | 0 | univer.ai | Apache-2.0 |
| [DSH PPT](https://www.npmjs.com/package/dsh-ppt/v/1.3.2) `1.3.2` | 用大纲、Word、Excel、PDF 或 HTML 做可编辑的 PPT，有 24 套主题 | 做出来的 PPT 能接着改 | 0 | 0 | 无 | MIT |
| [MinerU PDF](https://www.npmjs.com/package/dsh-pdf-mineru/v/0.2.8) `0.2.8` | 用 MinerU 读 PDF，官方云端或自己搭的都行，能核对原页 | 扫描件和公式多的 PDF 读得准 | 2 | 0 | 无 | MIT |
| [Paper Reader](https://www.npmjs.com/package/@ggboy123/dsh-paper-reader/v/1.20.2) `1.20.2` | 论文伴读：转成文字、检索、边读边问，带阅读器 | 边读论文边问 | 5 | 0 | 无 | MIT |
| [Library](https://www.npmjs.com/package/dsh-library/v/0.4.13) `0.4.13` | 把本机文档建成知识库，回答时带上引用，不联网也能检索 | 自己的文档库，索引和向量都在本机 | 6 | 0 | 无 | Apache-2.0 |
| [Academic](https://www.npmjs.com/package/@copylee/dsh-academic/v/0.5.4) `0.5.4` | 查论文、读开放获取全文、核对参考文献，能连 Zotero | 写论文从查到核对都有 | 13 | +3,028 字 | 无 | MIT |
| [Zotero](https://www.npmjs.com/package/dsh-plugin-zotero/v/2.1.1) `2.1.1` | 在侧栏里浏览 Zotero 文库、看批注，把条目引用进对话 | Zotero 用户直接用现成的文库 | 10 | 0 | 无 | MIT |
| [Cite](https://www.npmjs.com/package/dsh-cite/v/0.15.0) `0.15.0` | 整理引文：导入 DOI 或 BibTeX、补全、去重、按格式导出 | 参考文献整理 | 6 | 0 | 无 | MIT |

## 图像、音视频与图表

| 插件 | 能做什么 | 为什么收 | 工具 | 提示词 | 启动时联网 | 许可 |
|---|---|---|---|---|---|---|
| [GenUI](https://www.npmjs.com/package/dsh-genui/v/0.3.7) `0.3.7` | 在回答里画出能操作的图表、表单、计算器和小应用 | 回答里直接出能点的界面 | 0 | +57,982 字 | 无 | MIT |
| [Artifacts](https://www.npmjs.com/package/@lucagiftzek/dsh-artifacts/v/2.2.0) `2.2.0` | 把做出来的网页和文件放进侧栏，能看版本、比改动、继续追问 | 做网页和小工具时看版本 | 8 | 0 | 无 | MIT |
| [Deep View](https://www.npmjs.com/package/deep-view/v/0.1.2) `0.1.2` | 在对话里显示图表、表格和可填的输入框 | 轻量的图表和表格 | 1 | 0 | 无 | Apache-2.0 |
| [draw.io](https://www.npmjs.com/package/@next-ai-drawio/dsh/v/0.1.2) `0.1.2` | AI 在侧栏的 draw.io 画布上画图，你也能动手改，能撤销 | 流程图、架构图，画完能手改 | 19 | +2,218 字 | 无 | Apache-2.0 |
| [Archify](https://www.npmjs.com/package/@tt-a1i/archify-dsh/v/1.2.0) `1.2.0` | 画架构图的技能包 | 只有一份技能，不跑额外程序 | 0 | 0 | 无 | MIT |
| [DrawAI](https://www.npmjs.com/package/dsh-drawai/v/0.5.5) `0.5.5` | 画图、做动画、剪视频，导出 SVG、PNG、MP4 和剪映草稿 | 一份工程里从画图做到视频 | 21 | 0 | 无 | MIT |
| [Image Gen](https://www.npmjs.com/package/dsh-image-gen/v/0.14.3) `0.14.3` | 生成图片，支持 Gemini、OpenAI、即梦、通义和本地 ComfyUI，用自己的 key | 支持的服务最多，也能用本地 ComfyUI | 12 | 0 | 无 | Apache-2.0 |
| [Design Studio](https://www.npmjs.com/package/dsh-design-studio/v/2.12.3) `2.12.3` | 在右栏看着网页、App、海报的设计稿生成，点哪里改哪里 | 做设计稿，点着改 | 14 | 0 | 无 | MIT |
| [FFmpeg](https://www.npmjs.com/package/dsh-ffmpeg/v/0.7.24) `0.7.24` | 剪辑、转码、压字幕、抽帧、转 GIF，用你电脑上的 FFmpeg | 音视频处理全在本机 | 11 | 0 | 无 | MIT |
| [GSV TTS](https://www.npmjs.com/package/dsh-gsv-tts/v/5.9.0) `5.9.0` | 把回答读出来，能在本机克隆声音 | 朗读和做有声书 | 14 | 0 | 无 | MIT |
| [CAD Viewer](https://www.npmjs.com/package/dsh-cad/v/1.0.0) `1.0.0` | 在对话里看 STL、STEP、DXF 等三维和二维图纸 | 看图纸不用另开软件 | 48 | 0 | 无 | MIT |

## 代码与数据

| 插件 | 能做什么 | 为什么收 | 工具 | 提示词 | 启动时联网 | 许可 |
|---|---|---|---|---|---|---|
| [Git Bar](https://www.npmjs.com/package/dsh-git-bar/v/1.40.1) `1.40.1` | 看分支和改动、提交图、逐文件对比 | 工作台里看 Git | 0 | 0 | 无 | MIT |
| [LSP Actions](https://www.npmjs.com/package/dsh-lsp-actions/v/0.5.39) `0.5.39` | 让 AI 用语言服务查错、格式化、重命名、跳转 | 改代码前先查错，少猜 | 5 | 0 | 无 | Apache-2.0 |
| [IDE Code](https://www.npmjs.com/package/dsh-ide-code/v/1.19.2) `1.19.2` | 把主面板变成代码编辑器：文件树、Git、终端 | 想在工作台里直接写代码的人 | 0 | 0 | 无 | MIT |
| [Locator](https://www.npmjs.com/package/dsh-locator/v/0.24.9) `0.24.9` | 整个硬盘按名字秒找文件，不用装 Everything | 文件多的电脑找得快 | 5 | 0 | 无 | Apache-2.0 |
| [SQL](https://www.npmjs.com/package/dsh-sql/v/0.9.6) `0.9.6` | 查 SQLite、MySQL、PostgreSQL，写操作先问你 | 查库限流，写库要批准 | 6 | 0 | 无 | MIT |
| [Semantic Layer](https://www.npmjs.com/package/dsh-semantic-layer/v/0.1.3) `0.1.3` | 把指标定义写一次，用自然语言查数据，只读 | 数据分析口径一致 | 18 | 0 | 无 | MIT |
| [Local AI](https://www.npmjs.com/package/dsh-local-ai/v/0.2.46) `0.2.46` | 管理和使用本机的 Ollama 模型，不行时退回云端 | 想用本机模型的人 | 5 | 0 | 无 | Apache-2.0 |
| [Files Workbench](https://www.npmjs.com/package/dsh-files-workbench/v/0.39.0) `0.39.0` | 把工作文件夹的文件树钉在右栏，直接预览 | 文件多时好找 | 0 | 0 | 无 | MIT |
| [SSH Remote](https://www.npmjs.com/package/dsh-remote/v/2.1.2) `2.1.2` | 打开别的机器上的项目，在那边改文件、跑命令 | 项目在服务器上的人 | 29 | 0 | registry.npmjs.org | MIT |

## 记忆与上下文

| 插件 | 能做什么 | 为什么收 | 工具 | 提示词 | 启动时联网 | 许可 |
|---|---|---|---|---|---|---|
| [Mnemon](https://www.npmjs.com/package/dsh-mnemon/v/1.0.5) `1.0.5` | 分层的长期记忆，能自己沉淀出技能 | 记忆类里下载量最高 | 17 | +291 字 | 无 | MIT |
| [Memento](https://www.npmjs.com/package/dsh-memento/v/0.6.7) `0.6.7` | 有上限、要你批准才写入的跨会话记忆 | 写进记忆前先问你 | 2 | 0 | 无 | Apache-2.0 |
| [Mneme](https://www.npmjs.com/package/@modusensus/dsh-mneme/v/0.18.3) `0.18.3` | 跨会话记忆，存成能手改的 Markdown，有记忆面板 | 记忆能直接改文件 | 12 | +1,288 字 | 无 | MIT |
| [Soul](https://www.npmjs.com/package/dsh-soul-md/v/0.18.0) `0.18.0` | 给 AI 设人设，可以按文件夹、按对话换 | 人设好切换 | 7 | 0 | 无 | MIT |
| [DCP](https://www.npmjs.com/package/@aiwayds/dsh-dcp/v/0.20.1) `0.20.1` | 不调模型就压缩上下文，不花额度 | 压缩不花额度 | 0 | 0 | 无 | Apache-2.0 |
| [Paste Dock](https://www.npmjs.com/package/dsh-paste-dock/v/0.2.27) `0.2.27` | 粘贴大段文字时自动存成文件，输入框保持清爽 | 常贴日志和长文的人 | 1 | 0 | 无 | MIT |

## 多 Agent 与任务

| 插件 | 能做什么 | 为什么收 | 工具 | 提示词 | 启动时联网 | 许可 |
|---|---|---|---|---|---|---|
| [Workflow Canvas](https://www.npmjs.com/package/dsh-workflow-canvas/v/1.8.0) `1.8.0` | 在画布上排多个 AI 一起干活的流程 | 看得见的多 Agent 流程 | 5 | 0 | 无 | MIT |
| [Agent Compare](https://www.npmjs.com/package/dsh-agent-compare/v/4.1.0) `4.1.0` | 同一个要求出 2–6 份答案，挑一份用 | 拿不准时多看几种做法 | 2 | 0 | 无 | MIT |
| [Orchestrator](https://www.npmjs.com/package/@aiwayds/dsh-orchestrator/v/1.16.0) `1.16.0` | 强模型定方案和检查，便宜模型干活 | 省额度 | 4 | 0 | 无 | Apache-2.0 |
| [Agent Teams](https://www.npmjs.com/package/@nanmicoder/dsh-agent-teams/v/0.1.34) `0.1.34` | 组一个团队：队长分任务，成员各做各的，有进度树 | 大任务分头做 | 14 | +5,424 字 | 无 | MIT |
| [Doublecheck](https://www.npmjs.com/package/dsh-doublecheck/v/0.10.0) `0.10.0` | 交付前把关：问清需求、跑测试、给出证据 | 少返工 | 3 | 0 | 无 | Apache-2.0 |
| [Cron](https://www.npmjs.com/package/@goodandready/dsh-cron/v/0.3.64) `0.3.64` | 定时在后台跑任务，有花费上限和通知 | 定时任务 | 1 | 0 | 无 | MIT |
| [Output Styles](https://www.npmjs.com/package/dsh-output-styles/v/0.8.17) `0.8.17` | 切换回答风格，和 Claude Code 的输出风格一样用 | 用惯 Claude Code 的人 | 0 | 0 | 无 | Apache-2.0 |

## 会话与管理

| 插件 | 能做什么 | 为什么收 | 工具 | 提示词 | 启动时联网 | 许可 |
|---|---|---|---|---|---|---|
| [Skills Manager](https://www.npmjs.com/package/@michengai/dsh-skills-manager/v/1.5.25) `1.5.25` | 管理本机的 AI 技能：查看、启用、停用、新建 | 管技能最完整的一个 | 1 | 0 | 无 | Apache-2.0 |
| [Skill Hub](https://www.npmjs.com/package/@jacksun1994/dsh-skill-hub/v/1.17.1) `1.17.1` | 用一个 Git 仓库分发和更新技能，能逐个开关 | 团队共用技能 | 2 | 0 | 无 | MIT |
| [Session Manager](https://www.npmjs.com/package/dsh-session-manager/v/0.8.4) `0.8.4` | 给工作区分组，移动会话，批量换模型 | 会话和工作区的批量整理 | 0 | 0 | 无 | MIT |
| [Talk Map](https://www.npmjs.com/package/dsh-talk-map/v/0.8.122) `0.8.122` | 把会话摆在一张大白板上，拖着整理、连线分叉 | 喜欢看图整理思路的人 | 0 | 0 | 无 | MIT |
| [Message Ops](https://www.npmjs.com/package/@240xu/dsh-message-ops/v/0.80.3) `0.80.3` | 逐条回滚、删除、恢复、编辑重发消息 | 补上 DSH 没有的逐条操作 | 0 | 0 | 无 | MIT |
| [Notify Me](https://www.npmjs.com/package/dsh-notify-me/v/1.28.18) `1.28.18` | 回答完了或等你操作时发系统通知 | 不用一直盯着 | 0 | 0 | 无 | MIT |
| [Live Token Stats](https://www.npmjs.com/package/dsh-live-token-stats/v/0.5.1) `0.5.1` | 输入框下面实时显示用了多少 token、多快 | 看得见每轮花多少 | 0 | 0 | 无 | MIT |
| [Balance](https://www.npmjs.com/package/balance-dsh/v/2.4.9) `2.4.9` | 显示 DeepSeek 账户余额和这场对话花了多少 | 用 DeepSeek key 的人看花费 | 0 | 0 | 无 | MIT |
| [Claude Move](https://www.npmjs.com/package/dsh-claude-move/v/0.4.32) `0.4.32` | 把 Claude Code、Codex 等的会话、记忆和技能复制过来 | 只复制，不动原来的 | 6 | 0 | 无 | Apache-2.0 |
| [Arrow-key Nav](https://www.npmjs.com/package/dsh-arrowkey-nav/v/0.5.18) `0.5.18` | 用方向键换会话和工作区 | 键盘操作 | 0 | 0 | 无 | MIT |
| [Calendar](https://www.npmjs.com/package/dsh-calendar/v/0.22.0) `0.22.0` | 日历：连 CalDAV、看空闲时段、导入 ICS | 在工作台里看日程 | 7 | 0 | 无 | MIT |

## 外观

| 插件 | 能做什么 | 为什么收 | 工具 | 提示词 | 启动时联网 | 许可 |
|---|---|---|---|---|---|---|
| [Bloom](https://www.npmjs.com/package/dsh-bloom-theme/v/0.35.3) `0.35.3` | 玻璃质感的莫兰迪主题，15 套明暗配色 | 对比度过了无障碍检查 | 0 | 0 | 无 | MIT |
| [Catppuccin](https://www.npmjs.com/package/@nonamelego/dsh-catppuccin/v/0.7.6) `0.7.6` | Catppuccin 的四套配色 | 接进 DSH 自己的外观设置 | 0 | 0 | 无 | MIT |
| [Effort Slider](https://www.npmjs.com/package/dsh-codex-effort-slider/v/2.0.6) `2.0.6` | 把思考强度换成一根能拖的滑条 | 一个小改动，用着顺手 | 0 | 0 | 无 | MIT |
| [Whale Widget](https://www.npmjs.com/package/dsh-whale-widget/v/0.4.3) `0.4.3` | 右下角的小鲸鱼，显示余额和今天花了多少 | 好玩，也看得到花费 | 0 | 0 | 无 | MIT |

## 挑过、没收

| 插件 | 版本 | 为什么没收 |
|---|---|---|
| `dsh-draw` | `0.2.40` | 有一部分没启动：dsh-draw (dsh-draw): Error: cannot get property "undefined" without inject |
| `dsh-checkpoint-rewind` | `0.6.50` | 有一部分没启动：perrylink-checkpoint-rewind (dsh-checkpoint-rewind): Error: cannot get property "undefined" without inject |
| `dsh-patch-edit-plus` | `0.4.36` | 有一部分没启动：dsh: warning: 1 entry did not activate |
| `dsh-live-compact` | `1.3.0` | 有一部分没启动：dsh: warning: 1 entry did not activate |
| `@michengai/dsh-archive-manager` | `1.11.1` | 有一部分没启动：ui-workspace-archive-manager (@michengai/dsh-archive-manager): Error: cannot get property "root" without inject |
| `dsh-mcp-panel` | `0.7.10` | 有一部分没启动：perrylink-mcp-panel (dsh-mcp-panel): Error: cannot get property "undefined" without inject |
| `dsh-chat-import` | `0.27.0` | 装不上：它依赖的 `@deepseek-ai/dsh-invariants` 在 npm 上没有能用的版本 |

下面这些也不收：

| 插件 | 为什么 |
|---|---|
| dsh-mobile-plugin、dsh-web-mobile、dsh-pocket、dsh-mobile 等 | 只在手机上用，或把电脑上的 DSH 开放给手机 |
| ds-harness-remote、dsh-remote-bridge、dsh-zen-remote、dsh-remote-mobile 等 | 把本机的 DSH 开放到外网 |
| dsh-tokenbank、@ebony-vinyl/dsh-our-free-model、dsh-model、dsh-key-sm-pool、@goodandready/dsh-key-rotation 等 | 共享或轮换别人的额度、签到领额度 |
| dsh-plugin-subscriptions、@goodandready/dsh-subscriptions、dsh-connect-workbuddy、dsh-connect-doubao、dsh-connect-trae 等 | 用别家产品的登录当模型接口，要把那家的登录交给插件 |
| dshmarket、dsh-plugin、dsh-m、dsh-open-market、dsh-find-plugins、dsh-skill-mcp-market 等 | 又一个插件市场：从那里装的没有经过这份目录的检查 |
| dsh-auto-review、dsh-permission-rules、dsh-perm-gate | 改由谁来回答审批；在 Forsion 里，DSH 的审批由你来点 |
| dsh-plugin-health、dsh-aupdate、dsh-concierge、dsh-plugin-trim | 自己装、换、豁免别的插件，和 Forsion 的装前体检是两套 |
| @chsw/dsh-lazy-tools | 带一个「破甲模式」预设 |
| dsh-pdf-workbench、dsh-windows-mcp、dsh-click、@copylee/dsh-office、dsh-desktop-suite 等 | 只支持 Windows |
| dsh-coupons、dsh-checkin-all、dsh-ai-credits | 领券、签到、积分 |
| dsh-fund-research | 给投资品做研究和建议 |
| dsh-music-panel | 播放第三方音乐平台的内容 |
| @xmanrui/dsh-im、dsh-bnnqqbot、@soffits/dsh-telegram-bot 等 | 让外面的聊天软件直接指挥本机的 DSH |
| dsh-cost-meter | 部分额度查询要填别家控制台的 Cookie；看花费有 balance-dsh 和 dsh-live-token-stats |
| dsh-claude-style、@deepseek-harness-tui/dsh-tui | 照着别家产品改整个界面，或换成终端界面 |
| dsh-office-tools | 体检过了，没收：办公文档已经有 Office Kit 和 Univer Office |
| dsh-macro-memory | 体检过了，没收：启动时就要从 Hugging Face 下载模型，长期记忆已经有三个 |
| dsh-motion | 体检过了，没收：做动画已经有 DrawAI |
| dsh-redline | 体检过了，没收：对着网页改样式已经有 Design Studio |
| dsh-zhuoer-theme | 体检过了，没收：配色已经有两套 |
| dsh-multiview | 体检过了，没收：摆放和切换会话已经有 Talk Map 和 Arrow-key Nav |
| @aiwayds/dsh-subagent-registry、dsh-consult-advisor | 体检过了，没收：多 Agent 分工已经有好几个 |
| dsh-tiddlywiki、dsh-learning-coach、@oakzhong/dsh-redis-client | 体检过了，第一批先不收：用得上的人比较窄 |
| dsh-markdown-studio、dsh-podwave | 体检过了，第一批先不收：一周下载不到 1000 次 |
