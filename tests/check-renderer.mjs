// 渲染半身检查：照宿主的方式（new Function('ctx', source)）在 happy-dom 里加载 plugin/main.js，
// 用假 ctx 驱动 DSH 工作台、Harness 卡上的行、对话右键菜单、装插件体检卡与运行时管理页的各条路径。
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Window } from 'happy-dom'
import { NOTICE_ACTION } from '../src/dsh-bridge/approvals.js'

const repo = join(dirname(fileURLToPath(import.meta.url)), '..')
const source = await readFile(join(repo, 'plugin/main.js'), 'utf8')
const manifest = JSON.parse(await readFile(join(repo, 'plugin/manifest.json'), 'utf8'))

let n = 0
const it = async (name, fn) => { await fn(); n++; console.log(`ok ${n} ${name}`) }
const tick = (ms = 0) => new Promise(r => setTimeout(r, ms))
const until = async (fn, ms = 3000) => {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await tick(10) }
  throw new Error('timed out waiting')
}
// 卡片顶层不该有散落的文字节点（缺席的段落被 replaceChildren 当成文字 "null" 就会落在这里）
const strayText = el => [...el.childNodes].filter(c => c.nodeType === 3 && c.textContent.trim()).map(c => c.textContent)

function setup({ locale = 'zh', routes = {}, withSurface = false, tangu = {}, harness = true, ext = null, url = 'http://localhost/' } = {}) {
  const window = new Window({ url })
  globalThis.window = window
  globalThis.document = window.document
  globalThis.Node = window.Node
  globalThis.MutationObserver = window.MutationObserver
  document.documentElement.setAttribute('data-mode', 'dark')
  const calls = []
  const reg = { views: {}, settings: {}, commands: {}, harness: null, refreshed: 0, notes: [], surfaces: [] }
  let loc = locale
  const localeSubs = new Set()
  const ctx = {
    getLocale: () => loc,
    subscribeLocale: cb => { localeSubs.add(cb); return () => localeSubs.delete(cb) },
    registerView: v => { reg.views[v.id] = v },
    registerSettingsView: v => { reg.settings[v.id] = v },
    registerCommand: c => { reg.commands[c.id] = c },
    openView: (id, opts) => calls.push({ openView: id, location: opts?.location }),
    notify: (message, opts) => reg.notes.push({ message, level: opts?.level }),
    app: { openSettings: target => calls.push({ openSettings: target }) },
    tangu: {
      ...tangu,
      request: async (engine, path, opts = {}) => {
        assert.equal(engine, 'dsh2forsion')
        calls.push({ path, method: opts.method ?? 'GET', body: opts.body })
        const handler = routes[`${opts.method ?? 'GET'} ${path}`] ?? routes[path]
        if (!handler) throw new Error(`no route ${path}`)
        return typeof handler === 'function' ? handler(opts.body) : handler
      },
    },
  }
  if (harness) ctx.registerEngineHarness = def => { reg.harness = def; return { refresh: () => { reg.refreshed++ }, dispose() {} } }
  if (withSurface) ctx.ui = { mountWebSurface: (el, o) => {
    const d = document.createElement('div'); d.className = 'surface'; d.dataset.url = o.url; d.dataset.partition = o.partition; el.append(d)
    const handle = { reloads: 0, navigated: [], opts: o, reload() { handle.reloads++ }, dispose() { d.remove() }, navigate(u) { handle.navigated.push(u) }, focus() {} }
    reg.surfaces.push(handle)
    return handle
  } }
  if (ext) ctx.ext = ext
  const dispose = new Function('ctx', source)(ctx)
  const setLocale = l => { loc = l; for (const cb of localeSubs) cb(l) }
  return { window, ctx, reg, calls, setLocale, dispose }
}

const status = (over = {}) => ({
  pluginVersion: '0.5.0', dshVersion: '0.3.0-rc.4', pinnedVersion: '0.3.0-rc.4', nodeVersion: 'v24.22.3',
  runtime: { installed: true, installedVersions: ['0.3.0-rc.4'], previous: null }, job: { running: false, lines: [] },
  fusion: { home: '/home/u/.dsh', profile: 'forsion', incompatible: null, resident: true, events: [] },
  channel: { published: null, latest: null }, sidecar: { state: 'running', base: 'http://127.0.0.1:4100' },
  tools: [], promptSections: [], pluginJob: null, settings: { updateChannel: 'pinned' }, ...over,
})


await it('registers the workbench view, the runtime page, two commands and the DSH harness; no Space', () => {
  const { reg } = setup()
  assert.deepEqual(Object.keys(reg.views), ['workbench', 'rail'])
  assert.equal(reg.harness.railView, 'rail', 'DSH chats get the rail page through the harness seam')
  assert.deepEqual(Object.keys(reg.settings), ['manage'])
  assert.deepEqual(Object.keys(reg.commands).sort(), ['dsh2forsion-manage', 'dsh2forsion-open-workbench'])
  assert.equal(reg.harness.engineId, 'dsh')
  assert.deepEqual(reg.harness.sessionActions.map(a => a.id), ['open-in-workbench'])
  // 审批提示卡(引擎发的 _forsion/notice)的按钮按 id 找这一项:两边对不上按钮就静默消失
  assert.equal(reg.harness.sessionActions[0].id, NOTICE_ACTION.id)
  assert.deepEqual(reg.harness.sessionActions[0].label, { zh: '在 DSH 工作台里打开', en: 'Open in the DSH workbench' })
  assert.equal(manifest.spaces, undefined)
  assert.equal(typeof reg.commands['dsh2forsion-open-workbench'].title, 'function')
})

await it('rail page: follows the active conversation — files first, the page DSH remembers after; not started / mismatch / stopped become a note with one button', async () => {
  let active = { phase: 'idle', sessionId: 'f1' }
  const subs = new Set()
  const setActive = (next) => { active = next; for (const cb of subs) cb(active) }
  let report = (n) => ({ state: 'ok', n: String(n) })
  let nonces = 0
  let sidecar = 'running'
  let regRef = null
  // 回报跟着最近一次导航（地址 # 里的 n）
  const latestN = () => { const sf = regRef?.surfaces.at(-1); if (!sf) return 0; const u = sf.navigated.at(-1) ?? sf.opts.url; return Number(new URLSearchParams(u.slice(u.indexOf('#') + 1)).get('n')) }
  const { reg, calls } = setup({
    withSurface: true,
    tangu: { agentStatus: () => active, subscribeAgentStatus: (cb) => { subs.add(cb); return () => subs.delete(cb) } },
    routes: {
      '/status': () => status({ sidecar: { state: sidecar, base: 'http://127.0.0.1:4100' } }),
      'POST /hold': (body) => (body.sessionId === 'f2' ? { ok: false, code: 'no_engine_session' } : { ok: true, engineSessionId: `e-${body.sessionId}` }),
      'POST /rail': () => ({ url: 'http://127.0.0.1:4100/?token=abc', base: 'http://127.0.0.1:4100', nonce: `N${++nonces}` }),
      'POST /rail/report': () => ({ known: true, report: report(latestN()) }),
      'POST /appearance': { ok: true },
      'POST /sidecar/start': () => { sidecar = 'running'; return status() },
    },
  })
  regRef = reg
  const el = document.createElement('div')
  const dispose = reg.views.rail.mount(el)
  const surface = await until(() => reg.surfaces[0])
  const hashOf = (u) => new URLSearchParams(u.slice(u.indexOf('#') + 1))
  let h = hashOf(surface.opts.url)
  assert.equal(surface.opts.partition, 'rail', 'its own partition, apart from the workbench')
  assert.deepEqual([h.get('d2f-rail'), h.get('d2f-session'), h.get('d2f-nonce')], ['files', 'e-f1', 'N1'])
  await until(() => !el.querySelector('.d2f-rail-box').hidden)
  assert.equal(el.querySelector('.d2f-rail-note').hidden, true)
  // 换到 DSH 那边还没开始的一场：说明，不替它建会话；网页容器留着（换回来不重登）
  setActive({ phase: 'idle', sessionId: 'f2' })
  await until(() => el.querySelector('.d2f-rail-note')?.dataset.state === 'no-session')
  assert.match(el.textContent, /发一句之后，这里显示 DSH 的页面/)
  assert.equal(el.querySelector('.d2f-rail-note').textContent, '还没开始发一句之后，这里显示 DSH 的页面。', 'a note without a button draws no stray text')
  assert.equal(reg.surfaces.length, 1)
  // 换回第一场：同一个容器只换 #，页不指定（DSH 自己记着这一场看的哪页）
  setActive({ phase: 'idle', sessionId: 'f1' })
  await until(() => surface.navigated.length === 1)
  h = hashOf(surface.navigated[0])
  assert.deepEqual([h.get('d2f-rail'), h.get('d2f-session'), h.get('d2f-nonce')], ['*', 'e-f1', 'N2'])
  await until(() => !el.querySelector('.d2f-rail-box').hidden)
  assert.equal(el.querySelector('.d2f-rail-box').style.visibility, '')
  // 换到另一场已开始的:新一场还没回报之前,上一场的页遮住(点不到它的文件),回报开成了才亮出来
  const okReport = report
  report = () => null
  setActive({ phase: 'idle', sessionId: 'f5' })
  await until(() => surface.navigated.length === 2)
  assert.equal(hashOf(surface.navigated[1]).get('d2f-session'), 'e-f5')
  assert.equal(el.querySelector('.d2f-rail-box').style.visibility, 'hidden', 'the previous conversation\'s page is covered while the new one loads')
  report = okReport
  await until(() => el.querySelector('.d2f-rail-box').style.visibility === '')
  assert.equal(el.querySelector('.d2f-rail-box').hidden, false)
  // 新对话草稿：说明
  setActive({ phase: 'idle', sessionId: null })
  await until(() => el.querySelector('.d2f-rail-note')?.dataset.state === 'no-session')
  // 回报「对不上」：说明 + 打开工作台，不自己重试
  report = (n) => ({ state: 'incompatible', n: String(n), reason: 'missing: sidebarRight.openTab' })
  setActive({ phase: 'idle', sessionId: 'f3' })
  await until(() => el.querySelector('.d2f-rail-note')?.dataset.state === 'mismatch')
  assert.match(el.textContent, /这一版 DSH 对不上右栏页/)
  const holds = calls.filter((c) => c.path === '/hold').length
  el.querySelector('[data-act="rail-workbench"]').click()
  assert.ok(calls.some((c) => c.openView === 'workbench'))
  for (const cb of subs) cb({ ...active, phase: 'thinking' }) // 状态变了不重试
  await new Promise((r) => setTimeout(r, 50))
  assert.equal(calls.filter((c) => c.path === '/hold').length, holds)
  // DSH 停了：说明 + 启动 DSH；点了才起，起来就接着显示
  report = (n) => ({ state: 'ok', n: String(n) })
  sidecar = 'stopped'
  setActive({ phase: 'idle', sessionId: 'f4' })
  await until(() => el.querySelector('.d2f-rail-note')?.dataset.state === 'stopped')
  assert.ok(!calls.some((c) => c.path === '/sidecar/start' || c.body?.sessionId === 'f4'), 'does not start DSH or hold the conversation by itself')
  el.querySelector('[data-act="rail-start"]').click()
  await until(() => calls.some((c) => c.path === '/sidecar/start'))
  await until(() => reg.surfaces[1])
  await until(() => !el.querySelector('.d2f-rail-box').hidden)
  dispose()
  assert.equal(subs.size, 0, 'unmount unsubscribes')
  // 头一次还没开成就切走（这一页卸了）：再切回来照样指名开「文件」，不能当成开过、让 DSH 停在它的「开始」页
  report = () => null
  setActive({ phase: 'idle', sessionId: 'f6' })
  const early = reg.views.rail.mount(document.createElement('div'))
  await until(() => reg.surfaces.length === 3)
  early()
  report = (n) => ({ state: 'ok', n: String(n) })
  const back = document.createElement('div')
  const disposeBack = reg.views.rail.mount(back)
  await until(() => reg.surfaces.length === 4)
  assert.equal(hashOf(reg.surfaces[3].opts.url).get('d2f-rail'), 'files')
  await until(() => !back.querySelector('.d2f-rail-box').hidden)
  disposeBack()
})

await it('every string exists in both languages, English has no Chinese characters, placeholders match', () => {
  const STRINGS = new Function('ctx', `${source.replace(/\nreturn \(\) => .*\s*$/, '')}\n;return STRINGS`)({ registerView() {}, registerSettingsView() {}, registerCommand() {} })
  assert.deepEqual(Object.keys(STRINGS.zh).sort(), Object.keys(STRINGS.en).sort())
  for (const [k, v] of Object.entries(STRINGS.en)) {
    assert.ok(!/[㐀-鿿]/.test(v), `en.${k} has Chinese`)
    const vars = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',')
    assert.equal(vars(v), vars(STRINGS.zh[k]), `placeholders differ in ${k}`)
  }
})

await it('first open: onboarding names the DSH folder and download; install polls, then the workbench mounts in the controlled surface', async () => {
  let polls = 0
  const { reg, calls } = setup({
    withSurface: true,
    routes: {
      '/status': () => {
        if (!calls.some(c => c.path === '/runtime/install')) return status({ runtime: { installed: false }, sidecar: { state: 'stopped' } })
        polls++
        return polls < 2 ? status({ runtime: { installed: false }, job: { running: true, lines: ['download node'] }, sidecar: { state: 'stopped' } }) : status()
      },
      'POST /runtime/install': { started: true },
      'POST /workbench': { url: 'http://127.0.0.1:4100/?token=abc', base: 'http://127.0.0.1:4100' },
      'POST /appearance': { ok: true },
      '/reviews': { reviews: [] },
    },
  })
  const el = document.createElement('div')
  const dispose = reg.views.workbench.mount(el)
  const btn = await until(() => [...el.querySelectorAll('button')].find(b => b.textContent === '下载并启动'))
  assert.match(el.textContent, /\/home\/u\/\.dsh/)
  assert.match(el.textContent, /1\.1 GB/)
  btn.click()
  const surface = await until(() => el.querySelector('.surface'), 6000)
  assert.equal(surface.dataset.url, 'http://127.0.0.1:4100/?token=abc')
  assert.equal(surface.dataset.partition, 'workbench')
  await until(() => calls.some(c => c.path === '/appearance' && c.body?.theme === 'dark' && c.body?.locale === 'zh'))
  dispose()
  assert.equal(el.querySelector('.surface'), null)
})

await it('an old host without the controlled surface: no raw webview, the workbench asks to update Forsion', async () => {
  const { reg } = setup({ routes: { '/status': status(), 'POST /workbench': { url: 'http://127.0.0.1:4100/?token=abc' }, 'POST /appearance': { ok: true }, '/reviews': { reviews: [] } } })
  const el = document.createElement('div')
  const dispose = reg.views.workbench.mount(el)
  const card = await until(() => el.querySelector('[data-d2f="old-host"]'))
  assert.match(card.textContent, /更新 Forsion/)
  assert.equal(el.querySelector('webview'), null)
  dispose()
})

await it('incompatible DSH: the workbench says to wait for a plugin update, chat falls back honestly, and going back is offered only when possible', async () => {
  const inc = { dshVersion: '0.2.3', reason: 'install review not armed' }
  for (const previous of [null, '0.2.2-rc.3']) {
    const { reg, calls } = setup({ withSurface: true, routes: { '/status': status({ fusion: { ...status().fusion, incompatible: inc } }), 'POST /workbench': { incompatible: inc, previous }, 'POST /runtime/previous': status(), 'POST /appearance': { ok: true }, '/reviews': { reviews: [] } } })
    const el = document.createElement('div')
    const dispose = reg.views.workbench.mount(el)
    await until(() => el.querySelector('[data-d2f="incompatible"]'))
    assert.match(el.textContent, /等插件更新/)
    assert.match(el.textContent, /依赖网页界面的 DSH 插件在这条路上不生效/)
    const back = el.querySelector('[data-act="runtime-previous"]')
    assert.equal(back.textContent, '先退回上一版 DSH')
    assert.equal(back.disabled, !previous)
    assert.equal(el.querySelector('.surface'), null)
    if (previous) { back.click(); await until(() => calls.some(c => c.path === '/runtime/previous')) }
    dispose()
  }
})

await it('the workbench remounts when DSH restarts on a new address and reloads when the host reopened a session', async () => {
  let base = 'http://127.0.0.1:4100', events = []
  const { reg } = setup({ withSurface: true, routes: {
    '/status': () => status({ sidecar: { state: 'running', base }, fusion: { ...status().fusion, events } }),
    'POST /workbench': () => ({ url: `${base}/?token=t`, base }), 'POST /appearance': { ok: true }, '/reviews': { reviews: [] } } })
  const el = document.createElement('div')
  const dispose = reg.views.workbench.mount(el)
  await until(() => el.querySelector('.surface'))
  events = [{ type: 'held', engineSessionId: 'e1', seq: 1 }, { type: 'reopened', engineSessionId: 'e1', sessionId: 's1', seq: 2 }]
  await until(() => reg.surfaces[0].reloads === 1, 5000)
  // 状态里只带最后 10 条：满了之后按序号照样认得出新来的
  events = Array.from({ length: 10 }, (_, i) => ({ type: i === 9 ? 'reopened' : 'held', engineSessionId: 'e1', seq: 20 + i }))
  await until(() => reg.surfaces[0].reloads === 2, 5000)
  events = events.slice(1).concat({ type: 'reopened', engineSessionId: 'e1', seq: 30 })
  await until(() => reg.surfaces[0].reloads === 3, 5000)
  base = 'http://127.0.0.1:4200'
  await until(() => el.querySelector('.surface')?.dataset.url === 'http://127.0.0.1:4200/?token=t', 5000)
  dispose()
})

await it('installing from DSH\'s own plugin page: the workbench shows the check, then the report, and the answer goes back', async () => {
  let reviews = [{ id: 'r1', spec: 'dsh-genui@0.3.3', state: 'checking' }]
  const { reg, calls } = setup({ withSurface: true, routes: {
    '/status': status(), 'POST /workbench': { url: 'http://127.0.0.1:4100/?token=t' }, 'POST /appearance': { ok: true },
    '/reviews': () => ({ reviews }), 'POST /reviews/decide': { ok: true } } })
  const el = document.createElement('div')
  const dispose = reg.views.workbench.mount(el)
  const card = await until(() => { const r = el.querySelector('[data-d2f="review"]'); return r && !r.hidden && r })
  assert.match(card.textContent, /正在体检 dsh-genui@0\.3\.3/)
  reviews = [{ id: 'r1', spec: 'dsh-genui@0.3.3', state: 'ready', report: { verdict: 'ok', name: 'dsh-genui', version: '0.3.3', tools: ['render_ui'], promptChars: 812, inactive: [], hosts: ['registry.example.org'] } }]
  await until(() => card.querySelector('[data-act="review-allow"]'), 4000)
  assert.match(card.textContent, /要装 dsh-genui 0\.3\.3 吗/)
  assert.match(card.textContent, /加了 1 个工具: render_ui/)
  assert.match(card.textContent, /提示词多了 812 字/)
  assert.match(card.textContent, /各部分都启动了/)
  assert.match(card.textContent, /registry\.example\.org/)
  assert.equal(card.querySelector('[data-builds]'), null, 'no build-script line when it brings none')
  assert.equal(card.querySelector('[data-builds-how]'), null)
  assert.match(card.textContent, /到 Harness 卡上点「重启 DSH」/)
  assert.deepEqual(strayText(card), [], 'paragraphs that are not there leave no stray text')
  card.querySelector('[data-act="review-allow"]').click()
  await until(() => calls.some(c => c.path === '/reviews/decide' && c.body?.id === 'r1' && c.body?.allow === true))
  assert.equal(card.hidden, true)
  dispose()
})

await it('the report says which build scripts it needs and where to allow them (DSH\'s plugin page), without allowing anything itself', async () => {
  let reviews = [{ id: 'r2', spec: '@michengai/dsh-skills-manager@1.4.6', state: 'ready', report: { verdict: 'ok', name: '@michengai/dsh-skills-manager', version: '1.4.6', tools: [], promptChars: 0, inactive: [], hosts: [], builds: [{ key: 'koffi@3.1.1', state: 'needs' }, { key: 'esbuild@0.25.0', state: 'skipped' }] } }]
  const { reg, calls } = setup({ withSurface: true, routes: {
    '/status': status(), 'POST /workbench': { url: 'http://127.0.0.1:4100/?token=t' }, 'POST /appearance': { ok: true },
    '/reviews': () => ({ reviews }), 'POST /reviews/decide': { ok: true } } })
  const el = document.createElement('div')
  const dispose = reg.views.workbench.mount(el)
  const card = await until(() => { const r = el.querySelector('[data-d2f="review"]'); return r && !r.hidden && r.querySelector('[data-act="review-allow"]') && r })
  const needs = card.querySelector('[data-builds="needs"]')
  assert.ok(needs && needs.classList.contains('d2f-error'))
  assert.match(needs.textContent, /要跑原生构建脚本: koffi@3\.1\.1/)
  assert.match(card.querySelector('[data-builds-how]').textContent, /允许这些脚本并重试/)
  assert.match(card.querySelector('[data-builds="skipped"]').textContent, /按组合设置不跑这些构建脚本（靠它们的功能可能用不了）: esbuild@0\.25\.0/)
  // 「允许这些脚本并重试」之后再体检：写的是用户刚允许的，不再说会装不上
  reviews = [{ id: 'r3', spec: '@michengai/dsh-skills-manager@1.4.6', state: 'ready', report: { ...reviews[0].report, builds: [{ key: 'koffi@3.1.1', state: 'approved' }] } }]
  await until(() => card.dataset.id === 'r3' && card.querySelector('[data-builds="approved"]'), 4000)
  assert.match(card.querySelector('[data-builds="approved"]').textContent, /你在 DSH 里允许了这些构建脚本/)
  assert.equal(card.querySelector('[data-builds-how]'), null)
  // 组合设置读不懂：说判断不了，「会装不上」只说成「没允许过的话」
  reviews = [{ id: 'r3b', spec: '@michengai/dsh-skills-manager@1.4.6', state: 'ready', report: { ...reviews[0].report, builds: [{ key: 'koffi@3.1.1', state: 'unknown' }] } }]
  await until(() => card.dataset.id === 'r3b' && card.querySelector('[data-builds="unknown"]'), 4000)
  assert.match(card.querySelector('[data-builds="unknown"]').textContent, /判断不了允没允许过/)
  assert.equal(card.querySelector('[data-builds-how=""]'), null, 'no definite "this install will fail" when it cannot tell')
  assert.match(card.querySelector('[data-builds-how="maybe"]').textContent, /没允许过的话/)
  // 读不出 pnpm 的记录：照实说不知道
  reviews = [{ id: 'r4', spec: 'x@1.0.0', state: 'ready', report: { verdict: 'ok', name: 'x', version: '1.0.0', tools: [], promptChars: 0, inactive: [], hosts: [], builds: null } }]
  await until(() => card.dataset.id === 'r4' && /没读出它要不要跑构建脚本/.test(card.textContent), 4000)
  assert.deepEqual(strayText(card), [])
  // 体检没做完：不写「重启 DSH」那句，也不留 null
  reviews = [{ id: 'r5', spec: 'x@1.0.0', state: 'ready', report: { verdict: 'failed', reasons: ['scratch start timed out'] } }]
  await until(() => card.dataset.id === 'r5' && /体检没做完：scratch start timed out/.test(card.textContent), 4000)
  assert.doesNotMatch(card.textContent, /重启 DSH/)
  assert.deepEqual(strayText(card), [])
  // 卡片本身只回「装 / 不装」，不替用户允许构建脚本
  assert.ok(calls.every(c => !/approve|allowBuilds/i.test(`${c.path} ${JSON.stringify(c.body ?? '')}`)))
  dispose()
})

await it('harness rows: runtime with open / restart, the update channel select, and the plugin count with manage', async () => {
  const { reg, calls } = setup({ routes: { '/status': status(), '/plugins': { plugins: [{ name: 'dsh-genui', version: '0.3.3' }] }, 'POST /channel/set': status(), 'POST /sidecar/restart': status() } })
  const rows = await reg.harness.rows({ agentSlug: 'dsh-mate' })
  assert.deepEqual(rows.map(r => r.id), ['runtime', 'channel', 'dsh-plugins'])
  assert.deepEqual(rows[0].text, { zh: 'DSH 0.3.0-rc.4 · 在运行', en: 'DSH 0.3.0-rc.4 · running' })
  assert.equal(rows[0].tone, 'ok')
  assert.deepEqual(rows[0].actions.map(a => a.id), ['open-workbench', 'restart-dsh'])
  rows[0].actions[0].run()
  assert.deepEqual(calls.at(-1), { openView: 'workbench', location: 'main' })
  assert.equal(rows[1].select.value, 'pinned')
  rows[1].select.onChange('follow')
  await until(() => calls.some(c => c.path === '/channel/set' && c.body?.updateChannel === 'follow'))
  await until(() => reg.refreshed > 0)
  assert.deepEqual(rows[2].text, { zh: '1 个', en: '1' })
  assert.equal(rows[1].hint, undefined)
})

await it('a newer checked DSH is only announced while the update channel is pinned', async () => {
  const { reg } = setup({ routes: { '/status': status({ channel: { published: true, latest: '0.9.0', newer: true, setting: 'pinned' } }), '/plugins': { plugins: [] } } })
  const rows = await reg.harness.rows({ agentSlug: 'dsh-mate' })
  assert.deepEqual(rows[1].hint, { zh: '有自检过的新版 0.9.0，选「跟版」就会装上。', en: 'DSH 0.9.0 has passed the daily check. Choose Follow to install it.' })
})

await it('harness rows while DSH is starting ask the host to read them again until DSH is up', async () => {
  let state = 'starting'
  const { reg } = setup({ routes: { '/status': () => status({ sidecar: { state, base: 'http://127.0.0.1:4100' } }), '/plugins': { plugins: [] } } })
  const first = await reg.harness.rows({ agentSlug: 'dsh-mate' })
  assert.deepEqual(first[0].text, { zh: 'DSH 0.3.0-rc.4 · 正在启动', en: 'DSH 0.3.0-rc.4 · starting' })
  await until(() => reg.refreshed === 1, 4000)
  state = 'running'
  const second = await reg.harness.rows({ agentSlug: 'dsh-mate' })
  assert.equal(second[0].tone, 'ok')
  await new Promise(r => setTimeout(r, 2000))
  assert.equal(reg.refreshed, 1, 'no more re-reads once DSH is running')
})

await it('the plugin row follows installs made in the workbench: a changed plugin list asks the host to read the rows again', async () => {
  let key = ''
  const routes = {
    '/status': () => status({ plugins: { key } }),
    '/plugins': () => ({ plugins: key ? [{ name: 'dsh-genui', version: '0.3.3', enabled: true }] : [] }),
    'POST /workbench': { url: 'http://127.0.0.1:4100/?token=abc', base: 'http://127.0.0.1:4100' },
    'POST /appearance': { ok: true }, '/reviews': { reviews: [] },
  }
  const { reg } = setup({ withSurface: true, routes })
  const before = await reg.harness.rows({ agentSlug: 'dsh-mate' })
  assert.deepEqual(before[2].text, { zh: '还没装', en: 'None yet' })
  const el = document.createElement('div')
  const dispose = reg.views.workbench.mount(el)
  await until(() => el.querySelector('.surface'), 6000)
  await tick(2500)
  assert.equal(reg.refreshed, 0, 'nothing changed, nothing to re-read')
  key = 'dsh-genui@0.3.3'
  await until(() => reg.refreshed === 1, 5000)
  const after = await reg.harness.rows({ agentSlug: 'dsh-mate' })
  assert.deepEqual(after[2].text, { zh: '1 个', en: '1' })
  dispose()
})

await it('a Harness card read that sees the plugin list changed asks the host to re-read every card (no workbench open)', async () => {
  let key = ''
  const { reg } = setup({ routes: { '/status': () => status({ plugins: { key } }), '/plugins': () => ({ plugins: key ? [{ name: 'dsh-genui', version: '0.3.3', enabled: true }] : [] }) } })
  await reg.harness.rows({ agentSlug: 'a' })
  key = 'dsh-genui@0.3.3'
  const fresh = await reg.harness.rows({ agentSlug: 'b' })
  assert.deepEqual(fresh[2].text, { zh: '1 个', en: '1' })
  assert.equal(reg.refreshed, 1, 'the other card is re-read too')
  await reg.harness.rows({ agentSlug: 'a' })
  assert.equal(reg.refreshed, 1, 'no further re-reads once it settles')
})

await it('harness rows never outlast the host limit: the engine half not answering yet, or a slow plugin list, returns in time and asks the host to read again', async () => {
  let statusFails = true
  let slowPlugins = true
  const { reg } = setup({ routes: {
    '/status': () => { if (statusFails) throw new Error('engine not up yet'); return status() },
    '/plugins': () => slowPlugins ? new Promise(() => {}) : { plugins: [] },
  } })
  assert.deepEqual(await reg.harness.rows({ agentSlug: 'a' }), [])
  await until(() => reg.refreshed === 1, 4000)
  statusFails = false
  const t0 = Date.now()
  const rows = await reg.harness.rows({ agentSlug: 'a' })
  assert.ok(Date.now() - t0 < 4000, `rows took ${Date.now() - t0} ms`)
  assert.deepEqual(rows[2].text, { zh: '正在读取…', en: 'Reading…' })
  await until(() => reg.refreshed === 2, 4000)
  slowPlugins = false
  const settled = await reg.harness.rows({ agentSlug: 'a' })
  assert.deepEqual(settled[2].text, { zh: '还没装', en: 'None yet' })
})

await it('harness rows when DSH does not match the plugin: danger text and a disabled go-back without an earlier version', async () => {
  const inc = { dshVersion: '0.2.3', reason: 'x' }
  const { reg } = setup({ routes: { '/status': status({ fusion: { ...status().fusion, incompatible: inc } }) } })
  const [runtime] = await reg.harness.rows({ agentSlug: 'a' })
  assert.equal(runtime.tone, 'danger')
  assert.deepEqual(runtime.actions.map(a => [a.id, a.disabled]), [['runtime-previous', true]])
  assert.match(runtime.hint.zh, /等插件更新/)
  assert.ok(!/[㐀-鿿]/.test(runtime.hint.en))
})

await it('right-click "open in the workbench": holds the conversation first, then opens the tab; a conversation that never ran on DSH still opens it with a note', async () => {
  let hold = { ok: true, engineSessionId: 'e1', state: 'open' }
  const { reg, calls } = setup({ routes: { 'POST /hold': () => hold } })
  reg.harness.sessionActions[0].run({ sessionId: 's1', agentSlug: 'dsh-mate' })
  await until(() => calls.some(c => c.openView === 'workbench'))
  const i = calls.findIndex(c => c.path === '/hold')
  assert.deepEqual(calls[i].body, { sessionId: 's1' })
  assert.ok(i < calls.findIndex(c => c.openView === 'workbench'))
  assert.equal(reg.notes.length, 0)
  hold = { ok: false, status: 404, code: 'no_engine_session', detail: 'x' }
  reg.harness.sessionActions[0].run({ sessionId: 's2' })
  await until(() => reg.notes.length === 1)
  assert.match(reg.notes[0].message, /还没在 DSH 上跑过/)
})

await it('right-clicking two conversations quickly: the later one wins even if the earlier hold answers last', async () => {
  const pending = new Map()
  const routes = {
    '/status': () => status(),
    'POST /workbench': { url: 'http://127.0.0.1:4100/?token=abc', base: 'http://127.0.0.1:4100' },
    'POST /appearance': { ok: true }, '/reviews': { reviews: [] },
    'POST /hold': (body) => new Promise(r => pending.set(body.sessionId, () => r({ ok: true, engineSessionId: `dsh-${body.sessionId}`, state: 'open' }))),
  }
  const { reg, calls } = setup({ withSurface: true, routes })
  reg.harness.sessionActions[0].run({ sessionId: 'A' })
  reg.harness.sessionActions[0].run({ sessionId: 'B' })
  await until(() => pending.size === 2)
  pending.get('B')()
  await until(() => calls.filter(c => c.openView === 'workbench').length === 1)
  pending.get('A')()
  await new Promise(r => setTimeout(r, 50))
  assert.equal(calls.filter(c => c.openView === 'workbench').length, 1, 'the superseded hold opens nothing')
  const el = document.createElement('div')
  const dispose = reg.views.workbench.mount(el)
  const surface = await until(() => el.querySelector('.surface'), 6000)
  assert.match(surface.dataset.url, /#d2f-session=dsh-B&n=\d+$/)
  dispose()
})

await it('a newer right-click whose hold fails drops the earlier, unused landing (the workbench does not land on the older conversation)', async () => {
  let hold = { ok: true, engineSessionId: 'dsh-A', state: 'open' }
  const routes = {
    '/status': () => status(),
    'POST /workbench': { url: 'http://127.0.0.1:4100/?token=abc', base: 'http://127.0.0.1:4100' },
    'POST /appearance': { ok: true }, '/reviews': { reviews: [] },
    'POST /hold': () => hold,
  }
  const { reg, calls } = setup({ withSurface: true, routes })
  reg.harness.sessionActions[0].run({ sessionId: 'A' })
  await until(() => calls.filter(c => c.openView === 'workbench').length === 1)
  hold = { ok: false, status: 409, code: 'busy', detail: 'x' }
  reg.harness.sessionActions[0].run({ sessionId: 'B' })
  await until(() => calls.filter(c => c.openView === 'workbench').length === 2)
  const el = document.createElement('div')
  const dispose = reg.views.workbench.mount(el)
  const surface = await until(() => el.querySelector('.surface'), 6000)
  assert.equal(surface.dataset.url, 'http://127.0.0.1:4100/?token=abc')
  dispose()
})

// 照 DSH 的样子加载桥的网页端小模块：openSession 把「当前会话」写进 localStorage（DSH 的 uiWorkspace 就存在那里）
async function loadClient({ url = 'http://127.0.0.1:4100/', saved = null, rail = null } = {}) {
  const clientSrc = await readFile(join(repo, 'src/dsh-bridge/client.js'), 'utf8')
  const window = new Window({ url })
  let mod = null
  const subs = new Set()
  const state = { byId: {}, opened: [] }
  const setCurrent = (id) => window.localStorage.setItem('dsh.sessions.current', JSON.stringify({ sessionId: id }))
  if (saved) setCurrent(saved) // 页面载入时 DSH 存着的上次那场
  window.__ModuleLoader__ = { load: (m) => { mod = m } }
  new window.Function('window', 'globalThis', 'location', 'history', 'localStorage', clientSrc)(window, window, window.location, window.history, window.localStorage)
  const def = mod.factory()
  assert.equal([...def.inject].join(','), 'uiWorkspace,sessions')
  const cleanups = []
  def.apply({
    uiWorkspace: { openSession: (id) => { state.opened.push(id); setCurrent(id) } },
    sessions: { list: { getSnapshot: () => ({ byId: state.byId }), subscribe: (f) => { subs.add(f); return () => subs.delete(f) } } },
    effect: (f) => { cleanups.push(f()) },
    // 右栏页那半要的两个服务：给了 rail 就当这一版 DSH 有（scope 同 DSH 的 ctx.inject），没给就当一直没出现
    inject: (_deps, fn) => { if (rail) fn({ ...rail, effect: (f) => { cleanups.push(f()) } }) },
  })
  const notify = () => { for (const f of subs) f() }
  const close = async () => { for (const c of cleanups) c?.(); await window.happyDOM.close() }
  return { window, state, setCurrent, notify, close }
}

await it('rail mode: a page that keeps refusing to open is reported as failed at the deadline; unloading stops all retries', async () => {
  let opens = 0
  const rail = {
    sidebarRight: {
      openTab: () => { opens++; throw new Error('no session surface is mounted') },
      isExpanded: () => true, toggleExpanded() {}, toggleFullscreen() {}, commandTarget: () => null, focusedTarget: () => null,
      mounted: { getSnapshot: () => 's1' },
    },
    sidebarRightTabs: { get: (k) => (k === 'files' ? { kind: 'files', title: () => 'Files' } : undefined), entries: () => [{ kind: 'files', title: () => 'Files' }], subscribe: () => () => {} },
  }
  // 小模块跑在 happy-dom 自己的上下文里：fetch / Date 是窗口的那份
  const sent = []
  let c = await loadClient({ url: 'http://127.0.0.1:4100/#d2f-rail=files&d2f-session=s1&d2f-nonce=N1&n=1', rail })
  c.window.fetch = async (_u, init) => { sent.push(JSON.parse(init.body)); return new c.window.Response('{}') }
  c.state.byId = { s1: {} }
  await until(() => opens >= 2)
  assert.equal(sent.length, 0, 'still retrying before the deadline')
  const realNow = c.window.Date.now
  c.window.Date.now = () => realNow.call(c.window.Date) + 60_000 // 把这个窗口的钟拨过时限
  await until(() => sent.some(r => r.state === 'failed'))
  const failed = sent.find(r => r.state === 'failed')
  assert.match(failed.reason, /no session surface/)
  assert.equal(failed.n, '1')
  const after = opens
  await new Promise(r => setTimeout(r, 300))
  assert.equal(opens, after, 'no more retries after the failure report')
  await c.close()
  // 还在重试时卸载：轮询一并撤掉
  opens = 0
  c = await loadClient({ url: 'http://127.0.0.1:4100/#d2f-rail=files&d2f-session=s1&d2f-nonce=N2&n=1', rail })
  c.window.fetch = async () => new c.window.Response('{}')
  await until(() => opens >= 2)
  await c.close()
  const left = opens
  await new Promise(r => setTimeout(r, 300))
  assert.equal(opens, left, 'unloading stops the retries')
})

await it('bridge web module: lands once the conversation shows up; busy session lists do not push the fallback back', async () => {
  const { window, state, notify, close } = await loadClient()
  // 列表里已经有这一场：马上落过去，并把 # 那段从地址里拿掉
  state.byId = { s1: {} }
  window.location.hash = '#d2f-session=s1&n=1'
  await until(() => state.opened.length === 1)
  assert.equal(state.opened[0], 's1')
  assert.equal(window.location.hash, '')
  // 列表还没有这一场：别的会话一直在更新，也在约 4 秒时直接开（不被一次次往后推）
  window.location.hash = '#d2f-session=s2&n=2'
  const t0 = Date.now()
  const noise = setInterval(notify, 300)
  try { await until(() => state.opened.length === 2, 7000) } finally { clearInterval(noise) }
  assert.equal(state.opened[1], 's2')
  assert.ok(Date.now() - t0 < 5500, `fallback fired after ${Date.now() - t0} ms`)
  await tick(3300)
  assert.equal(state.opened.length, 2, 'a landing that stuck is not opened again')
  await close()
})

await it('bridge web module: when DSH restores its last session over the landing, it opens the landing again; a session the user picks is left alone', async () => {
  const { window, state, setCurrent, close } = await loadClient({ saved: 'A' })
  state.byId = { A: {}, B: {}, C: {} }
  // DSH 启动时把存着的 A 恢复出来，晚于落点
  window.location.hash = '#d2f-session=B&n=1'
  await until(() => state.opened.length === 1)
  setCurrent('A')
  await until(() => state.opened.length === 2, 2000)
  assert.equal(state.opened[1], 'B')
  assert.equal(JSON.parse(window.localStorage.getItem('dsh.sessions.current')).sessionId, 'B')
  // 落上之后用户自己点到 C：不再拉回 B
  window.location.hash = '#d2f-session=B&n=2'
  await until(() => state.opened.length === 3)
  setCurrent('C')
  await tick(3300)
  assert.equal(state.opened.length, 3)
  assert.equal(JSON.parse(window.localStorage.getItem('dsh.sessions.current')).sessionId, 'C')
  await close()
})

await it('bridge web module: after the landing stuck, the user going back to the earlier session is not pulled back; two quick landings keep the startup baseline', async () => {
  // 落上 B 之后用户自己点回 A（正是载入时那场）：不拉回 B
  const one = await loadClient({ saved: 'A' })
  one.state.byId = { A: {}, B: {} }
  one.window.location.hash = '#d2f-session=B&n=1'
  await until(() => one.state.opened.length === 1)
  await tick(800)
  one.setCurrent('A')
  await tick(2800)
  assert.equal(one.state.opened.length, 1)
  await one.close()
  // 载入后很快连落两次（先 C 再 B），之后 DSH 恢复出 A：仍按载入时的 A 判断，把 B 开回来
  const two = await loadClient({ saved: 'A' })
  two.state.byId = { A: {}, B: {}, C: {} }
  two.window.location.hash = '#d2f-session=C&n=1'
  await until(() => two.state.opened.length === 1)
  two.window.location.hash = '#d2f-session=B&n=2'
  await until(() => two.state.opened.length === 2)
  two.setCurrent('A')
  await until(() => two.state.opened.length === 3, 2000)
  assert.equal(two.state.opened[2], 'B')
  await two.close()
})

await it('the workbench lands on the held conversation: on first mount through the address, when already open by changing only the # part', async () => {
  const routes = {
    '/status': () => status(),
    'POST /workbench': { url: 'http://127.0.0.1:4100/?token=abc', base: 'http://127.0.0.1:4100' },
    'POST /appearance': { ok: true },
    '/reviews': { reviews: [] },
    'POST /hold': () => ({ ok: true, engineSessionId: 'dsh-sess/1', state: 'open' }),
  }
  const { reg, calls } = setup({ withSurface: true, routes })
  // 工作台还没开：落点跟着第一次挂载的地址走
  reg.harness.sessionActions[0].run({ sessionId: 's1' })
  await until(() => calls.some(c => c.openView === 'workbench'))
  const el = document.createElement('div')
  const dispose = reg.views.workbench.mount(el)
  const surface = await until(() => el.querySelector('.surface'), 6000)
  assert.equal(surface.dataset.url, 'http://127.0.0.1:4100/?token=abc#d2f-session=dsh-sess%2F1&n=1')
  // 已经开着：只交给宿主 # 那段（宿主照页面此刻的地址换，登录后页面去掉了 ?token 也不整页重载），不重新挂载
  reg.harness.sessionActions[0].run({ sessionId: 's1' })
  await until(() => reg.surfaces[0].navigated.length === 1)
  assert.equal(reg.surfaces[0].navigated[0], '#d2f-session=dsh-sess%2F1&n=2')
  assert.equal(reg.surfaces.length, 1)
  // 没有落点的普通打开：地址里不带 #
  dispose()
  const el2 = document.createElement('div')
  const dispose2 = reg.views.workbench.mount(el2)
  const plain = await until(() => el2.querySelector('.surface'), 6000)
  assert.equal(plain.dataset.url, 'http://127.0.0.1:4100/?token=abc')
  dispose2()
})

await it('runtime page: versions, DSH folder, no install box (installs happen in the workbench), plugin list with uninstall; old hosts are told chats are not connected', async () => {
  const { reg, calls } = setup({ routes: {
    '/status': status({ runtime: { installed: true, installedVersions: ['0.3.0-rc.4'], previous: null }, fusion: { ...status().fusion, resident: false } }),
    '/plugins': { plugins: [{ name: 'dsh-genui', version: '0.3.3', enabled: true }] }, '/logs': { lines: ['a'], sidecar: ['dsh web: http://127.0.0.1:1/?token=<redacted>'] },
    'POST /plugins/remove': { status: 'removed', name: 'dsh-genui' } } })
  const el = document.createElement('div')
  const dispose = reg.settings.manage.mount(el)
  await until(() => el.textContent.includes('dsh-genui'))
  assert.match(el.textContent, /\/home\/u\/\.dsh/)
  assert.match(el.textContent, /这个插件版本验过 0\.3\.0-rc\.4/)
  assert.match(el.textContent, /还不能让 DSH 的对话连这个常驻的 DSH/)
  assert.equal(el.querySelector('input'), null)
  const back = [...el.querySelectorAll('button')].find(b => b.textContent === '先退回上一版 DSH')
  assert.equal(back.disabled, true)
  ;[...el.querySelectorAll('button')].find(b => b.textContent === '卸载').click()
  await until(() => calls.some(c => c.path === '/plugins/remove' && c.body?.name === 'dsh-genui'))
  dispose()
})

await it('English UI: workbench card and harness labels switch with the host language', async () => {
  const { reg } = setup({ locale: 'en', routes: { '/status': status({ runtime: { installed: false }, sidecar: { state: 'stopped' } }), '/plugins': { plugins: [] } } })
  const el = document.createElement('div')
  const dispose = reg.views.workbench.mount(el)
  await until(() => el.textContent.includes('Download and start'))
  assert.ok(!/[㐀-鿿]/.test(el.textContent.replace(/<[^>]+>/g, '')))
  const rows = await reg.harness.rows({ agentSlug: 'a' })
  assert.equal(rows[0].text.en, 'Not downloaded yet')
  dispose()
})

await it('add-on catalogs: the whole list goes to the engine; "complete" only after Forsion has settled; other windows and hosts without the point stay silent', async () => {
  const realInterval = globalThis.setInterval, realNow = Date.now
  let now = 1_000_000, poll = null
  globalThis.setInterval = (fn, ms) => { if (ms === 3000) { poll = fn; return 7 } return realInterval(fn, ms) }
  Date.now = () => now
  try {
    let items = [], restart = true
    const point = () => ({ items: () => items })
    const ext = { collection: name => { assert.equal(name, 'plugin-indexes'); return point() } }
    const step = async ms => { now += ms; poll(); await tick() }
    const make = opts => setup({ ext, routes: { 'POST /indexes': () => ({ needsRestart: restart }) }, ...opts })
    const { calls, reg, dispose } = make()
    const sent = () => calls.filter(c => c.path === '/indexes').map(c => [c.body.items.map(i => i.value.url), c.body.complete])
    await tick()
    assert.deepEqual(sent(), [], 'nothing registered yet is not "withdrawn"')
    items = [{ addonId: 'cat', id: 'main', value: { url: 'https://a.example/i.json', extra: 1 } }]
    await step(3000); await step(3000)
    assert.deepEqual(sent(), [[['https://a.example/i.json'], false]])
    assert.deepEqual([reg.notes.length, reg.refreshed], [1, 1])
    await step(60_000)
    assert.deepEqual(sent().at(-1), [['https://a.example/i.json'], true])
    items = [] // 拓展更新：先撤后加，几秒内就回来
    await step(3000)
    assert.deepEqual(sent().at(-1), [['https://a.example/i.json'], true], 'a short gap is not reported')
    items = [{ addonId: 'cat', id: 'main', value: { url: 'https://a.example/i.json' } }]
    await step(3000)
    items = []
    await step(3000); await step(12_000)
    assert.deepEqual(sent().at(-1), [[], true])
    assert.equal(reg.notes.length, 1, 'the notice is shown once')
    let cleared = null
    const realClear = globalThis.clearInterval
    globalThis.clearInterval = id => { cleared = id }
    dispose(); globalThis.clearInterval = realClear
    assert.equal(cleared, 7)

    items = [{ addonId: 'cat', id: 'main', value: { url: 'https://a.example/i.json' } }]
    poll = null
    assert.deepEqual([make({ url: 'http://localhost/?window=w2' }).calls.length, poll], [0, null], 'a popped-out window')
    assert.deepEqual([make({ ext: { collection: () => () => {} } }).calls.length, poll], [0, null], 'the host has add-on points switched off')
    assert.deepEqual([make({ ext: null }).calls.length, poll], [0, null], 'an older host')
  } finally { globalThis.setInterval = realInterval; Date.now = realNow }
})

await it('Harness card: a waiting catalog asks for Restart DSH; Discover turned off and an unreadable record are said on the plugins row', async () => {
  const rows = async indexes => (await setup({ routes: { '/status': status({ indexes }), '/plugins': { plugins: [] } } }).reg.harness.rows({ agentSlug: 'a' }))
  assert.match((await rows({ needsRestart: true }))[0].hint.zh, /点「重启 DSH」.*中断正在跑的 DSH 对话/)
  assert.equal((await rows({ count: 1 }))[0].hint, undefined)
  assert.match((await rows({ discoverOff: true }))[2].hint.zh, /「发现」页关着/)
  assert.match((await rows({ error: 'cannot read x' }))[2].hint.en, /could not be read.*cannot read x/)
})

console.log(`check-renderer: ${n} passed`)
