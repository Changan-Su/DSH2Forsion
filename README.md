# DSH2Forsion

Make DeepSeek Harness (DSH) agent capabilities usable by Tangu and its WebUI contributions usable by [Forsion](https://github.com/Changan-Su/Forsion). Compatible with DeepSeek Harness plugins; not made or endorsed by DeepSeek.

愿景是让 DSH 的 Agent 级能力直接服务 Tangu，让 DSH 的 WebUI 级内容直接融入 Forsion。用户沿用 Forsion / Tangu 的工作区、会话、模型、审批与界面入口，不必操作第二套 DSH 应用。兼容运行时可以在后台存在，但不是产品入口或验收终点。

The compatibility runtime may remain an implementation detail. Users should keep Forsion/Tangu workspaces, conversations, models, approvals and navigation instead of operating a second application. The tier 1 DSH workbench (DSH's own interface in a Forsion tab) is the base that covers every plugin's interface without per-plugin work; it is not the end goal.

**0.2.0（第 1 档 · DSH 工作台）**：Forsion 里常驻一个两头都开的 DSH（官方包 + 一份组合：网页界面和对话入口在同一个进程里），用你自己的 DSH 目录（`$DSH_HOME`，缺省 `~/.dsh`），另用一份名叫 `forsion` 的组合。

| 东西 | 在 Forsion 里 |
|---|---|
| DSH 这个 Agent 的对话 | 连这个常驻的 DSH（Genesis 的「常驻引擎」接缝）；插件不在或对不上时，退回每轮起一个 DSH |
| DSH 自己的界面 | 「DSH 工作台」页签（主区），里面原样是 DSH 的网页界面；从 DSH Agent 的 Harness 卡和对话右键菜单打开；关页签不停 DSH，Forsion 退出时一起停 |
| DSH 右侧栏的页（文件、插件登记的页） | 0.3.0 起：DSH 跑的对话，右栏「详情 / 文件 / 大纲」后面多一页「DSH」，跟着当前对话，里面是 DSH 右侧栏本来的样子 |
| 截图类工具 | 0.3.0 起：浏览器、电脑控制的截图交给 DSH 当前用的模型；模型看不见图时电脑控制不跑，写明原因 |
| 装 DSH 插件 | 在工作台里用 DSH 自己的「插件」页；装之前 Forsion 在临时目录里装前、装后各试启动一次，报告加了几个工具、提示词多了多少字、有没有没启动的部分、启动时连了哪些外部主机，你点「装」才继续 |
| DSH 版本 | 固定在这个插件版本验过的那一版；可选「跟版」：只装 DSH2Forsion 的 CI 每天自检过、带校验值的清单里的版本，旧版留着，对不上时可以先退回上一版 |
| 深浅色、语言 | 跟着 Forsion |
| DSH 插件的工具进 Tangu | 缺省关（升版最容易断的一块）；要用 DSH 插件做的事交给 DSH 这个 Agent |
| 已停 | DSH Space、三个打补丁的面板（TaskBoard / Skills Manager / Git Graph）、DSH 模型进 Tangu 模型列表 |

逐项对照见 [MAPPING.md](https://github.com/Changan-Su/DSH2Forsion/blob/main/MAPPING.md)，兼容数据见 [COMPATIBILITY.md](https://github.com/Changan-Su/DSH2Forsion/blob/main/COMPATIBILITY.md)。

## 状态 / Status

**0.5.0**（2026-12-26，第一个发布到 npm 和商店的版本）：拓展点 `plugin-indexes`，别的插件可以往 DSH「发现」页登记插件目录；附一份挑好的目录和用它的拓展。

**0.5.0** (2026-12-26, the first version on npm and in the Store): the `plugin-indexes` extension point lets add-ons register catalogs for DSH's Discover page; a reviewed catalog and the add-on that uses it live in this repository.

**0.4.0**：钉死 DSH `0.3.0-rc.4`、Node `v24.22.3`、pnpm `11.28.6`。DSH 0.3 会拒绝没声明支持它的插件，旧插件要先更新。

**0.4.0**: pins DSH `0.3.0-rc.4` and Node `v24.22.3`. DSH 0.3 refuses plugins that do not declare support for it; update older plugins first.

**0.3.0**：第 2 档，右栏页与截图类工具，需要 Forsion 2.14.2 以上；旧宿主上没有右栏页，别的同 0.2.0。

**0.3.0**: tier 2, the right sidebar page and screenshot tools; needs Forsion 2.14.2 or later. Older hosts have no right sidebar page; everything else is as in 0.2.0.

**0.2.0**：钉死 DSH `0.2.2-rc.3`、Node `v24.22.0`、pnpm `11.28.6`。需要 Forsion 2.14.2 以上（常驻引擎、受控网页容器与 Harness 行）；旧宿主上工作台打不开、提示更新 Forsion（不退回裸 `<webview>`：那会进内置浏览器的分区、还能跳出本机），Harness 行和右键菜单没有，DSH 的对话仍每轮起一个 DSH，运行时设置页会照实写明。

**0.2.0**: pins DSH `0.2.2-rc.3`. Needs Forsion 2.14.2 or later for the resident engine, the controlled web surface and the Harness rows. On older hosts the workbench does not open and asks to update Forsion (no fallback to a plain `<webview>`), there are no Harness rows or right-click item, and DSH chats still start DSH per turn; the runtime page says so.

**v0.1.0**（2026-10-18）：钉死 DSH `0.2.1-rc.2`；隔离的 DSH 目录、DSH Space、Tangu 工具桥、三个打补丁的原生面板。见 [CHANGELOG.md](CHANGELOG.md)。

## 安装 / Install

在 Forsion 的商店里搜「DSH2Forsion」，点「安装」，重启 Forsion。只支持桌面（macOS、Windows、Linux，x64 / arm64）。

也可以手动装：把 npm 包 `dsh2forsion`（或本仓）里 `plugin/` 文件夹的内容放进 Forsion 的插件目录 `plugins/dsh2forsion/`（安装版是 `~/.forsion/plugins/`），重启 Forsion。

Search for DSH2Forsion in the Forsion Store, install it and restart Forsion. Desktop only. To install by hand, copy the contents of `plugin/` from the npm package `dsh2forsion` (or this repository) into Forsion's `plugins/dsh2forsion/` folder.

装好后：

1. 把一个 Agent 的「运行在」改成 DSH，在它的 Harness 卡上点「打开工作台」。第一次会说明要下载什么（官方 Node 与 DSH 运行时，装好后约 1.1 GB 磁盘）、从哪下载（nodejs.org / npmjs，失败退国内镜像 npmmirror）、用哪个 DSH 目录，点了才开始。
2. 在工作台里用 DSH 自己的「插件」页装插件，先看体检报告再决定。
3. 和这个 Agent 的对话连的就是工作台里那个 DSH：右键对话「在 DSH 工作台里打开」，工作台直接落在这场对话上，可以在那边接着看、接着说。

你原来在 DSH 里装的插件在你自己的组合里，不会自动出现在 `forsion` 这份组合里。

## 安全模型 / Safety

DSH 插件是**不在沙箱里**的本机代码，权限和你的账户一样。DSH2Forsion 能做的是不让它们**意外**拖垮 Forsion：

- **装前体检**：工作台里装插件时桥先把那次安装停住；在临时目录里拿当前组合装前、装后各起一次，比出加了哪些工具、提示词多了多少字、有没有没启动的部分、启动时连了哪些外部主机（`node --import` 钩子实际量到的，只记主机名）。起不来或夹带了 DSH 核心包会标红；你点「装」才放行，15 分钟没人回答按不装处理。
- **只写自己的组合**：用的是你自己的 DSH 目录，只写 `profiles/forsion`；同名组合不是本插件建的就不碰；DSH 目录顶层的 `cordis.patch.yml`（所有组合共用）只读；组合的 `cordis.patch.yml` 只在没有时写一次，之后 DSH 插件页的开关原样保留。
- **启动令牌不落盘、不打印**：网页界面的登录地址只在内存里交给工作台；日志里的令牌一律抹掉。
- **快照与回滚**：每次卸载、回滚之前拍快照；还记着「上次能启动的状态」，DSH 起不来时一键恢复。
- **跟版**：只装带校验值、自检过、声明支持当前插件版本的清单里的 DSH；旧版运行时留在盘上，「先退回上一版 DSH」只退到装好了、验过的版本。
- **安装不跑脚本**：插件一律 `--ignore-scripts`；运行时只给 DSH 自己的三个原生依赖跑构建。
- **下载校验**：Node 的哈希按官方值钉在代码里。新安装的 DSH 与 pnpm 使用随插件发布的完整依赖锁，版本与完整性哈希来自 npm 官方源；官方源和国内镜像都通过 `npm ci` 安装同一份锁，镜像返回不同内容会被拒绝。旧版已安装的运行时保留原状，不自动重装。
- **环境变量白名单**：sidecar 拿不到 Forsion 的令牌、provider key、`FORSION_*` / `TANGU_*`。
- **只听本机**：DSH 只监听 `127.0.0.1` 随机端口。桥的路由不走 DSH 网页的登录，每个请求都核对每次启动新生成的密钥；别的网页来的请求 DSH 按来源拒掉。
- **工具每次都问**：Tangu 侧声明 `approval: 'always'`；你批了，桥才替这一次调用回答 DSH 侧的审批。

## DSH 插件目录与拓展点 / Plugin catalog and extension point

DSH 工作台插件页的「发现」读的是「目录」（DSH 叫插件索引）：一个网址，指向一份 JSON。DSH 自己不带目录。这个仓库里有两样东西：

- **一份挑好的目录**（`market/`）：[LIST.md](https://github.com/Changan-Su/DSH2Forsion/blob/main/market/LIST.md) 写着每个插件能做什么、为什么收，没收的也写明原因。
- **一个拓展**（`addons/dsh-catalog/`，叠在 DSH2Forsion 上）：装上并重启 DSH 后，「发现」里直接有这份目录。装插件的还是 DSH，照旧先过装前体检。

**往目录里加一个插件**：在 `market/picks.json` 的 `picks` 里加一条（npm 包名、显示名、分类、中英文各一句「能做什么」、一句「为什么收」），跑一次 `node market/build.mjs render`（清单里先记成「还没体检」），开 PR。`market` 工作流会在一次性机器上体检它，结果在那次运行的摘要和 `market-catalog` 构件里；把构件里的 `state.json`、`index.json`、`LIST.md` 放进 `market/` 一起提交，或者合并后等每周那次运行开 PR 更新。版本号、校验值、许可只从 npm 读，手写的和 npm 对不上，工作流就红。

**收下的条件**（`market/lib.mjs`）：
- 是 DSH 插件（`package.json` 里有 `dsh.bundle`），声明的版本范围容得下钉死的 DSH；没声明的看实跑。
- 许可证是常见的开源许可；没被作者标成弃用；npm 给了校验值。
- 那一版发布满 3 天。目录写死这个版本。
- 装前体检全过：DSH 起得来，插件每一部分都启动了，DSH 自带的工具一个没少，DSH 的网页打得开。

体检是把关，不是防恶意代码的沙箱：插件就在那台一次性机器上跑，存心作假的能改掉体检结果。所以候选靠人挑，变化都走 PR 由人看过。

**怎么更新**：`.github/workflows/market.yml` 每周跑一遍，只体检有新版本的，有变化就推 `market/update` 分支并开 PR，合并后用户才看得到。新版本没过体检、npm 读不到、体检中断时，这个插件保持上一次收下的版本；npm 上读不到的包超过两成，或目录一次少掉超过三成，整份不写。已经装了的插件由 DSH 自己提示更新。

改了 `picks.json` 里的文案或分类：`node market/build.mjs render` 重写目录和清单，`npm run check` 会核它们对得上。

**拓展点 `plugin-indexes`**：别的拓展也能登记自己的目录。清单里写 `"apiVersion": 2`、`"minAppVersion": "2.15.4"` 和 `"extends": { "id": "dsh2forsion", "uses": { "points": ["plugin-indexes"] } }`，代码里：

```js
ctx.base.point('plugin-indexes').add({ id: 'my-catalog', value: { url: 'https://example.com/index.json' } })
```

- 只收 `https://` 的地址（本机地址可以用 `http://`，给测试用）。DSH 不跟跳转，网址要直接给出 JSON。
- 「发现」页还没打开过时，登记以后要重启 DSH 才看得到，Harness 卡上会提示。DSH2Forsion 不会自己重启它。「发现」页开着时，登记和撤销当场生效。
- 停用或卸载拓展，只撤它自己加的那条。用户自己加过的同一个网址不动。
- 头一次登记时替用户打开「发现」页；用户关掉以后不再替他打开。用户在 DSH 里删掉的地址，也不再加回去。
- 要 Forsion 2.15.4 以上，并且插件拓展点（`pluginAddonPointsEnabled`）开着。2.15.15 及更早的版本缺省关着，设置里没有入口。

An add-on in `addons/dsh-catalog/` puts a reviewed catalog into Discover on DSH's plugin page. To propose a plugin, add an entry to `market/picks.json`, run `node market/build.mjs render` and open a pull request; the `market` workflow installs and starts it on a throwaway machine, and version, checksum and license come from npm only. The job runs weekly and opens a pull request; nothing reaches users before it is merged. A plugin that cannot be read or measured keeps its last accepted version, and a catalog that would lose more than 30% is not written. Other add-ons can register their own catalog through the `plugin-indexes` extension point shown above, on Forsion 2.15.4 or later with plugin extension points (`pluginAddonPointsEnabled`) on; they are off by default up to 2.15.15; the first registration needs a DSH restart to show Discover (the Harness card says so, DSH2Forsion never restarts it by itself), later ones apply at once. Turning the add-on off withdraws only its own entry, and a Discover page the user switched off stays off.

## 开发 / Development

社区常用插件的真实发布检查流程、固定版本和复跑命令见 [SCENARIOS.md](https://github.com/Changan-Su/DSH2Forsion/blob/main/SCENARIOS.md)。内部桥 `0.1.4` 为外部工具调用建立 DSH 执行轮次，并正确接管已获 Tangu 批准的单次审批，修复 Skills Manager 创建技能失败及等待网页审批的问题。

See [SCENARIOS.md](https://github.com/Changan-Su/DSH2Forsion/blob/main/SCENARIOS.md) for real community-plugin workflows and reproducible commands. Internal bridge `0.1.4` supplies audited DSH turns and handles the matching Tangu-approved request before the web approval listener, fixing skill creation errors and approval stalls.

```sh
npm ci
npm run build        # 产出 plugin/（提交进仓库，CI 会重建并要求 git diff 为空）
npm run check        # 单测 + 渲染半身（happy-dom）+ 包结构，几秒
DSH2FORSION_ROOT=<已装好运行时的根目录> npm run test:fusion    # 真 DSH 融合端到端（常驻进程、ACP、工作台、装前体检，装 dsh-genui@0.3.7），约 40 秒
DSH2FORSION_ROOT=<同上> npm run test:bridge                     # 桥在 DSH 里读和调的那几样：工具表、提示词分节、执行、技能、外观，约 15 秒
DSH2FORSION_ROOT=<同上> npm run test:indexes                    # 拓展登记的目录：登记、撤销、用户自己加的和关掉的都留着，约 1 分钟
DSH2FORSION_ROOT=<同上> npm run test:approvals                  # 两边的审批，装 dsh-skills-manager@1.5.25，几分钟
DSH2FORSION_FRESH=1 npm run test:fusion                          # 连运行时下载一起
DSH2FORSION_MANIFEST=<runtime-manifest.json> npm run test:fusion # 换一版 DSH 跑（运行时要先装在根目录的 runtime/<版本>/）；上面几条都认
node tests/follow-dsh.mjs check <DSH 版本> <输出目录>            # 跟版通道的自检与清单（CI 每天跑）
tests/tangu/run.sh <Forsion>/tangu-agent <运行时根目录>          # tangu-agent 真加载器
FORSION_DESKTOP=<Forsion>/desktop node tests/gui/dsh2forsion.e2e.cjs   # 真 Forsion 桌面（先在 desktop 里 npm run build；Linux 无显示套 xvfb-run -a）
FORSION_AGENT=<Forsion>/tangu-agent DSH2FORSION_ROOT=<运行时根目录> npm run test:live
```

⚠️ `tests/tangu/`、`tests/gui/*`（`test:gui` / `test:native-gui`）和 `test:live` 走的是 v0.1 的流程（DSH Space、设置页装插件、三个面板、模型来源），还没改到 0.2.0，不在 CI 里。0.2.0 在真 Forsion 里的走查在 Genesis 仓的 `desktop/scripts/dsh-fusion-ui.e2e.cjs`（真 Electron × 托管引擎 × 装好的本插件 × 官方 DSH × 本机假模型 × 隔离 home）。

The v0.1 suites (`tests/tangu/`, `tests/gui/*`, `test:live`) still exercise removed flows and are not in CI. The 0.2.0 real-app walkthrough is `desktop/scripts/dsh-fusion-ui.e2e.cjs` in the Genesis repository.

`test:live` 使用已登录的 Codex 订阅（默认 `~/.forsion-dev/provider-auth.json`，可用 `DSH2FORSION_AUTH` 指定），会消耗模型额度。它在隔离数据目录安装固定版本的任务看板和皮肤，以及用于观测审批和取消的本地探针；不会运行或调度看板任务。输出目录包含结果、事件证据和 `gui-seed.json`，不包含登录文件。先构建 `tangu-agent`，再运行。

完整桌面衔接验收：先按所在 Forsion 仓库的 GUI 独占锁规则取得测试时段，再设置 `FORSION_DESKTOP`、`DSH2FORSION_GUI_SEED=<上一步输出>/gui-seed.json`、`DSH2FORSION_FULL=1` 和 `DSH2FORSION_GUI_LIVE=1`，运行 `npm run test:gui`。它在真实 Electron 窗口验证模型创建的数据、皮肤设置、语言同步、聊天审批、重启持久化和卸载回滚。`DSH2FORSION_SHOTS` 指定截图目录；不设置 seed 或 runtime 时，基础 GUI 测试会从首次下载开始。

CI（`.github/workflows/ci.yml`）每个 PR 与 main 推送跑构建、检查和 Linux 上的完整下载端到端；手动触发时 macOS、Windows 一起跑。

跟版通道（`.github/workflows/follow-dsh.yml`）：每天看 `@deepseek-ai/dsh` 的 `latest`，比随包钉死的新就从官方源生成运行时锁、全新装一遍、起融合组合自检（桥、装插件闸、基础工具、ACP 建会话、网页界面认得那场会话），写出带 sha256 的 `runtime-manifest.json`；自检不过，这次运行就算失败。`next` / `alpha` / `beta` 里最新的一版也自检一遍，结果只写进运行摘要，不过不算失败。自检过的 `latest` 由另一个任务核对校验值后发到通道（Release `dsh-channel`）；PR、手动指定的版本和别的分支只留构件，不发。改到流程或自检脚本的 PR 也跑一次（用随包那一版）。

Follow-version channel: every day, when npm `latest` is newer than the bundled DSH, it is locked from the official registry, installed fresh and self-checked in the fused profile; the checksummed `runtime-manifest.json` is kept as an artifact. The newest preview among `next` / `alpha` / `beta` is checked too, recorded in the run summary only. A passing `latest` is published to the `dsh-channel` release by a separate job that only verifies the checksum and uploads. Pull requests, manually chosen versions and other branches never publish.

| 目录 | 内容 |
|---|---|
| `src/engine/` | 引擎半身（Tangu 引擎插件，只用 Node 内置模块，esbuild 打成单文件）：运行时下载与跟版通道、融合组合、常驻 sidecar（ACP + 网页界面）、装前体检、作用域路由 |
| `src/dsh-bridge/` | 装进融合组合的 DSH 插件：装插件闸、融合自检、工具表与执行、提示词分节、外观同步；`trial-net-hook.mjs` 是体检时量外连的钩子；`client.js` 是网页端唯一的小模块，只做工作台落点（不往 DSH 界面里加东西） |
| `src/renderer/main.js` | 界面半身（Forsion 插件的 setup 体）：DSH 工作台、Harness 卡上的行、对话右键菜单、体检报告、运行时设置页、命令，中英双语 |
| `src/static/` | `manifest.json`、图标、引擎插件清单 |
| `market/` | DSH 插件目录：候选与文案（`picks.json`）、收录规则、生成脚本、上次体检的结果和生成出来的目录。不随插件发布 |
| `addons/dsh-catalog/` | 登记这份目录的拓展，单独打包 |
| `compat/` | 随版本发的兼容数据：内置工具 / 提示词基线（`npm run gen:baseline`）与矩阵评级（`npm run gen:known`） |
| `tests/` | 上面那几条检查与夹具插件 |
| `spike/m0/` | M0 可行性仪器与原始结果 |

升级随包钉死的 DSH 版本：改 `src/engine/constants.mjs`、`src/runtime/package.json`、`compat/known.json` 的 `dsh` → 重生成运行时锁（见下）与 `gen:baseline` → `npm run build` → 过上面全部检查和 `test:fusion`。兼容矩阵（`spike/m0/matrix/`）的评级只对它跑过的那一版算数（`known.json` 的 `matrixDsh`）。

运行时锁位于 `src/runtime/package.json` 与 `src/runtime/package-lock.json`，随构建复制到引擎插件的 `runtime/`。升级 DSH 或 pnpm 时同步修改运行时清单，**在 `src/runtime/` 目录内**使用官方源执行 `npm install --package-lock-only --ignore-scripts --registry=https://registry.npmjs.org/`，检查锁文件差异，再构建和跑真实安装测试。不要从已有 `node_modules/` 生成缺少其他平台可选依赖的锁。

New installations use the shipped lockfile for both DSH and pnpm, including exact dependency versions and integrity hashes from the official npm registry. Official and mirror downloads use the same lock. Existing v0.1 runtimes remain untouched. When upgrading DSH or pnpm, update `src/runtime/package.json`, regenerate its lock from the official registry inside that directory without `node_modules/`, then rebuild and run the fresh-install test. See [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci/) for frozen-install behavior.

## 许可 / License

[MIT](LICENSE)。本仓不分发 DSH 运行时与任何第三方插件：运行时在用户确认后从 npm 下载，按它们各自的许可使用；DSH 插件由用户自己安装。

MIT licensed. This repository does not redistribute the DSH runtime or any third-party plugin: the runtime is downloaded from npm after you confirm, under its own license, and you install DSH plugins yourself. DeepSeek and DeepSeek Harness are trademarks of their owners; this project is not affiliated with or endorsed by DeepSeek.
