// 跟版任务每天自检哪一版（tests/follow-dsh.mjs pick）。纯函数，check-fusion-unit 覆盖。
import { compareVersions } from '../src/engine/channel.mjs'

const VERSION = /^\d+\.\d+\.\d+/

/**
 * @param {Record<string, string>} tags npm 的 dist-tags
 * @param {string} pinned 随包钉死的那一版
 * version = `latest` 标签那一版（用户 `npm i` 到的就是它，自检不过算失败）；
 * preview = 别的标签里比 latest 新的最新一版（next / alpha，只记录），没有就是空串。
 */
export function pickVersions(tags, pinned) {
  const version = tags?.latest
  if (typeof version !== 'string' || !VERSION.test(version)) throw new Error(`@deepseek-ai/dsh has no usable "latest" tag: ${JSON.stringify(tags)}`)
  const newest = Object.values(tags).filter(v => VERSION.test(v)).sort(compareVersions).at(-1)
  const preview = compareVersions(newest, version) > 0 ? newest : ''
  return { version, newer: compareVersions(version, pinned) > 0, preview, previewNewer: preview !== '' && compareVersions(preview, pinned) > 0 }
}
