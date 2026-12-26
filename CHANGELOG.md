# Changelog

## 0.5.0 — 2026-12-26

- **拓展点 `plugin-indexes`**：别的插件可以往 DSH「发现」页登记插件目录。头一次登记要重启 DSH 才看得到「发现」页，Harness 卡上会提示，不会自己重启；之后登记和撤销当场生效。停用拓展只撤它自己加的那条，用户自己加的目录不动；用户关掉「发现」页以后，不再替他打开。
- **DSH 插件目录**（`market/`）：60 个插件，都在钉死的 DSH 上装过、起过，过了装前体检。每周自动看一遍有没有新版本，变化走 PR。
- **拓展「DSH 插件精选」**（`addons/dsh-catalog/`）：把上面那份目录登记进「发现」页。单独打包，不随 DSH2Forsion 装上。
- **跟版通道开了**：npm `latest` 比随包的新、又自检过，就发到 Release `dsh-channel`，选了「跟版」的用户从那里更新；写 Release 的那一步和跑自检的机器分开。
- 更新通道选「固定」时，「检查新版」只告诉你有没有新版，不再直接装上并重启 DSH。
- 第一个发布到 npm 和 Forsion 商店的版本。
- 桥 0.5.0。
- New extension point `plugin-indexes`: add-ons register catalogs for DSH's Discover page. The first one needs a DSH restart, which the Harness card asks for; later changes apply at once. Turning an add-on off withdraws only its own entry; a Discover page the user switched off stays off. The repository now carries a catalog of 60 DSH plugins reviewed on the pinned DSH, and an add-on (packaged separately) that registers it.
- With the update channel pinned, "Check for a newer DSH" only reports a newer version; it no longer installs it and restarts DSH. The follow-version channel is on: an npm `latest` newer than the bundled DSH that passes the self-check is published to the `dsh-channel` release, by a job separate from the one that runs the self-check. First version on npm and in the Forsion Store.

## 0.4.0 — 未发布 / Unreleased

换到 DSH `0.3.0-rc.4`（上游 npm `latest`），Node 换到 `v24.22.3`（DSH 0.3 要求 24.22.3 起）。

- **桥在 DSH 0.3 上能用了**：DSH 从 0.2.3 起，插件登记的网页路由缺省要先登录 DSH 网页，桥的请求在到桥之前就被挡下，返回 401，融合自检过不了、工作台停用。桥现在声明自己的路由不走 DSH 的登录，照旧由每次启动新生成的密钥把关：没带密钥、密钥不对、只带 DSH 的登录 cookie，都拿不到东西。别的网页来的请求，DSH 0.3 先按来源拒掉；右栏页报回结果的那一条不用密钥、只认一次性口令，桥自己也核来源，在 DSH 0.2.2 上同样生效。
- **工具表和提示词分节**：DSH 0.3 换了这两处的内部结构，桥两种都认。跟版自检多核一项：提示词分节读出来是空的就算不过；工具表读不出来时写明原因。
- **只支持旧版 DSH 的插件装不上了**：DSH 0.3 会拒绝没声明支持它的插件，例如 `dsh-genui@0.3.3`、`@michengai/dsh-skills-manager@1.4.6`，装它们的新版（`0.3.7`、`1.5.25`）就行。已经装在组合里的旧插件不会挡住 DSH 启动，但会被跳过，在 DSH 插件页更新后恢复。
- **跟版任务**：每天核的是 npm 的 `latest`。`next` / `alpha` 里更新的版本也跑一遍自检，结果只写进那次运行的摘要，不过也不算失败。
- **右栏页**：第一次点开、还没开好就切走，再回来会停在 DSH 的「开始」页；现在照样开「文件」。
- 桥 0.4.0；DSH 0.2.2-rc.3 上照样能跑（退回上一版 DSH 时用得到）。
- Pins DSH `0.3.0-rc.4` (npm `latest`) and Node `v24.22.3`. DSH now asks for its web sign-in on every plugin route by default, which blocked the bridge with 401; the bridge opts out and keeps its own per-launch secret. The tool list and prompt sections follow DSH 0.3's new shapes, and the follow self-check fails when either cannot be read. DSH 0.3 refuses to install plugins that do not declare support for it and skips ones already in the profile; update them from the DSH plugin page. The daily follow job checks `latest`; newer previews are recorded without failing the run.

## 0.3.0 — 未发布 / Unreleased

第 2 档（右栏页 + 截图类工具）。仍钉 DSH `0.2.2-rc.3`。需要 Changan-Su/Forsion#722 的宿主接缝（未发布；旧宿主上没有右栏页，别的照旧）。

- **右栏页**：由 DSH 跑的对话，右栏「详情 / 文件 / 大纲」后面自动多一页「DSH」，里面是 DSH 右侧栏本来的样子（文件、插件登记的页、它自己那排页签）；换到 Tangu 的对话这一页就关，前台照旧是你在看的那页。跟着当前对话走：头一次开「文件」，之后留着 DSH 为这一场记住的那页。只用 DSH 公开的 `sidebarRight` / `sidebarRightTabs`：网页开在右栏自己的分区里，地址 # 带页、会话、一次性口令和序号，页面凭口令把开没开成报回来（旧导航迟到的回报盖不掉新的）。还没开始的对话写「发一句之后，这里显示 DSH 的页面」，不替它建会话；DSH 对不上 / 没装好时一句说明 +「打开工作台」；DSH 没在跑时 +「启动 DSH」，不自己起、不自己重试。
- **截图类工具交给 DSH**：桥回答「这场会话此刻的模型收不收图」（按 DSH 自己的模型目录和附件规则），Forsion 据此只在模型看得见时才让 DSH 跑电脑控制；浏览器、电脑控制、截桌面、看图片的截图经工具桥交给模型。
- 换到另一场时，新一场的页报回来之前，上一场的页先遮住（点不到上一场的文件）。
- 修：装插件体检卡里多出一行「nullnull」（报告里没有的段落被当成了文字）。
- 修：DSH 还在启动时点「重启 DSH」（或装完插件后自动重启），会报「exited with 0」并让 DSH 停着；现在先等那次启动收尾再重启。
- 版本号 0.3.0（插件、引擎半身、运行时清单里的插件版本）。
- Tier 2: in conversations DSH runs, the right sidebar gets a "DSH" page after Details, Files and Outline: DSH's own right sidebar (files, pages plugins register, its own tab strip), following the active conversation, through DSH's public sidebar API only. Not-started conversations, a mismatched or missing DSH and a stopped DSH each show one sentence and one button (open the workbench / start DSH); nothing retries on its own; when switching conversations the previous page stays covered until the new one reports. Fixed: the install review card showed a stray "nullnull" line. Fixed: restarting DSH while it was still starting failed with "exited with 0" and left it stopped. The bridge answers whether the session's model takes images, so Forsion lets DSH run computer control only when it does; screenshots from browser and computer tools reach the model through the tool bridge.

## 0.2.0 — 未发布 / Unreleased

第 1 档（DSH 工作台）。钉死 DSH `0.2.2-rc.3`。需要 Changan-Su/Forsion#697 的宿主接缝（未发布）。

- **常驻一个两头都开的 DSH**：官方包加一份组合（网页界面 + 对话入口在同一个进程），放在你自己的 DSH 目录里、名叫 `forsion`。替 Forsion 的 DSH 引擎登记成常驻进程：和 DSH 这个 Agent 的对话改连它，不再每轮起一个。只写自己那份组合；同名组合不是本插件建的就不碰；DSH 目录顶层的 `cordis.patch.yml` 只读。启动令牌不落盘、不进日志。
- **DSH 工作台**：主区页签，里面原样是 DSH 的网页界面（宿主的受控网页容器）。从 DSH Agent 的 Harness 卡和对话右键菜单「在 DSH 工作台里打开」进（右键进的直接落在那场对话上：桥带一个只做导航的网页端小模块，调 DSH 自己的 `openSession`）；关页签不停 DSH。Harness 卡上加三行：运行时、更新通道、DSH 插件。
- **装前体检**：在工作台里用 DSH 自己的插件页装插件时，先停住，在临时目录里装前、装后各试启动一次，报告加了几个工具、提示词多了多少字、有没有没启动的部分、启动时连了哪些外部主机（实测），你点「装」才装。插件带的依赖要跑原生构建脚本（如 Skills Manager 的 koffi）时，报告写明：没允许过的这次会装不上，去 DSH 插件页「允许这些脚本并重试」（会再体检一次）；体检不跑这些脚本，插件也不替你允许。装好后 DSH 写「下次启动后加载」的，到 Harness 卡点「重启 DSH」。
- **跟版通道**：CI 每天看上游、生成锁、全新装、自检、出带校验值的运行时清单（发布那一步先关着）。客户端只装验过的清单、旧版留着；融合自检不过时工作台停用、显示「等插件更新」，给「先退回上一版 DSH」（没有验过的旧版时不可点），对话退回每轮起一个 DSH 并照实提示。
- 写盘与收尾：恢复 / 卸载 / 回滚前核对组合是本插件建的，快照只还原回建它的那份 DSH 目录；插件停用后不再起试启动的 DSH；DSH 里点取消时，还在等 Forsion 回话的那次安装按拒绝处理；常驻进程输出按流解码（中文跨块不乱码）；通道版本修复时按存着的清单装。落点：工作台开着时只换地址 # 那段（同一个页面里跳）；整页载入时 DSH 会把存着的上次那场恢复出来、可能盖掉落点，几秒里看到被盖回就再开一次（用户自己点到别处就不动）；新一次右键作废还没用上的旧落点。Harness 卡「DSH 插件」跟着装 / 卸变。
- **DSH 自己的审批（审批 B）**：Forsion 发的轮里，DSH 要问的审批（提权写文件、插件自己的审批，如 Skills Manager 建技能）弹 Forsion 的审批卡，批准 / 拒绝回到 DSH；工作台里发的轮审批照旧留在工作台；两边同时有待批的各回各的。桥启动时自检依赖的 DSH 内部结构（清单见 MAPPING），对不上就整体退回：审批留在工作台，Forsion 那一轮提示「DSH 在工作台里等你批准」并给「打开工作台」，原因写进日志。
- DSH 插件工具进 Tangu 缺省关。停用：DSH Space、TaskBoard / Skills Manager / Git Graph 三个打补丁的面板、DSH 模型进 Tangu 模型列表。桥 0.2.0：工具调用用 0.2.2 的批量接口。
- DSH's own approvals in turns Forsion sent ask in Forsion's approval card; turns sent from the workbench keep theirs in the workbench. A startup self-check of the DSH internals this depends on falls back to a "waiting in the workbench" notice with an "Open the workbench" button when they do not match.
- Tier 1: one resident DSH with the web interface and ACP in one process (own profile `forsion` in your DSH folder) that DSH chats connect to; the DSH workbench tab; Harness rows and a right-click item; an install review measured before and after in a scratch folder, which also names native build scripts the plugin needs and points to DSH's own "Allow these scripts and retry" (it never allows them for you); a follow-version channel (publishing off) with going back to an earlier verified DSH. DSH plugin tools in Tangu are off by default; the DSH Space, the three patched panels and DSH model sources are stopped.

## Unreleased (0.1.x)

- DSH 管理目录技能通过新宿主 `registerSkillProvider` 接入 Tangu 原生列表与 `use_skill`；带独立命名空间与只读来源信息，停用、删除和源调用策略立即生效。需要 Genesis 配套接口，尚未发布。
- Managed DSH skills now use the host's native skill catalog and `use_skill`, with namespaced identities, read-only source ownership, and live disable/delete policy. Requires the companion Genesis host API, not yet released. Real-model scenarios are in `SCENARIOS.md`.

- 修复带 DSH 二次审批的插件工具（例如 Skills Manager 创建技能）无法执行：桥接调用现在具有完整执行轮次和审批审计；同目录调用顺序执行，异常及取消正确结束轮次。
- 已获 Tangu 批准的单次调用优先处理对应 DSH 审批，避免被 DSH 网页审批处理器无限等待；其他调用保持原审批流程。
- Added reproducible real-model and Electron workflows for Free Search, Skills Manager, Task Board and Git Graph; see [SCENARIOS.md](https://github.com/Changan-Su/DSH2Forsion/blob/main/SCENARIOS.md).
- Fixed DSH approval-requiring tools by enclosing each external call in an audited turn and serializing calls per working directory. Exceptions and cancellation close the turn. The bridge consumes only the matching Tangu-approved request before the DSH web approval handler.

- 新安装使用随包发布的完整依赖锁，固定 DSH、pnpm 及传递依赖的版本和官方完整性哈希；切换镜像时仍校验同一份锁。
- 已安装的 v0.1 运行时不自动重装；重复安装直接复用正常运行时。缺失 pnpm、版本不符或损坏的就绪标记不再误报为可用。
- New installations pin DSH, pnpm and their transitive dependencies using a shipped lockfile with official integrity hashes, including when downloading from a mirror.
- Existing v0.1 runtimes remain intact. Repeated installation reuses a ready runtime; missing pnpm, mismatched versions and malformed readiness markers are detected.

## 0.1.0 — 2026-10-18

第一个可安装的版本。钉死 DSH `0.2.1-rc.2`、Node `v24.22.0`、pnpm `11.28.6`。

- **DSH Space**：第一次打开说明要下载什么、从哪下载、占多少空间、不是沙箱，点了才下载。官方源失败时退国内镜像，校验 SHASUMS256。之后整幅嵌入 DSH 自己的 Web 界面，明暗与语言跟随 Forsion。
- **插件管理**（设置 → DSH2Forsion）：按 npm 包名装插件。先在临时副本里试装、试启动，对照兼容矩阵；改 profile 之前拍快照；可撤销上一次改动（被换下来的那份留在 `backups/undone-*`），DSH 起不来时可恢复到上次能启动的状态。
- **Tangu 工具桥**：DSH 插件注册的工具以 `dsh__` 前缀进 Tangu，每次调用都先问；在会话的工作目录里执行。DSH 插件的系统提示词分节进 Tangu 的系统提示词。
- **安全**：sidecar 只听 127.0.0.1，环境变量走白名单，桥的每个请求核对每次启动新生成的密钥。Node 的哈希按官方值钉在代码里，镜像连校验文件一起被改也过不了。安装一律不跑脚本，只给 DSH 自己的三个原生依赖跑构建。Forsion 崩溃时 DSH 自己退出；停用插件时正在起的 DSH 也会收掉。
- 界面中英双语。
- 以 MIT 许可开源；暂不上 Forsion 商店。

未做：DSH 插件 UI 进 Forsion 原生视图（M3）；DSH 的技能 / MCP 进 Tangu；真模型下的端到端验证。
