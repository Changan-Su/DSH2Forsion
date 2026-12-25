// 桥在真 DSH 里读和调的那几样，逐项核（不调模型、不碰网页，一分钟内）：
//   第三方工具和提示词分节挑得准（DSH 自带的一个都不混进来）→ 在指定目录里真执行一次工具、DSH 侧留下轮次和审批记录 →
//   MCP 目录 → 用户 DSH 目录里的技能 → 主题 / 语言写得进 DSH 的设置。
// 这几样靠的是 DSH 进程内的结构（tools、systemPrompt、skills、settings、agents），升版时最容易悄悄变成「读出来是空的」。
//
//   DSH2FORSION_ROOT=<已装好运行时的根目录：node/ 与 runtime/> [DSH2FORSION_MANIFEST=<清单>] node tests/check-bridge-live.mjs
//
// 全部在仓库 .tmp/ 下的全新目录里；只装测试自己的 fixture 插件，不跑第三方代码。
import assert from 'node:assert/strict'
import { mkdir, readFile, realpath, symlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = join(dirname(fileURLToPath(import.meta.url)), '..')
const sourceRoot = process.env.DSH2FORSION_ROOT
if (!sourceRoot) { console.error('set DSH2FORSION_ROOT to a data root with node/ and runtime/'); process.exit(2) }
const scratch = resolve(repo, '.tmp', `bridge-live-${new Date().toISOString().replace(/[:.]/g, '-')}`)
const dataDir = join(scratch, 'data')
for (const d of ['home', 'dsh/skills/hello-fixture', 'xc', 'xd', 'xs', 'tmp', 'ws', 'data']) await mkdir(join(scratch, d), { recursive: true })
for (const sub of ['node', 'runtime']) await symlink(join(resolve(sourceRoot), sub), join(dataDir, sub), process.platform === 'win32' ? 'junction' : 'dir')
Object.assign(process.env, {
  HOME: join(scratch, 'home'), USERPROFILE: join(scratch, 'home'), DSH_HOME: join(scratch, 'dsh'), XDG_CACHE_HOME: join(scratch, 'xc'), XDG_DATA_HOME: join(scratch, 'xd'),
  XDG_STATE_HOME: join(scratch, 'xs'), TMPDIR: join(scratch, 'tmp'), DSH_TELEMETRY_DISABLED: '1',
})
const { layout, resolveDshHome } = await import('../src/engine/layout.mjs')
assert.ok(resolveDshHome(process.env).startsWith(scratch) && !resolveDshHome(process.env).startsWith(join(homedir(), '.dsh')), 'DSH_HOME must point into the test folder')
const { DSH_VERSION, PROFILE } = await import('../src/engine/constants.mjs')
const { ensureFusedProfile } = await import('../src/engine/fusion.mjs')
const { dsh, ensureBridge } = await import('../src/engine/profile.mjs')
const { Sidecar } = await import('../src/engine/sidecar.mjs')
const { ToolBridge } = await import('../src/engine/tools.mjs')
const { useManifest } = await import('./use-manifest.mjs')
console.log(`test data: ${scratch}`)
const version = await useManifest(dataDir) ?? DSH_VERSION

let n = 0
const it = async (name, fn) => { const t0 = Date.now(); await fn(); n++; console.log(`ok ${n} ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`) }
const paths = layout(dataDir, process.platform, { dshHome: join(scratch, 'dsh'), dshVersion: version })
await writeFile(join(scratch, 'dsh/skills/hello-fixture/SKILL.md'), '---\nname: hello-fixture\ndescription: Test skill\n---\n\nSay hello.\n')
await ensureFusedProfile(paths)
await ensureBridge(paths, paths.home, join(repo, 'src/dsh-bridge'))
const add = await dsh(paths, paths.home, ['plugin', '--profile', PROFILE, 'add', '--ignore-scripts', `file:${join(repo, 'tests/fixtures/fixture-tool')}`])
assert.equal(add.code, 0, add.out.slice(-800))
const sidecar = new Sidecar(paths, { cwd: join(scratch, 'ws') })
const ws = await realpath(join(scratch, 'ws'))
const baseline = JSON.parse(await readFile(join(repo, 'compat', `baseline-${DSH_VERSION}.json`), 'utf8'))
const logs = []
const tools = new ToolBridge({ sidecar, baseline: () => baseline, log: l => logs.push(l), enabled: () => true })
try {
  await sidecar.start()
  await it(`DSH ${version}: only the third-party tool and prompt section are picked out`, async () => {
    await tools.refresh()
    assert.deepEqual(logs, [])
    const names = tools.schemas.map(t => t.name)
    // 基线是钉的那版的；别的版本自带的工具可能多几个，只核第三方那个在、常用的内置工具没混进来
    if (version === DSH_VERSION) assert.deepEqual(names, ['fixture_echo'])
    else assert.ok(names.includes('fixture_echo') && !names.some(name => ['read', 'write', 'edit', 'bash'].includes(name)), names.join(', '))
    assert.equal(tools.schemas.find(t => t.name === 'fixture_echo').parameters.type, 'object')
    const sections = tools.sections.map(s => s.name)
    if (version === DSH_VERSION) assert.deepEqual(sections, ['dsh2forsion-fixture'])
    else assert.ok(sections.includes('dsh2forsion-fixture'), sections.join(', '))
    assert.match(tools.promptSection(), /fixture ping/)
  })
  await it('a tool runs in the given folder, inside a DSH turn with its approval on record', async () => {
    const ctx = { cwd: ws, userId: 'u1', sessionId: 's1' }
    assert.equal(await tools.execute('fixture_echo', { text: 'pong' }, ctx), `echo: pong (cwd ${ws})`)
    assert.equal(await tools.execute('fixture_echo', { text: 'pong' }, { cwd: ws }), `echo: pong (cwd ${ws})`, 'without a session: one agent per folder')
    const events = JSON.parse(await tools.execute('fixture_echo', { text: 'audit' }, ctx)).map(e => e.type)
    assert.ok(events.includes('turn/start') && events.includes('turn/end') && events.includes('approval/decided'), events.join(', '))
  })
  await it('MCP catalog, skills, theme and language', async () => {
    const catalog = JSON.parse(await tools.catalog({ cwd: ws, userId: 'u1', sessionId: 's1' }))
    assert.deepEqual([Array.isArray(catalog.tools), Array.isArray(catalog.sections), catalog.scope], [true, true, 'agent'])
    const { skills } = await sidecar.bridge('/skills', { signal: AbortSignal.timeout(60_000) }) // 第一次要读完 DSH 自带的全部技能
    assert.deepEqual(skills.map(s => [s.id, s.description, s.content.trim()]), [['hello-fixture', 'Test skill', 'Say hello.']])
    assert.deepEqual(await sidecar.bridge('/appearance', { method: 'POST', body: JSON.stringify({ theme: 'dark', locale: 'en' }) }), { ok: true, theme: 'dark', locale: 'en' })
  })
} catch (error) {
  console.error(error)
  console.error(sidecar.lines.slice(-15).join('\n'))
  process.exitCode = 1
} finally {
  await sidecar.stop(2000)
}
console.log(`check-bridge-live: ${n} passed`)
