// 生成 DSH 插件目录。三步分开，跑第三方代码的那一步拿不到写仓库的权限（.github/workflows/market.yml 里是分开的任务）：
//
//   node market/build.mjs plan <plan.json> [--all]          读 npm，给每个候选挑版本；上次收下、什么都没变的不再体检（--all 全部重来）
//   node market/build.mjs review <plan.json> <out.json> [--shard 1/4] [--only a,b]
//                                                           装运行时，对每个要体检的插件跑 DSH2Forsion 的装前体检，再打开一次 DSH 的网页
//   node market/build.mjs assemble <plan.json> <out.json…>  并进 market/state.json，写 market/index.json 和 market/LIST.md
//   node market/build.mjs render [--check]                  只按 picks.json 和 state.json 重写后两个文件（改了文案时用）；--check 只比对，不写
//
// ⚠️ review 会运行第三方插件的代码。全部在 .tmp/market-<时刻>/ 里，HOME、DSH_HOME、XDG、TMPDIR 都指进去，子进程的环境走白名单，
// 但不是沙箱：只在 GitHub Actions 的一次性机器上跑，要在自己电脑上跑得显式带 DSH2FORSION_MARKET_LOCAL=1。
// 读不到上一份、来源读不全、结果少掉太多：不写，退出码 1，上一份原样留着。
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, symlink, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DSH_VERSION } from '../src/engine/constants.mjs'
import { buildIndex, checkAccepted, judge, mergeOne, pickVersion, renderList, writeRefusal } from './lib.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const repo = join(here, '..')
const REGISTRY = 'https://registry.npmjs.org'
const PAGE_MS = 45_000
const [mode, ...rest] = process.argv.slice(2)
const flag = name => { const i = rest.indexOf(`--${name}`); return i < 0 ? null : rest[i + 1] ?? '' }
const files = rest.filter((x, i) => !x.startsWith('--') && !['--shard', '--only'].includes(rest[i - 1]))
const readJson = async file => JSON.parse(await readFile(file, 'utf8'))
const picks = await readJson(join(here, 'picks.json'))
const stateFile = join(here, 'state.json')
// 第一次生成时没有这个文件；有却读不懂就报错停下，不当成「上一份是空的」
const state = existsSync(stateFile) ? await readJson(stateFile) : { dsh: DSH_VERSION, records: {} }
const save = async (file, text) => { await writeFile(`${file}.tmp`, text); await rename(`${file}.tmp`, file) }

if (mode === 'plan') await plan(files[0])
else if (mode === 'review') await review(files[0], files[1])
else if (mode === 'assemble') await assemble(files[0], files.slice(1))
else if (mode === 'render') await render()
else { console.error('usage: build.mjs plan <plan.json> | review <plan.json> <out.json> | assemble <plan.json> <out.json…> | render [--check]'); process.exit(2) }

/** 由 picks.json 和 state.json 算出来的两个文件：[路径, 内容]。 */
function rendered(s) {
  return [[join(here, 'index.json'), JSON.stringify(buildIndex(picks, s.records), null, 1) + '\n'], [join(here, 'LIST.md'), renderList(picks, s)]]
}

async function render() {
  for (const [file, text] of rendered(state)) {
    if (!rest.includes('--check')) await save(file, text)
    else if (await readFile(file, 'utf8') !== text) throw new Error(`${file} does not match picks.json and state.json: run node market/build.mjs render`)
  }
}

async function packument(name) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(`${REGISTRY}/${name.replace('/', '%2f')}`, { signal: AbortSignal.timeout(30_000) })
      if (res.status === 404) return { 'dist-tags': {}, versions: {} }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.json()
    } catch (error) {
      if (i >= 3) throw error
      await new Promise(r => setTimeout(r, 2000 * (i + 1)))
    }
  }
}

async function plan(out) {
  const now = Date.now(), plans = {}, changed = []
  const queue = picks.picks.map(p => p.name)
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let name; (name = queue.shift());) {
      try {
        const pack = await packument(name), last = state.records[name]?.accepted
        plans[name] = pickVersion(pack, DSH_VERSION, now)
        const was = last ? checkAccepted(last, pack) : 'ok'
        if (was === 'changed') changed.push(`${name}@${last.version}`)
        if (was === 'gone') plans[name].gone = true
      }
      catch (error) { console.error(`${name}: ${error.message}`); plans[name] = null }
    }
  }))
  if (changed.length) throw new Error(`these records in state.json do not match npm: ${changed.join(', ')}`)
  const unread = Object.values(plans).filter(p => !p).length
  if (unread > picks.picks.length * 0.2) throw new Error(`npm: ${unread} of ${picks.picks.length} packages could not be read; nothing written`)
  for (const [name, p] of Object.entries(plans)) {
    const last = state.records[name]?.accepted
    if (!p || p.reason || !last || last.version !== p.version) continue
    if (last.dsh === DSH_VERSION && !rest.includes('--all')) p.unchanged = true
  }
  await writeFile(out, JSON.stringify({ dsh: DSH_VERSION, at: new Date(now).toISOString(), plans }, null, 1) + '\n')
  const all = Object.values(plans)
  console.log(`${all.filter(p => p && !p.reason && !p.unchanged).length} to review, ${all.filter(p => p?.unchanged).length} unchanged, ${all.filter(p => p?.reason).length} without a usable version, ${unread} unread`)
}

async function review(planFile, out) {
  if (process.env.GITHUB_ACTIONS !== 'true' && process.env.DSH2FORSION_MARKET_LOCAL !== '1') throw new Error('this runs third-party plugin code; it is meant for GitHub Actions (set DSH2FORSION_MARKET_LOCAL=1 to run it here)')
  const planned = await readJson(planFile)
  if (planned.dsh !== DSH_VERSION) throw new Error(`the plan is for DSH ${planned.dsh}, this checkout pins ${DSH_VERSION}`)
  const only = flag('only')?.split(',')
  const [part, parts] = (flag('shard') ?? '1/1').split('/').map(Number)
  const names = picks.picks.map(p => p.name).filter(n => planned.plans[n]?.version && !planned.plans[n].unchanged && (!only || only.includes(n))).filter((_, i) => i % parts === part - 1)
  if (!names.length) { await writeFile(out, JSON.stringify({ dsh: DSH_VERSION, results: {} }) + '\n'); return console.log('nothing to review in this part') }
  const work = join(repo, '.tmp', `market-${new Date().toISOString().replace(/[:.]/g, '-')}`)
  for (const d of ['home', 'dsh', 'xc', 'xd', 'xs', 'tmp', 'ws', 'data', 'page']) await mkdir(join(work, d), { recursive: true })
  const chrome = process.env.CHROME_EXE || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
  if (!chrome) throw new Error('needs Google Chrome to open the DSH page (or set CHROME_EXE)')
  const browserEnv = { ...process.env } // 浏览器用系统的临时目录：套接字路径超过一百来个字符 Chrome 起不来
  Object.assign(process.env, {
    HOME: join(work, 'home'), USERPROFILE: join(work, 'home'), DSH_HOME: join(work, 'dsh'), XDG_CACHE_HOME: join(work, 'xc'), XDG_DATA_HOME: join(work, 'xd'),
    XDG_STATE_HOME: join(work, 'xs'), TMPDIR: join(work, 'tmp'), DSH_TELEMETRY_DISABLED: '1',
  })
  const { layout, resolveDshHome } = await import('../src/engine/layout.mjs')
  if (!resolveDshHome(process.env).startsWith(work)) throw new Error('DSH_HOME must point into the work folder')
  const { PROFILE } = await import('../src/engine/constants.mjs')
  const { installRuntime } = await import('../src/engine/runtime.mjs')
  const { ensureFusedProfile } = await import('../src/engine/fusion.mjs')
  const { copyProfileTo, dsh, ensureBridge } = await import('../src/engine/profile.mjs')
  const { PluginManager } = await import('../src/engine/plugins.mjs')
  const { Sidecar } = await import('../src/engine/sidecar.mjs')
  const { chromium } = await import('playwright-core')
  const bridgeDir = join(repo, 'plugin/tangu-plugins/dsh2forsion/dsh-bridge')
  const paths = layout(join(work, 'data'), process.platform, { dshHome: join(work, 'dsh'), dshVersion: DSH_VERSION })
  const root = process.env.DSH2FORSION_ROOT
  if (root) for (const sub of ['node', 'runtime']) await symlink(join(resolve(root), sub), join(work, 'data', sub), 'dir')
  else await installRuntime(paths, { source: 'official', log: () => {} })
  await ensureFusedProfile(paths)
  await ensureBridge(paths, paths.home, bridgeDir)
  const main = new Sidecar(paths, { cwd: join(work, 'ws') }) // 不启动：体检只要它的组合目录
  const plugins = new PluginManager(paths, { main, bridgeDir, netHook: join(bridgeDir, 'trial-net-hook.mjs'), known: () => ({}), log: () => {}, restart: async () => {} })
  const browser = await chromium.launch({ executablePath: chrome, headless: true, env: browserEnv })

  /**
   * 装上以后真起一次，用无头浏览器打开 DSH 的网页。启动页自己收掉、按钮不少于什么都没装时的一半（need）= 打得开；
   * 「Failed to load plugins」、一直停在启动页、收掉以后没画出界面 = 打不开。
   */
  const openPage = async (spec, need = 1) => {
    const home = join(work, 'page', 'home')
    execFileSync('rm', ['-rf', home])
    await copyProfileTo(paths.home, home)
    if (spec) {
      const add = await dsh(paths, home, ['plugin', '--profile', PROFILE, 'add', '--ignore-scripts', spec])
      if (add.code !== 0) return { state: 'unknown', detail: 'the second install failed' }
    } else await dsh(paths, home, ['plugin', '--profile', PROFILE, 'install', '--ignore-scripts'])
    const sidecar = new Sidecar(paths, { home, cwd: join(work, 'ws') })
    const context = await browser.newContext()
    try {
      await sidecar.start()
      const page = await context.newPage()
      await page.goto(sidecar.spaceUrl(), { waitUntil: 'domcontentloaded', timeout: PAGE_MS })
      const end = Date.now() + PAGE_MS
      let seen = false, last = null
      while (Date.now() < end) {
        const s = await page.evaluate(() => ({ boot: Boolean(document.querySelector('[data-dsh-boot]')), text: document.querySelector('[data-dsh-boot]')?.innerText ?? '', buttons: document.querySelectorAll('button').length, body: document.body.innerText.replace(/\s+/g, ' ').trim().slice(0, 160) })).catch(() => null)
        if (s?.boot) seen = true
        if (s) last = s
        if (s && /Failed to load plugins/.test(s.text)) return { state: 'failed', detail: s.text.replace(/\s+/g, ' ').trim().slice(0, 200) }
        if (s && !s.boot && s.buttons >= need) return { state: 'ok', detail: '', buttons: s.buttons }
        await new Promise(r => setTimeout(r, 300))
      }
      if (last && !last.boot && last.body) return { state: 'failed', detail: `the interface did not come up: ${last.body}` }
      return { state: seen ? 'failed' : 'unknown', detail: seen ? `the start page was still up after ${PAGE_MS / 1000}s` : 'the page never showed anything' }
    } catch (error) { return { state: 'unknown', detail: String(error.message).replace(/token=[^\s&"']+/g, 'token=<redacted>').slice(0, 200) } }
    finally { await context.close().catch(() => {}); await sidecar.stop(2000) }
  }

  const results = {}
  try {
    // 先看什么都不装时打得开，打不开就是这台机器或这一版 DSH 的问题，后面的结果都不能信
    const control = await openPage(null)
    if (control.state !== 'ok') throw new Error(`the DSH page does not open even without any plugin: ${control.detail}`)
    const need = Math.ceil(control.buttons / 2)
    console.log(`the page without plugins has ${control.buttons} buttons`)
    for (const name of names) {
      const spec = `${name}@${planned.plans[name].version}`, t0 = Date.now()
      let report = null, page = null, judged = null
      for (let i = 0; i < 2; i++) { // 没测成的再来一次
        report = await plugins.review(spec).catch(error => ({ verdict: 'failed', reasons: [error.message] }))
        page = report.verdict === 'ok' ? await openPage(spec, need) : null
        judged = judge(report, page)
        if (judged.ok || judged.certain) break
      }
      results[name] = { judged, measured: { at: new Date().toISOString(), tools: report.tools ?? [], promptChars: report.promptChars ?? 0, hosts: report.hosts ?? [], builds: (report.builds ?? []).map(b => b.key) } }
      console.log(`${judged.ok ? 'ok  ' : judged.certain ? 'NO  ' : '??  '} ${spec} ${judged.ok ? `${report.tools.length} tools, +${report.promptChars} chars, ${report.hosts.length} hosts` : judged.reason} (${Math.round((Date.now() - t0) / 1000)}s)`)
      await writeFile(out, JSON.stringify({ dsh: DSH_VERSION, results }, null, 1) + '\n')
    }
  } finally { await browser.close().catch(() => {}) }
  await writeFile(out, JSON.stringify({ dsh: DSH_VERSION, results }, null, 1) + '\n')
}

async function assemble(planFile, outs) {
  const planned = await readJson(planFile)
  const results = {}
  for (const file of outs) {
    const r = await readJson(file)
    if (r.dsh !== planned.dsh) throw new Error(`${file} was reviewed on DSH ${r.dsh}, the plan is for ${planned.dsh}`)
    Object.assign(results, r.results)
  }
  const records = {}
  for (const { name } of picks.picks) {
    const p = planned.plans[name]
    // 没变的不动；体检没轮到（那一片没跑完）的也不动
    records[name] = p?.unchanged ? { accepted: state.records[name].accepted, left: null } : mergeOne(state.records[name], p, results[name], planned.dsh)
  }
  const next = { dsh: planned.dsh, records }
  const count = s => Object.values(s.records).filter(r => r.accepted).length
  const refusal = writeRefusal(count(state), count(next))
  if (refusal) throw new Error(`catalog not written: ${refusal}`)
  await save(stateFile, JSON.stringify(next, null, 1) + '\n')
  for (const [file, text] of rendered(next)) await save(file, text)
  console.log(`catalog: ${count(next)} plugins (was ${count(state)})`)
}
