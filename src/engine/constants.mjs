// 每个 DSH2Forsion 版本钉死的上游版本。升级流程见 Forsion-Root 方案 §7：跑兼容矩阵 → 改映射 → 发版。
export const DSH_VERSION = '0.3.0-rc.4'
// DSH 0.2.3 起要求 Node ^24.22.3（或 >=26.13.1）；用它官方桌面版自带的那一版。
export const NODE_VERSION = 'v24.22.3'
export const PNPM_VERSION = '11.28.6'

// 官方 SHASUMS256.txt 里这一版的哈希，钉进代码：国内镜像连 SHASUMS 一起被篡改也校验得出来。
// 升级 NODE_VERSION 时一起换（https://nodejs.org/dist/<版本>/SHASUMS256.txt）。
export const NODE_SHA256 = {
  'node-v24.22.3-darwin-arm64.tar.gz': 'ff6e17d4874b76d272212b908cc020d6e815fba5a6c7eaaa06add725840307fd',
  'node-v24.22.3-darwin-x64.tar.gz': '977614af0504c81045e7fd85596dbca0e5f951b96681516dadafedcca8c447f7',
  'node-v24.22.3-linux-arm64.tar.gz': '261af2af250dfd7e9f25cf151d1b2713a0adf8f10a9ad116c4947f68627affe8',
  'node-v24.22.3-linux-x64.tar.gz': '061ec3e3062115705b56b51fa9cc330ab50d34b6969387d4e4b1a50c6809acc2',
  'node-v24.22.3-win-arm64.zip': 'b3cc74a295b39d4f273271e96f58c06dd2b35757ca12abec64c7d0598b434f14',
  'node-v24.22.3-win-x64.zip': 'e612af99f626ab415ea225af6bce5c971feb448cb5cae250bb1c3fa50c5f7d9f',
}

// DSH 自己的原生依赖：装运行时时只给这三个跑构建脚本，其余一律 --ignore-scripts。
export const TRUSTED_NATIVE_PACKAGES = ['koffi', 'node-pty', '@deepseek-ai/dsh-subprocess-local']

// 融合组合（第 1 档）：放在用户自己的 DSH 目录（$DSH_HOME，缺省 ~/.dsh）里、名叫 forsion 的一份组合。
// 同一个进程里既开网页界面（工作台），又开对话入口（ACP，Forsion 的对话连它）。
export const PROFILE = 'forsion'
export const BRIDGE_PACKAGE = 'dsh2forsion-bridge'
export const PLUGIN_ID = 'dsh2forsion'
export const ENGINE_ID = 'dsh'
// 组合目录里这个文件 = 这份组合是本插件建的；没有它而目录已在 → 是用户自己的同名组合，不碰。
export const FUSION_MARKER = '.dsh2forsion-fusion.json'
export const FUSION_BUNDLES = ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', '@deepseek-ai/dsh-acp-app']
// 网页界面那份接线把这些关了、改由「预设」按会话挂；对话入口建的会话不挂预设，所以在全局重新打开（方案目录 resident 实测）。
export const FUSION_REENABLE = ['agent-instructions', 'tool-web', 'tool-todo', 'tool-workflow', 'workflow-ptc', 'command-goal', 'plan-mode', 'command-compact',
  'tool-goal', 'compaction-basic', 'tool-result-pruner', 'skill-filesystem', 'tool-skill', 'tool-subagent-control', 'tool-subagent', 'tool-subagent-fork',
  'tool-bash', 'tool-jobs', 'tool-fs', 'tool-fs-search']

export const NODE_MIRRORS = {
  official: 'https://nodejs.org/dist',
  mirror: 'https://npmmirror.com/mirrors/node',
}
export const NPM_REGISTRIES = {
  official: 'https://registry.npmjs.org/',
  mirror: 'https://registry.npmmirror.com/',
}

export const READY_TIMEOUT_MS = 90_000
export const PROMPT_SECTION_CAP = 4000
/** DSH 自带的「自定义插件索引」：开了以后 DSH 插件页多出「发现」。随 DSH 运行时一起装，缺省不开。 */
export const MARKET_BUNDLE = '@deepseek-ai/dsh-experimental-plugin-market-bundle'
