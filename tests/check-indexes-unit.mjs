// 拓展登记的插件目录：账本的规则（src/engine/indexes.mjs）和桥怎么改 DSH 的地址表（src/dsh-bridge/indexes.js）。不起 DSH。
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { changeIndexes, readIndexes } from '../src/dsh-bridge/indexes.js'
import { FUSION_BUNDLES, FUSION_MARKER, MARKET_BUNDLE } from '../src/engine/constants.mjs'
import { LEDGER_FILE, PluginIndexes, indexUrl, readItems } from '../src/engine/indexes.mjs'

let n = 0
const it = async (name, fn) => { await fn(); n++; console.log(`ok ${n} ${name}`) }
const scratch = await mkdtemp(join(tmpdir(), 'd2f-indexes-'))
const A = 'https://a.example/index.json', B = 'https://b.example/index.json', MINE = 'https://mine.example/index.json'
const item = (addonId, url, id = 'main') => ({ addonId, id, value: { url } })

/** 一份假的 DSH：组合的 package.json 是真文件；地址表、「发现」页开没开在内存里。 */
async function world({ urls = [], bundle = false } = {}) {
  const root = await mkdtemp(join(scratch, 'w-'))
  const paths = { profileDir: join(root, 'profile'), runtimeDir: join(root, 'runtime') }
  await mkdir(paths.profileDir, { recursive: true })
  await mkdir(join(paths.runtimeDir, 'node_modules', MARKET_BUNDLE), { recursive: true })
  await writeFile(join(paths.runtimeDir, 'node_modules', MARKET_BUNDLE, 'package.json'), '{}')
  await writeFile(join(paths.profileDir, FUSION_MARKER), '{}')
  const pkgFile = join(paths.profileDir, 'package.json')
  const bundles = async next => {
    const pkg = JSON.parse(await readFile(pkgFile, 'utf8').catch(() => '{"dsh":{"profile":{"bundles":[]}}}'))
    if (next) { pkg.dsh.profile.bundles = next; await writeFile(pkgFile, JSON.stringify(pkg)) }
    return pkg.dsh.profile.bundles
  }
  await bundles([...FUSION_BUNDLES, ...(bundle ? [MARKET_BUNDLE] : []), 'user-plugin'])
  const w = { paths, bundles, urls: [...urls], running: false, loaded: false, posts: [], failPost: false }
  const market = () => (w.loaded ? { listIndexes: () => w.urls.map(url => ({ url })), setIndexes: async next => { if (w.failPost) throw new Error('settings failed'); w.urls = [...next] } } : undefined)
  const dshCtx = { get: name => (name === 'pluginMarket' ? market() : undefined) }
  const sidecar = {
    get state() { return w.running ? 'running' : 'stopped' },
    bridge: async (path, init) => { assert.equal(path, '/indexes'); if (!init) return readIndexes(dshCtx); w.posts.push(JSON.parse(init.body)); return changeIndexes(dshCtx, JSON.parse(init.body)) },
  }
  w.make = () => new PluginIndexes(paths, { sidecar, log: () => {} })
  w.engine = w.make()
  w.start = async () => { await w.engine.beforeStart(); w.loaded = (await bundles()).includes(MARKET_BUNDLE); w.running = true; await w.engine.afterStart() }
  w.stop = () => { w.running = false; w.loaded = false }
  w.restart = async () => { w.stop(); await w.start() }
  w.ledger = async () => JSON.parse(await readFile(join(paths.profileDir, LEDGER_FILE), 'utf8'))
  return w
}

try {
  await it('addresses: https JSON in canonical form, http only on this computer', () => {
    assert.deepEqual([A, 'http://127.0.0.1:4100/i.json', 'http://a.example/i.json', 'https://a.example/x#y', 'https://u:p@a.example/x', 'https://A.example/x', 'git+https://a.example/x.git', 'ftp://a/x', 7].map(u => Boolean(indexUrl(u))), [true, true, false, false, false, false, false, false, false])
    const r = readItems([item('x', A), item('y', 'nope'), { addonId: 'z' }])
    assert.deepEqual([[...r.items], r.rejected.length], [[['x/main', A]], 2])
    assert.throws(() => readItems(null), /array/)
  })

  await it('install → restart → the catalog is there → remove the add-on: only its own address goes, Discover stays on', async () => {
    const w = await world({ urls: [] })
    await w.start()
    assert.deepEqual((await w.bundles()).includes(MARKET_BUNDLE), false, 'nothing registered: Discover is not turned on')
    let s = await w.engine.sync([item('cat', A)], false)
    assert.deepEqual([s.needsRestart, s.count, (await w.bundles()).includes(MARKET_BUNDLE)], [true, 0, false], 'while DSH runs only a restart is asked for')
    await w.restart()
    assert.deepEqual([w.urls, w.engine.status().needsRestart, w.engine.status().count], [[A], false, 1])
    assert.deepEqual(await w.bundles(), [...FUSION_BUNDLES, 'user-plugin', MARKET_BUNDLE])
    w.urls.push(MINE) // 用户自己加的
    await w.engine.sync([], true)
    assert.deepEqual([w.urls, (await w.bundles()).includes(MARKET_BUNDLE)], [[MINE], true])
  })

  await it('an address the user already had is never withdrawn', async () => {
    const w = await world({ urls: [MINE, A], bundle: true })
    await w.start()
    await w.engine.sync([item('cat', A)], true)
    assert.deepEqual([w.urls, w.posts.length], [[MINE, A], 0])
    await w.engine.sync([], true)
    assert.deepEqual(w.urls, [MINE, A])
  })

  await it('an address the user removed is not added back; turning the add-on off and on starts over', async () => {
    const w = await world({ bundle: true })
    await w.start()
    await w.engine.sync([item('cat', A)], true)
    w.urls = []
    await w.restart()
    assert.deepEqual([w.urls, w.engine.status().removedByUser], [[], 1])
    await w.engine.sync([], true)
    await w.engine.sync([item('cat', A)], true)
    assert.deepEqual(w.urls, [A])
  })

  await it('Discover turned off by the user is never turned on again, whether we or they had turned it on', async () => {
    for (const bundle of [false, true]) {
      const w = await world({ bundle })
      await w.engine.sync([item('cat', A)], false)
      await w.start()
      assert.deepEqual(w.urls, [A])
      await w.bundles((await w.bundles()).filter(b => b !== MARKET_BUNDLE))
      await w.restart(); await w.restart()
      assert.deepEqual([(await w.bundles()).includes(MARKET_BUNDLE), w.engine.status().discoverOff, w.engine.status().needsRestart], [false, true, false])
      await w.engine.sync([], true); await w.engine.sync([item('cat', A)], true)
      await w.restart()
      assert.equal((await w.bundles()).includes(MARKET_BUNDLE), false, 'reinstalling the add-on does not override it')
      await w.bundles([...await w.bundles(), MARKET_BUNDLE]) // 用户自己又打开了
      await w.restart()
      assert.deepEqual([w.urls, w.engine.status().discoverOff], [[A], false])
    }
  })

  await it('a list that is not complete yet withdraws nothing, and survives an engine restart', async () => {
    const w = await world({ bundle: true })
    await w.start()
    await w.engine.sync([item('cat', A), item('two', B)], true)
    w.engine = w.make()
    await w.restart()
    await w.engine.sync([], false)
    assert.deepEqual(w.urls, [A, B])
    await w.engine.sync([item('two', B)], false)
    assert.deepEqual(w.urls, [A, B])
    await w.engine.sync([item('two', B)], true)
    assert.deepEqual(w.urls, [B])
  })

  await it('withdrawn while DSH is off: taken out on the next start; registered again before that: kept', async () => {
    const w = await world({ bundle: true })
    await w.start(); await w.engine.sync([item('cat', A)], true); w.stop()
    await w.engine.sync([], true)
    assert.deepEqual(w.urls, [A])
    await w.start()
    assert.deepEqual(w.urls, [])
    await w.engine.sync([item('cat', A)], true); w.stop()
    await w.engine.sync([], true); await w.engine.sync([item('cat', A)], true)
    await w.start()
    assert.deepEqual(w.urls, [A])
    await w.engine.sync([], true)
    assert.deepEqual(w.urls, [], 'still ours to withdraw')
  })

  await it('two add-ons with the same address: it goes when the last one goes; a changed address replaces the old one', async () => {
    const w = await world({ bundle: true })
    await w.start()
    await w.engine.sync([item('cat', A), item('two', A)], true)
    assert.deepEqual(w.urls, [A])
    await w.engine.sync([item('two', A)], true)
    assert.deepEqual(w.urls, [A])
    await w.engine.sync([item('two', B)], true)
    assert.deepEqual(w.urls, [B])
    await w.engine.sync([], true)
    assert.deepEqual(w.urls, [])
  })

  await it('an unreadable ledger means "unknown": nothing is added, withdrawn or turned on, and the file is left as it is', async () => {
    const w = await world({ urls: [MINE] })
    const ledger = over => JSON.stringify({ version: 1, entries: {}, withdraw: [], past: [], discover: { seenOn: false, turnedOff: false }, ...over })
    for (const broken of ['', '{"version":9}', '{"version":1,"entries":{"x":1},"withdraw":[],"past":[],"discover":{}}', ledger({ entries: [] }), ledger({ discover: { seenOn: 'yes', turnedOff: false } }),
      ledger({ entries: { 'cat/main': { url: A, state: 'later' } } }), ledger({ entries: { 'cat/main': { url: 'file:///x', state: 'added' } } }), ledger({ withdraw: [MINE, 7] }), ledger({ past: 'x' })]) {
      await writeFile(join(w.paths.profileDir, LEDGER_FILE), broken)
      await w.restart()
      await w.engine.sync([item('cat', A)], true)
      assert.match(w.engine.status().error, /cannot read/)
      assert.deepEqual([w.engine.status().count, w.engine.status().needsRestart], [0, false], 'no numbers from an earlier read')
      assert.deepEqual([w.urls, (await w.bundles()).includes(MARKET_BUNDLE), await readFile(join(w.paths.profileDir, LEDGER_FILE), 'utf8')], [[MINE], false, broken])
    }
  })

  await it('interrupted between the ledger and DSH: the address is still known to be ours', async () => {
    const w = await world({ bundle: true })
    await w.start()
    w.failPost = true
    await assert.rejects(w.engine.sync([item('cat', A)], true), /settings failed/)
    w.failPost = false
    w.urls = [A] // 其实已经写进去了，只是没来得及记
    await w.restart()
    await w.engine.sync([], true)
    assert.deepEqual(w.urls, [])
  })

  await it('after a snapshot is restored: our address comes back, a withdrawn one goes again, neither counts as the user\'s doing', async () => {
    const w = await world({ bundle: true })
    await w.start()
    await w.engine.sync([item('cat', A), item('old', B)], true)
    await w.engine.sync([item('cat', A)], true)
    assert.deepEqual(w.urls, [A])
    w.stop(); w.urls = [B, MINE]
    await w.bundles((await w.bundles()).filter(b => b !== MARKET_BUNDLE)) // 快照是「发现」页打开之前的
    await w.engine.afterRestore()
    await w.start()
    assert.deepEqual([w.urls, (await w.bundles()).includes(MARKET_BUNDLE)], [[MINE, A], true])
  })

  await it('restoring a snapshot respects what the user did just before: Discover they had turned off stays off, an address they added back is theirs', async () => {
    const w = await world({ bundle: true })
    await w.start()
    await w.engine.sync([item('cat', A), item('old', B)], true)
    await w.engine.sync([item('cat', A)], true)
    w.urls.push(B) // 拓展撤掉以后，用户自己又加了同一个地址
    await w.restart()
    await w.bundles((await w.bundles()).filter(b => b !== MARKET_BUNDLE)) // DSH 还开着时在插件页关掉的
    await w.engine.beforeRestore()
    w.stop() // 快照里「发现」页也是关着的
    await w.engine.afterRestore()
    await w.start()
    assert.equal((await w.bundles()).includes(MARKET_BUNDLE), false)
    await w.bundles([...await w.bundles(), MARKET_BUNDLE])
    await w.restart()
    assert.deepEqual(w.urls, [A, B])
    // 一个拓展都不剩时也一样
    await w.engine.sync([], true); await w.engine.sync([item('cat', A)], true); await w.engine.sync([], true)
    w.urls.push(A)
    await w.restart()
    await w.engine.beforeRestore(); w.stop(); await w.engine.afterRestore(); await w.start()
    assert.deepEqual(w.urls, [B, A])
  })

  await it('more entries than the limit: the extra ones are not taken, and nothing is withdrawn on that report', async () => {
    const w = await world({ bundle: true })
    await w.start()
    await w.engine.sync([item('cat', A)], true)
    const many = Array.from({ length: 32 }, (_, i) => item(`x${i}`, B))
    const s = await w.engine.sync([...many, item('cat', A)], true)
    assert.deepEqual([w.urls, s.rejected.length], [[A, B], 1])
  })

  await it('the ledger cannot be written: nothing is sent to DSH and the status keeps the last saved numbers', async () => {
    const w = await world({ bundle: true })
    await w.start()
    await w.engine.sync([item('cat', A)], true)
    await mkdir(join(w.paths.profileDir, `${LEDGER_FILE}.tmp`))
    await assert.rejects(w.engine.sync([item('cat', A), item('two', B)], true), /EISDIR|EPERM|EACCES/)
    assert.deepEqual([w.urls, w.posts.length, w.engine.status().count], [[A], 1, 1])
  })

  await it('names from an add-on are cut to one short line before they reach the log', () => {
    const [line] = readItems([{ addonId: `a\nb${'x'.repeat(500)}`, id: 'i', value: {} }]).rejected
    assert.ok(!/[\n\r]/.test(line) && line.length < 200, line)
  })

  await it('someone else\'s profile is left alone', async () => {
    const w = await world()
    await rm(join(w.paths.profileDir, FUSION_MARKER))
    await w.engine.sync([item('cat', A)], true)
    await assert.rejects(w.ledger(), /ENOENT/)
  })

  await it('bridge: service missing is not an empty list; order and other addresses are kept; a failed read writes nothing', async () => {
    assert.deepEqual(readIndexes({ get: () => undefined }), { available: false, urls: [] })
    assert.deepEqual(await changeIndexes({ get: () => undefined }, { add: [A] }), { available: false, urls: [] })
    let list = [MINE, A, B], writes = 0
    const market = { listIndexes: () => list.map(url => ({ url })), setIndexes: async next => { writes++; list = next } }
    assert.deepEqual((await changeIndexes({ get: () => market }, { add: ['https://c.example/i.json', MINE], remove: [A] })).urls, [MINE, B, 'https://c.example/i.json'])
    await changeIndexes({ get: () => market }, { add: [MINE], remove: [A] })
    assert.equal(writes, 1, 'nothing to change: no write')
    await assert.rejects(changeIndexes({ get: () => ({ ...market, listIndexes: () => { throw new Error('unreadable') } }) }, { add: [A] }), /unreadable/)
    await assert.rejects(changeIndexes({ get: () => market }, { add: A }), /lists/)
    assert.equal(writes, 1)
  })
} finally { await rm(scratch, { recursive: true, force: true }) }
console.log(`check-indexes-unit: ${n} passed`)
