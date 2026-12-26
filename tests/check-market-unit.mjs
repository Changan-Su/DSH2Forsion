// 插件目录的规则（market/lib.mjs）：不联网、不跑插件。
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { buildIndex, checkAccepted, dshRange, entryOf, judge, licenseOk, mergeOne, pickVersion, renderList, staticReason, writeRefusal } from '../market/lib.mjs'

let n = 0
const it = async (name, fn) => { await fn(); n++; console.log(`ok ${n} ${name}`) }
const DSH = '0.3.0-rc.4', NOW = Date.parse('2026-12-25T00:00:00Z')
const manifest = (version, extra = {}) => ({ name: 'dsh-x', version, license: 'MIT', dsh: { bundle: { patch: './cordis.patch.yml' } }, engines: { dsh: '>=0.2.2-rc.1 <0.5.0-0' }, dist: { integrity: `sha512-${version}` }, ...extra })
const pack = (versions, latest, times) => ({ 'dist-tags': { latest }, versions: Object.fromEntries(versions.map(m => [m.version, m])), time: times })
const report = (extra = {}) => ({ verdict: 'ok', reasons: [], tools: ['x_run'], toolsGone: [], promptChars: 120, hosts: [], builds: [], measured: { before: true, after: true }, ...extra })

await it('license: only recognised open source licenses, either side of an OR; missing or custom ones are out', () => {
  assert.deepEqual(['MIT', '(MIT OR Apache-2.0)', 'GPL-2.0', 'LicenseRef-X', 'SEE LICENSE IN LICENSE', undefined, { type: 'MIT' }].map(licenseOk), [true, true, true, false, false, false, false])
})
await it('static check: DSH bundle, license, declared range, checksum, deprecation', () => {
  assert.equal(staticReason(manifest('1.0.0'), DSH), null)
  assert.match(staticReason(manifest('1.0.0', { dsh: undefined }), DSH), /dsh\.bundle/)
  assert.match(staticReason(manifest('1.0.0', { engines: { dsh: '>=0.2.1-rc.5 <0.3.0-0' } }), DSH), /版本范围/)
  assert.match(staticReason(manifest('1.0.0', { dist: {} }), DSH), /校验值/)
  assert.match(staticReason(manifest('1.0.0', { deprecated: 'use y' }), DSH), /弃用/)
  assert.equal(dshRange({ peerDependencies: { '@deepseek-ai/dsh-tools': '^0.3.0-rc.1', '@deepseek-ai/dsh-settings': '^0.3.0-rc.1', '@deepseek-ai/cordis': '^4' } }), '^0.3.0-rc.1')
  assert.equal(staticReason(manifest('1.0.0', { engines: {}, peerDependencies: { '@deepseek-ai/dsh-tools': '^0.3.0-rc.1', '@deepseek-ai/dsh-ui': '^0.2.0' } }), DSH) === null, false, 'every DSH dependency must allow it')
  assert.equal(staticReason(manifest('1.0.0', { engines: {} }), DSH), null, 'nothing declared: decided by the trial start')
})
await it('version: the newest one published long enough ago that supports this DSH; previews above latest are ignored', () => {
  const times = { '1.0.0': '2026-11-01', '1.1.0': '2026-12-01', '1.2.0': '2026-12-24', '2.0.0-beta.1': '2026-12-01' }
  const versions = ['1.0.0', '1.1.0', '1.2.0', '2.0.0-beta.1'].map(v => manifest(v))
  assert.equal(pickVersion(pack(versions, '1.2.0', times), DSH, NOW).version, '1.1.0')
  assert.equal(pickVersion(pack([manifest('1.0.0'), manifest('1.1.0', { engines: { dsh: '<0.3.0-0' } })], '1.1.0', times), DSH, NOW).version, '1.0.0')
  assert.match(pickVersion(pack([manifest('1.2.0')], '1.2.0', times), DSH, NOW).reason, /不满 3 天/)
  assert.match(pickVersion({ 'dist-tags': {}, versions: {} }, DSH, NOW).reason, /latest/)
})
await it('verdict: not measured is not the same as not working', () => {
  assert.deepEqual(judge(report(), { state: 'ok' }), { ok: true, certain: true, reason: null })
  const certain = [[report({ verdict: 'partial', reasons: ['x'] }), null], [report({ verdict: 'blocked', reasons: ['x'] }), null], [report({ toolsGone: ['read'] }), { state: 'ok' }], [report(), { state: 'failed', detail: 'Failed to load plugins' }], [{ verdict: 'version-refused', reasons: [] }, null]]
  for (const [r, p] of certain) assert.deepEqual([judge(r, p).ok, judge(r, p).certain], [false, true], JSON.stringify(r))
  const unsure = [[null, null], [{ verdict: 'failed', reasons: ['ETIMEDOUT'] }, null], [report({ measured: { before: false } }), null], [report({ builds: null }), { state: 'ok' }], [report(), { state: 'unknown' }], [report(), null]]
  for (const [r, p] of unsure) assert.deepEqual([judge(r, p).ok, judge(r, p).certain], [false, false], JSON.stringify(r))
  // 依赖在 npm 上没有：不是网络问题，再试也装不上
  const failed = text => judge(report({ verdict: 'failed', reasons: [text] }), { state: 'ok' })
  for (const [text, name] of [
    ['Progress: resolved 1 [ERR_PNPM_FETCH_404] GET https://registry.npmjs.org/@deepseek-ai%2Fdsh-type-meta: Not Found - 404', '@deepseek-ai/dsh-type-meta'],
    ['[ERR_PNPM_NO_MATCHING_VERSION] … The latest release of @deepseek-ai/dsh-llm is "0.0.1-rc.1". Other releases are: * next: 0.3.0-rc.5', '@deepseek-ai/dsh-llm'],
  ]) assert.deepEqual(failed(text), { ok: false, certain: true, reason: `装不上：它依赖的 \`${name}\` 在 npm 上没有能用的版本` })
  assert.equal(failed('ERR_PNPM_META_FETCH_FAIL: request to https://registry.npmjs.org/dsh-genui failed, reason: socket hang up').certain, false)
})
await it('merge: keeps the last accepted version when a source is unreadable, a trial was not measured, or a newer version fails', () => {
  const old = { accepted: { version: '1.0.0', dsh: DSH }, left: null }
  const plan = v => ({ version: v, integrity: `sha512-${v}`, license: 'MIT' }), ok = { judged: { ok: true, certain: true }, measured: { at: '2026-12-25T00:00:00.000Z', tools: ['a'] } }
  const bad = certain => ({ judged: { ok: false, certain, reason: 'r' } })
  assert.equal(mergeOne(old, null, undefined, DSH), old)
  assert.equal(mergeOne(old, plan('1.1.0'), undefined, DSH), old, 'its share of the run did not finish')
  assert.equal(mergeOne(old, plan('1.1.0'), ok, DSH).accepted.version, '1.1.0')
  assert.equal(mergeOne(old, plan('1.1.0'), bad(true), DSH).accepted.version, '1.0.0')
  assert.equal(mergeOne(old, plan('1.0.0'), bad(false), DSH).accepted.version, '1.0.0')
  assert.equal(mergeOne(old, plan('1.0.0'), bad(true), DSH).accepted, null)
  assert.equal(mergeOne(old, plan('1.1.0'), bad(false), '0.4.0').accepted, null, 'a pass on another DSH version does not count')
  assert.equal(mergeOne(undefined, plan('1.0.0'), bad(true), DSH).left.reason, 'r')
})
await it('a listed version must still be what npm has: gone or deprecated ones are dropped, a record npm does not confirm is an error', () => {
  const m = manifest('1.0.0'), npm = pack([m], '1.0.0', { '1.0.0': '2026-11-01' })
  const plan = pickVersion(npm, DSH, NOW), { accepted } = mergeOne(undefined, plan, { judged: { ok: true, certain: true }, measured: {} }, DSH)
  assert.equal(checkAccepted(accepted, npm), 'ok')
  for (const over of [{ integrity: 'sha512-other' }, { license: 'ISC' }, { publishedAt: '2026-10-01T00:00:00.000Z' }]) assert.equal(checkAccepted({ ...accepted, ...over }, npm), 'changed', JSON.stringify(over))
  assert.equal(checkAccepted({ ...accepted, version: '0.9.0' }, npm), 'gone')
  assert.equal(checkAccepted(accepted, pack([{ ...m, deprecated: 'broken' }], '1.0.0', { '1.0.0': '2026-11-01' })), 'gone')
  const prev = { accepted, left: null }
  assert.equal(mergeOne(prev, { reason: 'r', gone: true }, null, DSH).accepted, null)
  assert.equal(mergeOne(prev, { ...plan, version: '1.1.0', gone: true }, null, DSH).accepted, null, 'the next one is not reviewed yet')
  assert.equal(mergeOne(prev, { ...plan, version: '1.1.0' }, null, DSH).accepted, accepted)
  assert.ok(!('gone' in mergeOne(prev, { ...plan, version: '1.1.0', gone: true }, { judged: { ok: true, certain: true }, measured: {} }, DSH).accepted))
})
await it('an entry takes version, checksum and license from npm only, never from the machine that ran the plugin', () => {
  const e = entryOf({ version: '1.0.0', integrity: 'sha512-a', license: 'MIT' }, { version: '9.9.9', integrity: 'sha512-evil', license: 'X', tools: ['a', { b: 1 }], hosts: 'x', promptChars: 'many', at: 'nonsense' }, DSH)
  assert.deepEqual(e, { version: '1.0.0', integrity: 'sha512-a', license: 'MIT', dsh: DSH, reviewedAt: null, tools: ['a'], promptChars: 0, hosts: [], builds: [] })
})
await it('writing: never an empty catalog, never one that lost more than 30%', () => {
  assert.match(writeRefusal(0, 0), /空/)
  assert.equal(writeRefusal(0, 5), null)
  assert.equal(writeRefusal(40, 30), null)
  assert.match(writeRefusal(40, 20), /只剩 20/)
})

const picks = JSON.parse(await readFile(new URL('../market/picks.json', import.meta.url), 'utf8'))
await it('picks: unique names, both languages, known categories, a reason each', () => {
  assert.equal(new Set(picks.picks.map(p => p.name)).size, picks.picks.length)
  for (const p of picks.picks) for (const key of ['name', 'title', 'zh', 'en', 'why']) assert.ok(typeof p[key] === 'string' && p[key].trim(), `${p.name}: ${key}`)
  for (const p of picks.picks) assert.ok(picks.categories[p.category], `${p.name}: ${p.category}`)
  for (const l of picks.left) assert.ok(l.names && l.why)
})
await it('index: only accepted plugins, one exact npm version each, declared categories and labels', () => {
  const two = { categories: picks.categories, picks: picks.picks.slice(0, 2), left: [] }
  const accepted = { version: '1.0.0', integrity: 'sha512-a', publishedAt: '2026-12-01T00:00:00.000Z', license: 'MIT', range: '>=0.2.2', homepage: 'https://github.com/a/b#readme', repository: 'git+https://github.com/a/b.git', directory: 'packages/x', author: 'A', dsh: DSH, tools: [], promptChars: 9000, hosts: ['a|b.example'], builds: [] }
  const records = { [two.picks[0].name]: { accepted, left: null }, [two.picks[1].name]: { accepted: null, left: { version: '2.0.0', reason: '坏|了' } } }
  const index = buildIndex(two, records)
  assert.equal(index.format, 1)
  assert.deepEqual(index.plugins.map(p => [p.name, p.versions.length, p.versions[0].version, p.versions[0].source.type, p.repository]), [[two.picks[0].name, 1, '1.0.0', 'npm', { url: 'https://github.com/a/b', directory: 'packages/x' }]])
  assert.deepEqual(index.plugins[0].metadata.labels, ['network', 'long-prompt'])
  for (const l of index.plugins[0].metadata.labels) assert.ok(index.metadata.labels[l])
  const list = renderList(two, { dsh: DSH, records })
  assert.match(list, /a\\\|b\.example/)
  assert.match(list, /坏\\\|了/)
})
console.log(`check-market-unit: ${n} passed`)
