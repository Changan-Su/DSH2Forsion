// 跟版任务每天自检哪一版（tests/follow-dsh.mjs pick）。纯函数，check-fusion-unit 覆盖。
import { compareVersions } from '../src/engine/channel.mjs'

const VERSION = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/
// 上游放预览版的标签。别的标签（canary、某个分支的试验版）不看
const PREVIEW_TAGS = ['next', 'alpha', 'beta']

/**
 * @param {Record<string, string>} tags npm 的 dist-tags
 * @param {string} pinned 随包钉死的那一版
 * version = `latest` 标签那一版（用户 `npm i` 到的就是它，自检不过算失败）；
 * preview = 预览标签（PREVIEW_TAGS）里比 latest 新的最新一版（只记录），没有就是空串。
 */
export function pickVersions(tags, pinned) {
  const version = tags?.latest
  if (typeof version !== 'string' || !VERSION.test(version)) throw new Error(`@deepseek-ai/dsh has no usable "latest" tag: ${JSON.stringify(tags)}`)
  const newest = PREVIEW_TAGS.map(tag => tags[tag]).filter(v => typeof v === 'string' && VERSION.test(v)).sort(compareVersions).at(-1)
  const preview = newest && compareVersions(newest, version) > 0 ? newest : ''
  return { version, newer: compareVersions(version, pinned) > 0, preview, previewNewer: preview !== '' && compareVersions(preview, pinned) > 0 }
}
