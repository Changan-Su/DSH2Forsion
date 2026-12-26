// 插件目录（DSH 自带「发现」页的自定义插件索引）的登记和撤销：Forsion 里叠在本插件上的拓展经拓展位置 plugin-indexes 交来目录地址，
// 界面半身把整份名单报到这里，这里负责把它们加进 DSH、拓展停用后撤掉。
//
// 不变量：
//  1. 只撤自己加进去的。加之前就在 DSH 里的地址是用户的，拓展走了也不动。
//  2. 用户在 DSH 里删掉的地址不再加回去；用户关掉的「发现」页不再替他打开。拓展停用再启用算重新来过（只对地址，不对「发现」页）。
//  3. 地址只经 DSH 自己的服务改（桥调 pluginMarket.setIndexes），不写 cordis.patch.yml。「发现」页那个 bundle 只在 DSH 没起来时、
//     写进本插件自己那份组合的 package.json。
//  4. 账本读不懂 = 不知道：什么都不加、不撤、不打开，报出来。
//  5. 名单里没有某个拓展 ≠ 它走了：Forsion 刚启动时拓展还没登记完。界面半身说「名单齐了」（complete）才撤。
//  6. 从不自己重启 DSH：要重启才生效时只报 needsRestart，由用户点。
//
// 账本放在组合目录里：组合删了它也跟着没，换一份 DSH 目录就是另一本。
import { existsSync } from 'node:fs'
import { open, readFile, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { FUSION_MARKER, MARKET_BUNDLE } from './constants.mjs'

export const LEDGER_FILE = '.dsh2forsion-indexes.json'
const MAX_ITEMS = 32
const MAX_PAST = 64
const LIVE_WAIT_MS = 10_000

const STATES = ['pending', 'adding', 'added', 'present', 'removed']

export const emptyLedger = () => ({ version: 1, entries: {}, withdraw: [], past: [], discover: { seenOn: false, turnedOff: false } })

/**
 * 登记项里的地址认不认：https 的 JSON 地址，写法就是标准写法（DSH 存下的和这里记的要一字不差才对得上）。
 * 本机地址可以用 http（自己搭目录、测试）。
 */
export function indexUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return null
  try {
    const u = new URL(value)
    const local = u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname)
    return (u.protocol === 'https:' || local) && u.href === value && !u.username && !u.password && !u.hash ? value : null
  } catch { return null }
}

/** 进日志的名字：拓展写什么都有可能，只留一行、不超过 64 个字。 */
const label = value => String(value ?? '?').replace(/[\x00-\x1f\x7f]/g, ' ').slice(0, 64)

/** 界面半身报来的名单 → Map<键, 地址>。写得不对的那几条丢掉、说明原因，不连累别的。 */
export function readItems(items) {
  if (!Array.isArray(items)) throw new Error('items must be an array')
  const out = new Map(), rejected = []
  for (const item of items.slice(0, MAX_ITEMS)) {
    const url = indexUrl(item?.value?.url)
    if (typeof item?.addonId !== 'string' || !item.addonId || typeof item.id !== 'string' || !item.id || !url) { rejected.push(`${label(item?.addonId)}/${label(item?.id)}: needs an id and a plain https address (http only on this computer)`); continue }
    out.set(`${item.addonId}/${item.id}`, url)
  }
  if (items.length > MAX_ITEMS) rejected.push(`only the first ${MAX_ITEMS} entries are used`)
  return { items: out, rejected }
}

/** 一条登记走了：我们加进去的才撤；别的登记还要同一个地址就转给它。 */
function drop(ledger, key) {
  const { url, state } = ledger.entries[key]
  delete ledger.entries[key]
  if (state !== 'added' && state !== 'adding') return
  const heir = Object.values(ledger.entries).find(e => e.url === url && e.state !== 'removed')
  if (heir) heir.state = state
  else if (!ledger.withdraw.includes(url)) ledger.withdraw.push(url)
}

/** 名单并进账本（纯函数，返回新账本）。complete=false：只加不撤。 */
export function applyItems(before, items, complete) {
  const ledger = structuredClone(before)
  for (const [key, url] of items) {
    const old = ledger.entries[key]
    if (old?.url === url) continue
    if (old) drop(ledger, key)
    // 还没来得及从 DSH 里撤掉就又登记了：DSH 里要是有，那条是我们加的，不是用户的
    const back = ledger.withdraw.includes(url)
    if (back) ledger.withdraw = ledger.withdraw.filter(u => u !== url)
    ledger.entries[key] = { url, state: back ? 'adding' : 'pending' }
  }
  if (complete) for (const key of Object.keys(ledger.entries)) if (!items.has(key)) drop(ledger, key)
  return ledger
}

/**
 * 对着 DSH 此刻的地址表算要加什么、撤什么。返回的账本里，要加的记成 adding：先存账本再动 DSH，中途断了下次认得出那条是我们加的。
 * 状态：pending 还没加 · adding 正在加 · added 我们加的 · present 加之前就在，是用户的 · removed 加过、用户删了。
 */
export function planChanges(before, current) {
  const ledger = structuredClone(before), here = new Set(current), add = []
  for (const e of Object.values(ledger.entries)) {
    if (here.has(e.url)) { if (e.state === 'adding') e.state = 'added'; else if (e.state === 'pending' || e.state === 'removed') e.state = 'present' }
    else if (e.state === 'added') e.state = 'removed'
    else if (e.state === 'pending' || e.state === 'adding') { e.state = 'adding'; if (!add.includes(e.url)) add.push(e.url) }
  }
  const remove = ledger.withdraw.filter(u => here.has(u))
  // 撤过的地址又出现、又不在要撤的里面：用户自己加回来的，从此是他的
  ledger.past = ledger.past.filter(u => !here.has(u) || ledger.withdraw.includes(u))
  return { ledger, add, remove }
}

/** DSH 那边改好了：adding → added，要撤的转进 past（回滚快照可能把它们带回来，见 restored）。 */
export function settleChanges(before) {
  const ledger = structuredClone(before)
  for (const e of Object.values(ledger.entries)) if (e.state === 'adding') e.state = 'added'
  ledger.past = [...ledger.past.filter(u => !ledger.withdraw.includes(u)), ...ledger.withdraw].slice(-MAX_PAST)
  ledger.withdraw = []
  return ledger
}

/**
 * 组合刚从快照还原：DSH 里的地址和「发现」页回到了那时的样子，不是用户删的、关的。
 * 我们加过的重新核一遍（不在就再加），撤过的重新撤一遍，「发现」页按没见过算（用户明确关过的除外）。
 */
export function restored(before) {
  const ledger = structuredClone(before)
  for (const e of Object.values(ledger.entries)) if (e.state === 'added') e.state = 'adding'
  const wanted = new Set(Object.values(ledger.entries).map(e => e.url))
  ledger.withdraw = [...new Set([...ledger.withdraw, ...ledger.past])].filter(u => !wanted.has(u))
  ledger.past = []
  if (!ledger.discover.turnedOff) ledger.discover.seenOn = false
  return ledger
}

/** 起 DSH 之前看一眼「发现」页开着没有：返回新账本和要不要打开它。 */
export function planDiscover(before, on) {
  const ledger = structuredClone(before), d = ledger.discover
  if (on) { d.seenOn = true; d.turnedOff = false }
  else if (d.seenOn) d.turnedOff = true
  const wanted = Object.values(ledger.entries).some(e => e.state !== 'removed')
  return { ledger, enable: !on && !d.turnedOff && wanted }
}

const isUrls = list => Array.isArray(list) && list.every(u => indexUrl(u) !== null)
const isLedger = l => l?.version === 1 && l.entries !== null && typeof l.entries === 'object' && !Array.isArray(l.entries) && isUrls(l.withdraw) && isUrls(l.past)
  && typeof l.discover?.seenOn === 'boolean' && typeof l.discover.turnedOff === 'boolean'
  && Object.values(l.entries).every(e => indexUrl(e?.url) !== null && STATES.includes(e.state))

/** 写临时文件、刷到盘上、再改名：中途断电留下的是旧的那份，不是一个空文件。 */
async function replaceFile(file, text) {
  const handle = await open(`${file}.tmp`, 'w')
  try { await handle.writeFile(text); await handle.sync() } finally { await handle.close() }
  await rename(`${file}.tmp`, file)
}

export class PluginIndexes {
  /** @param {any} paths @param {{ sidecar: any, log: (line: string) => void }} deps */
  constructor(paths, { sidecar, log }) {
    Object.assign(this, { paths, sidecar, log, queue: Promise.resolve(), error: null, rejected: [], ledger: emptyLedger(), live: null, wanted: null, expected: false })
  }

  /** 一次只做一件：界面报名单和 DSH 起停会同时来。 */
  exclusive(fn) {
    const job = this.queue.then(fn)
    this.queue = job.catch(() => {})
    return job
  }

  file() { return join(this.paths.profileDir, LEDGER_FILE) }
  owned() { return existsSync(join(this.paths.profileDir, FUSION_MARKER)) }

  async load() {
    let text
    try { text = await readFile(this.file(), 'utf8') } catch (error) { if (error?.code === 'ENOENT') return emptyLedger(); throw error }
    const ledger = JSON.parse(text)
    if (!isLedger(ledger)) throw new Error(`${LEDGER_FILE} is not in a format this version knows`)
    return ledger
  }
  async save(ledger) {
    await replaceFile(this.file(), JSON.stringify(ledger, null, 2) + '\n')
    this.ledger = ledger
  }

  /** 读出账本来做一件事；读不懂就什么都不做，把原因留在 error 里。 */
  async withLedger(fn) {
    let ledger
    try { ledger = await this.load() } catch (error) {
      this.error = `cannot read ${this.file()}: ${error.message}`
      this.ledger = emptyLedger() // 只影响给界面看的状态：上一份组合的数字不能接着报
      this.log(`plugin indexes: ${this.error}`)
      return null
    }
    this.error = null
    this.ledger = ledger
    return fn(ledger)
  }

  /** 界面半身报来的整份名单。组合还没建好（没装运行时）就先记在内存里，起 DSH 之前再写。 */
  sync(items, complete) {
    const read = readItems(items)
    this.rejected = read.rejected
    for (const line of read.rejected) this.log(`plugin indexes: skipped ${line}`)
    // 超出上限没收下的那几条不是走了：这时名单不算齐，只加不撤
    this.wanted = { items: read.items, complete: complete === true && items.length <= MAX_ITEMS }
    return this.exclusive(async () => {
      if (this.owned()) await this.withLedger(async before => {
        const next = applyItems(before, this.wanted.items, this.wanted.complete)
        if (JSON.stringify(next) !== JSON.stringify(before)) await this.save(next)
        if (this.sidecar.state === 'running') await this.reconcile(next)
      })
      return this.status()
    })
  }

  /** 起 DSH 之前（组合已经建好）：该打开「发现」页就写进本插件自己那份组合。 */
  beforeStart() {
    return this.exclusive(() => this.withLedger(async before => {
      this.live = null
      const merged = this.wanted ? applyItems(before, this.wanted.items, this.wanted.complete) : before
      const pkgFile = join(this.paths.profileDir, 'package.json')
      const pkg = JSON.parse(await readFile(pkgFile, 'utf8'))
      const bundles = pkg?.dsh?.profile?.bundles
      this.expected = false
      if (!Array.isArray(bundles)) return
      const { ledger, enable } = planDiscover(merged, bundles.includes(MARKET_BUNDLE))
      if (enable && existsSync(join(this.paths.runtimeDir, 'node_modules', MARKET_BUNDLE, 'package.json'))) {
        // 先写组合再记账：中途断了，下次看到它开着，照样记成开过
        pkg.dsh.profile.bundles = [...bundles, MARKET_BUNDLE]
        await replaceFile(pkgFile, JSON.stringify(pkg, null, 2) + '\n')
        ledger.discover.seenOn = true
        this.log('plugin indexes: turned on the Discover tab in the forsion profile')
      }
      this.expected = pkg.dsh.profile.bundles.includes(MARKET_BUNDLE)
      if (JSON.stringify(ledger) !== JSON.stringify(before)) await this.save(ledger)
    }))
  }

  /** DSH 起好、自检过了：把地址对上。「发现」页开着时，那个服务可能比网页晚一点挂上，等一会儿。 */
  afterStart() {
    return this.exclusive(() => this.withLedger(ledger => this.reconcile(ledger, this.expected ? LIVE_WAIT_MS : 0)))
  }

  /** 组合要从快照还原之前：「发现」页此刻要是被用户关了，先记下来，还原以后就看不出来了。 */
  beforeRestore() {
    return this.exclusive(async () => {
      if (!this.owned()) return
      const bundles = JSON.parse(await readFile(join(this.paths.profileDir, 'package.json'), 'utf8'))?.dsh?.profile?.bundles
      if (Array.isArray(bundles)) await this.withLedger(ledger => this.save(planDiscover(ledger, bundles.includes(MARKET_BUNDLE)).ledger))
    })
  }

  /** 组合从快照还原之后、重启 DSH 之前。 */
  afterRestore() {
    return this.exclusive(async () => { if (this.owned()) await this.withLedger(ledger => this.save(restored(ledger))) })
  }

  async reconcile(before, waitMs = 0) {
    // 撤过的地址（past）也要对：用户后来自己加回来的，从此是他的，回滚时不能再撤
    if (!Object.keys(before.entries).length && !before.withdraw.length && !before.past.length) return
    for (const end = Date.now() + waitMs; ;) {
      this.live = await this.sidecar.bridge('/indexes')
      if (this.live.available || Date.now() >= end || this.sidecar.state !== 'running') break
      await new Promise(r => setTimeout(r, 500))
    }
    if (!this.live.available) return
    const { ledger, add, remove } = planChanges(before, this.live.urls)
    await this.save(ledger)
    if (add.length || remove.length) {
      this.live = await this.sidecar.bridge('/indexes', { method: 'POST', body: JSON.stringify({ add, remove }) })
      if (!this.live.available) return // 正好这一下被关了：账本里还是 adding，下次接着来
      this.log(`plugin indexes: added ${add.length}, removed ${remove.length}`)
    }
    await this.save(settleChanges(ledger))
  }

  /**
   * 给界面看的状态（不排队、不读盘：Harness 卡取行限时几秒，这里可能正等着 DSH）。
   * needsRestart：登记了目录、「发现」页要重启 DSH 才出来；discoverOff：用户关了「发现」页，目录登记着但看不到。
   */
  status() {
    const { entries, discover } = this.ledger
    const states = Object.values(entries).map(e => e.state)
    const wanted = states.some(s => s !== 'removed')
    const unavailable = this.sidecar.state === 'running' && this.live?.available === false
    const off = discover.turnedOff || (discover.seenOn && unavailable)
    return { count: states.filter(s => s === 'added' || s === 'present').length, removedByUser: states.filter(s => s === 'removed').length,
      needsRestart: wanted && unavailable && !off, discoverOff: wanted && off, rejected: this.rejected, error: this.error }
  }
}
