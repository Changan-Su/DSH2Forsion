// 拓展登记插件目录，在真 DSH 上走一遍（不调模型、不碰网页、不装第三方插件，一分钟内）：
//   登记 → 只提示要重启，不动正在跑的 DSH → 重启后「发现」页开着、地址在、DSH 自己读得出目录 → 用户自己加一个地址、装的东西都不受影响 →
//   拓展走了只撤它那条 → 用户关掉「发现」页，之后不再替他打开 → 顶层的 cordis.patch.yml 从头到尾没动。
//
//   DSH2FORSION_ROOT=<已装好运行时的根目录：node/ 与 runtime/> node tests/check-indexes-live.mjs
import assert from 'node:assert/strict'
import { mkdir, readFile, symlink, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = join(dirname(fileURLToPath(import.meta.url)), '..')
const sourceRoot = process.env.DSH2FORSION_ROOT
if (!sourceRoot) { console.error('set DSH2FORSION_ROOT to a data root with node/ and runtime/'); process.exit(2) }
const scratch = resolve(repo, '.tmp', `indexes-live-${new Date().toISOString().replace(/[:.]/g, '-')}`)
for (const d of ['home', 'dsh', 'xc', 'xd', 'xs', 'tmp', 'ws', 'data']) await mkdir(join(scratch, d), { recursive: true })
for (const sub of ['node', 'runtime']) await symlink(join(resolve(sourceRoot), sub), join(scratch, 'data', sub), process.platform === 'win32' ? 'junction' : 'dir')
Object.assign(process.env, {
  HOME: join(scratch, 'home'), USERPROFILE: join(scratch, 'home'), DSH_HOME: join(scratch, 'dsh'), XDG_CACHE_HOME: join(scratch, 'xc'), XDG_DATA_HOME: join(scratch, 'xd'),
  XDG_STATE_HOME: join(scratch, 'xs'), TMPDIR: join(scratch, 'tmp'), DSH_TELEMETRY_DISABLED: '1',
})
const { layout, resolveDshHome } = await import('../src/engine/layout.mjs')
assert.ok(resolveDshHome(process.env).startsWith(scratch) && !resolveDshHome(process.env).startsWith(join(homedir(), '.dsh')), 'DSH_HOME must point into the test folder')
const { DSH_VERSION, MARKET_BUNDLE } = await import('../src/engine/constants.mjs')
const { ensureFusedProfile } = await import('../src/engine/fusion.mjs')
const { PluginIndexes } = await import('../src/engine/indexes.mjs')
const { ensureBridge } = await import('../src/engine/profile.mjs')
const { Sidecar } = await import('../src/engine/sidecar.mjs')
console.log(`test data: ${scratch}`)

let n = 0
const it = async (name, fn) => { const t0 = Date.now(); await fn(); n++; console.log(`ok ${n} ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`) }
// 仓库里那份目录原样端出来；还没有时用一份最小的
const catalog = await readFile(join(repo, 'market/index.json'), 'utf8').catch(() => JSON.stringify({ format: 1, title: 'T', plugins: [{ name: 'dsh-x', title: 'X', versions: [{ version: '1.0.0', publishTimestamp: 1700000000, source: { type: 'npm' } }] }] }))
const server = createServer((_req, res) => { res.setHeader('content-type', 'application/json'); res.end(catalog) })
await new Promise(r => server.listen(0, '127.0.0.1', r))
const OURS = `http://127.0.0.1:${server.address().port}/index.json`, MINE = `http://127.0.0.1:${server.address().port}/mine.json`

const paths = layout(join(scratch, 'data'), process.platform, { dshHome: join(scratch, 'dsh'), dshVersion: DSH_VERSION })
const homePatch = join(scratch, 'dsh', 'cordis.patch.yml')
await writeFile(homePatch, '[] # mine\n')
await ensureFusedProfile(paths)
await ensureBridge(paths, paths.home, join(repo, 'src/dsh-bridge'))
const sidecar = new Sidecar(paths, { cwd: join(scratch, 'ws') })
const logs = []
const indexes = new PluginIndexes(paths, { sidecar, log: l => logs.push(l) })
const start = async () => { await indexes.beforeStart(); await sidecar.start(); await indexes.afterStart() }
const restart = async () => { await sidecar.stop(2000); await start() }
const listed = async () => (await sidecar.rpc('pluginMarket/listIndexes')).map(x => x.url)
const bundles = async () => JSON.parse(await readFile(join(paths.profileDir, 'package.json'), 'utf8')).dsh.profile.bundles
const item = [{ addonId: 'catalog', id: 'main', value: { url: OURS } }]
try {
  await start()
  await it('registering while DSH runs only asks for a restart; nothing in the profile changes', async () => {
    const before = await bundles()
    const s = await indexes.sync(item, false)
    assert.deepEqual([s.needsRestart, s.count, await bundles()], [true, 0, before])
  })
  await it('after the restart Discover is on, the address is there and DSH can read the catalog', async () => {
    await restart()
    assert.deepEqual([(await bundles()).includes(MARKET_BUNDLE), await listed(), indexes.status().needsRestart], [true, [OURS], false])
    const found = await sidecar.rpc('pluginMarket/search', { url: OURS, query: { sort: { kind: 'index' }, offset: 0, limit: 100 } })
    assert.equal(found.total, JSON.parse(catalog).plugins.length)
    console.log(`   ${found.total} plugins; first: ${found.entries[0].name}`)
  })
  await it('the user adds an address in DSH; it survives a restart next to ours', async () => {
    await sidecar.rpc('pluginMarket/setIndexes', { urls: [OURS, MINE] })
    await restart()
    assert.deepEqual(await listed(), [OURS, MINE])
  })
  await it('the add-on goes: only its address is withdrawn, Discover stays on', async () => {
    await indexes.sync([], true)
    assert.deepEqual([await listed(), (await bundles()).includes(MARKET_BUNDLE)], [[MINE], true])
    await restart()
    assert.deepEqual(await listed(), [MINE])
  })
  await it('Discover switched off in DSH stays off when the add-on comes back', async () => {
    await sidecar.rpc('pluginManager/setBundleEnabled', { name: MARKET_BUNDLE, enabled: false })
    // DSH 收掉那个服务要一小会儿，正好撞上时改不动、会报错：界面半身下一轮再报，这里照做
    for (let i = 0; ; i++) {
      const s = await indexes.sync(item, true).catch(error => { if (i >= 10) throw error; return null })
      if (s?.discoverOff) break
      assert.ok(i < 10, 'the sync settles')
      await new Promise(r => setTimeout(r, 300))
    }
    await restart(); await restart()
    const s = indexes.status()
    assert.deepEqual([(await bundles()).includes(MARKET_BUNDLE), s.discoverOff, s.needsRestart], [false, true, false])
  })
  await it('switched on again by the user: the catalog and the user\'s own address are both there', async () => {
    await sidecar.rpc('pluginManager/setBundleEnabled', { name: MARKET_BUNDLE, enabled: true })
    await restart()
    assert.deepEqual((await listed()).sort(), [OURS, MINE].sort())
    assert.equal(await readFile(homePatch, 'utf8'), '[] # mine\n', 'the patch shared by all profiles is never written')
  })
} catch (error) {
  console.error(error)
  console.error(logs.join('\n'))
  console.error(sidecar.lines.slice(-15).join('\n'))
  process.exitCode = 1
} finally {
  await sidecar.stop(2000)
  server.close()
}
console.log(`check-indexes-live: ${n} passed`)
