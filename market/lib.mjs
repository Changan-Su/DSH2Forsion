// 插件目录的规则（纯函数，单测在 tests/check-market-unit.mjs）：挑哪个版本、体检结果算不算过、新结果怎么并进上一份、
// 写成 DSH「发现」页认的索引（format 1）和给人看的收录说明。读写文件、联网、跑插件都在 build.mjs。
import semver from 'semver'

/** 版本发布满这么多天才收：刚发布的版本出了问题（作者撤回、账号被盗）多半在头几天露出来。 */
export const MIN_AGE_DAYS = 3
/** 新的一份比上一份少掉这个比例以上就不写：多半是来源出了问题，不是插件真的一起坏了。 */
export const MAX_SHRINK = 0.3
/** 提示词多出这么多字就标出来：每一轮对话都要带上。 */
export const LONG_PROMPT = 8000

// 只收 OSI 认可的许可。写法不标准（自定义许可、SEE LICENSE IN …）的一律不收，不猜
const LICENSES = new Set(['MIT', 'ISC', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'MPL-2.0', 'MulanPSL-2.0', 'Unlicense', 'CC0-1.0',
  'GPL-2.0', 'GPL-2.0-only', 'GPL-2.0-or-later', 'GPL-3.0', 'GPL-3.0-only', 'GPL-3.0-or-later', 'LGPL-3.0', 'LGPL-3.0-only', 'LGPL-3.0-or-later',
  'AGPL-3.0', 'AGPL-3.0-only', 'AGPL-3.0-or-later'])
export const licenseOk = license => typeof license === 'string' && license.replace(/^\(|\)$/g, '').split(/\s+OR\s+/).some(x => LICENSES.has(x.trim()))

const inRange = (version, range) => { try { return semver.satisfies(version, range, { includePrerelease: true }) } catch { return false } }

/** 声明支持的 DSH 版本范围：`engines.dsh`；没写就看它对 DSH 各包的依赖范围（和 DSH 装的时候一样判）。都没写 → null（靠实测）。 */
export function dshRange(manifest) {
  if (typeof manifest?.engines?.dsh === 'string') return manifest.engines.dsh
  const ranges = [...new Set(Object.entries(manifest?.peerDependencies ?? {}).filter(([name]) => /^@deepseek-ai\/dsh(-|$)/.test(name)).map(([, range]) => range))]
  return ranges.length ? ranges.join(' & ') : null
}
export const supports = (manifest, dsh) => (dshRange(manifest)?.split(' & ') ?? []).every(range => inRange(dsh, range))

/** 不跑代码就能看出来不收的原因；没有 → null。 */
export function staticReason(manifest, dsh) {
  if (!manifest?.dsh?.bundle) return '没有 DSH 插件清单（dsh.bundle）'
  if (manifest.deprecated) return '作者在 npm 上标了弃用'
  if (!licenseOk(manifest.license)) return `许可不是开源许可（${typeof manifest.license === 'string' ? manifest.license : '没写'}）`
  if (!supports(manifest, dsh)) return `声明的版本范围不含 DSH ${dsh}`
  if (!/^sha512-/.test(manifest.dist?.integrity ?? '')) return 'npm 上没有 sha512 校验值'
  return null
}

/**
 * 从 npm 的完整包信息里挑一个版本：发布满 MIN_AGE_DAYS 天、过得了 staticReason 的里面版本号最高的。
 * `latest` 标签以上的（作者还没放出来的预览版）不要；只有 latest 本身是预览版时才收预览版。
 * → { version, integrity, publishedAt, license, range, homepage, repository, author } 或 { reason }
 */
export function pickVersion(packument, dsh, now) {
  const latest = packument?.['dist-tags']?.latest
  if (!latest || !packument.versions?.[latest]) return { reason: 'npm 上没有 latest 版本' }
  const pre = semver.prerelease(latest) !== null
  const old = v => now - Date.parse(packument.time?.[v] ?? '') >= MIN_AGE_DAYS * 86400_000
  const versions = Object.keys(packument.versions).filter(v => semver.valid(v) && semver.lte(v, latest) && (pre || semver.prerelease(v) === null)).sort(semver.rcompare)
  const version = versions.find(v => old(v) && staticReason(packument.versions[v], dsh) === null)
  if (!version) return { reason: staticReason(packument.versions[latest], dsh) ?? `支持 DSH ${dsh} 的版本发布还不满 ${MIN_AGE_DAYS} 天` }
  const m = packument.versions[version]
  return { version, integrity: m.dist.integrity, publishedAt: new Date(packument.time[version]).toISOString(), license: m.license, range: dshRange(m),
    homepage: m.homepage ?? null, repository: typeof m.repository === 'string' ? m.repository : m.repository?.url ?? null, directory: m.repository?.directory ?? null,
    author: typeof m.author === 'string' ? m.author.replace(/\s*[<(].*$/, '') : m.author?.name ?? null }
}

/** 装不上是不是因为它依赖的某个包在 npm 上没有（pnpm 报 404，或列出别的版本说没有合适的）。返回那个包名，不是这种情况返回空串。 */
export function missingOnNpm(text) {
  const notFound = /ERR_PNPM_FETCH_404\D*GET https:\/\/registry\.npmjs\.org\/([^\s:]+): Not Found/.exec(text)
  if (notFound) return decodeURIComponent(notFound[1])
  return /The latest release of (@?[\w./-]+) is "/.exec(text)?.[1] ?? ''
}

/**
 * 体检报告算不算过。`page`：装上以后 DSH 的网页打不打得开（装前体检只看得到宿主那一侧）。
 * certain=false：这次没测成（装不下来多半是网络），不能当成「这个插件不行」。
 */
export function judge(report, page) {
  if (!report || report.verdict === 'failed') {
    const text = (report?.reasons ?? ['没有报告']).join(' ').replace(/\s+/g, ' ')
    const gone = missingOnNpm(text)
    if (gone) return { ok: false, certain: true, reason: `装不上：它依赖的 \`${gone}\` 在 npm 上没有能用的版本` }
    return { ok: false, certain: false, reason: `没装上：${text.slice(0, 200)}` }
  }
  if (report.verdict === 'version-refused') return { ok: false, certain: true, reason: '这一版 DSH 拒绝安装（版本不支持）' }
  if (!report.measured?.before) return { ok: false, certain: false, reason: '装之前那次 DSH 就没起来' }
  if (report.verdict === 'blocked') return { ok: false, certain: true, reason: `装上后 DSH 起不来：${report.reasons.join(' ').slice(0, 200)}` }
  if (report.verdict !== 'ok') return { ok: false, certain: true, reason: `有一部分没启动：${report.reasons.join(' ').slice(0, 200)}` }
  if (report.toolsGone?.length) return { ok: false, certain: true, reason: `把 DSH 自带的工具弄没了：${report.toolsGone.join('、')}` }
  if (report.builds === null) return { ok: false, certain: false, reason: '读不到它要跑哪些构建脚本' }
  if (page?.state === 'failed') return { ok: false, certain: true, reason: `装上后 DSH 的网页打不开：${page.detail}`.slice(0, 220) }
  if (page?.state !== 'ok') return { ok: false, certain: false, reason: `没看成 DSH 的网页：${page?.detail ?? '没测'}`.slice(0, 220) }
  return { ok: true, certain: true, reason: null }
}

/**
 * 上一份收下的那一版，npm 上还是不是原来那份：'ok'；'gone' = 撤了或被作者标了弃用；'changed' = 校验值、发布时间或许可对不上。
 * npm 上同一个版本的内容不会变，对不上说明那条记录不是从 npm 来的。
 */
export function checkAccepted(accepted, packument) {
  const m = packument?.versions?.[accepted.version]
  if (!m || m.deprecated) return 'gone'
  const same = m.dist?.integrity === accepted.integrity && m.license === accepted.license && Date.parse(packument.time?.[accepted.version] ?? '') === Date.parse(accepted.publishedAt)
  return same ? 'ok' : 'changed'
}

/**
 * 把一个插件这次的结果并进上一份的记录。
 * - 过了 → 换成新的；
 * - 新版本没过、上一次收的是别的版本 → 留着上一次收的（换了 DSH 版本时上一次的不算数，见 stale）；
 * - 同一个版本这次确定不行 → 去掉；这次没测成 → 留着；
 * - 读不到来源（plan 为 null）→ 原样留着；
 * - 上一次收的那一版在 npm 上没了（plan.gone）→ 不留。
 * @param {{ accepted: any, left: any } | undefined} prev
 */
export function mergeOne(prev, plan, result, dsh) {
  const kept = prev?.accepted?.dsh === dsh && !plan?.gone ? prev.accepted : null
  if (!plan) return prev ?? { accepted: null, left: { reason: '读不到 npm 上的信息', certain: false } }
  if (plan.reason) return { accepted: kept, left: { reason: plan.reason, certain: true } }
  if (!result) return prev && !plan.gone ? prev : { accepted: null, left: { version: plan.version, reason: '还没体检', certain: false } }
  if (result.judged.ok) return { accepted: entryOf(plan, result.measured, dsh), left: null }
  const same = kept?.version === plan.version
  return { accepted: same && result.judged.certain ? null : kept, left: { version: plan.version, reason: result.judged.reason, certain: result.judged.certain } }
}

const strings = value => (Array.isArray(value) ? value : []).filter(x => typeof x === 'string').slice(0, 200)
/**
 * 收下的一条。版本、校验值、许可只取自 npm（plan），不取自体检那台机器交回来的东西：第三方代码在那台机器上跑过，
 * 它写的只当量到的数字用。
 */
export function entryOf(plan, measured, dsh) {
  const { unchanged, gone, ...fromNpm } = plan
  return { ...fromNpm, dsh, reviewedAt: new Date(measured?.at ?? NaN).toString() === 'Invalid Date' ? null : measured.at,
    tools: strings(measured?.tools), promptChars: Number.isFinite(measured?.promptChars) ? Math.max(0, measured.promptChars) : 0, hosts: strings(measured?.hosts), builds: strings(measured?.builds) }
}

/** 新的一份能不能写。上一份读不出来（null）时只要求新的一份不空；明确是第一次时 prevCount = 0。 */
export function writeRefusal(prevCount, nextCount) {
  if (nextCount === 0) return '新的一份是空的'
  if (prevCount > 0 && nextCount < prevCount * (1 - MAX_SHRINK)) return `新的一份只剩 ${nextCount} 个，上一份有 ${prevCount} 个`
  return null
}

const httpsRepo = url => {
  const m = /github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[#/].*)?$/.exec(url ?? '') ?? /^github:([\w.-]+)\/([\w.-]+)$/.exec(url ?? '')
  return m ? `https://github.com/${m[1]}/${m[2]}` : null
}
const homepage = url => { try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.href : null } catch { return null } }

export const labelsOf = e => [
  ...(e.hosts?.length ? ['network'] : []),
  ...(e.promptChars >= LONG_PROMPT ? ['long-prompt'] : []),
  ...(e.builds?.length ? ['build-scripts'] : []),
]

/** DSH 自定义插件索引（format 1）。只列收下的那一个版本；`integrity` 是 DSH 不认的附加字段，留给核对用。 */
export function buildIndex(picks, records) {
  const plugins = picks.picks.filter(p => records[p.name]?.accepted).map(p => {
    const e = records[p.name].accepted
    const repo = httpsRepo(e.repository), home = homepage(e.homepage)
    return {
      name: p.name, title: p.title, description: { en: p.en, zh: p.zh },
      ...(e.author ? { author: e.author } : {}), ...(home ? { homepage: home } : {}),
      ...(repo ? { repository: { url: repo, ...(/^[\w.@+-]+(\/[\w.@+-]+)*$/.test(e.directory ?? '') ? { directory: e.directory } : {}) } } : {}),
      metadata: { category: p.category, labels: labelsOf(e) },
      'dist-tags': { latest: e.version },
      versions: [{ version: e.version, publishTimestamp: Math.floor(Date.parse(e.publishedAt) / 1000), source: { type: 'npm' }, ...(e.range && !e.range.includes(' & ') ? { engines: { dsh: e.range } } : {}), integrity: e.integrity }],
    }
  })
  return {
    format: 1,
    title: { en: 'Forsion picks', zh: 'Forsion 精选' },
    description: { en: 'DSH plugins picked by hand and trial-started by DSH2Forsion before listing. Not made or endorsed by DeepSeek.', zh: '人工挑选、列出前由 DSH2Forsion 实际试启动过的 DSH 插件。不是 DeepSeek 出品，也没有它的背书。' },
    plugins,
    metadata: {
      categories: Object.fromEntries(Object.entries(picks.categories).map(([id, title]) => [id, { title: { en: title.en, zh: title.zh } }])),
      labels: {
        network: { title: { en: 'Goes online at start', zh: '启动时联网' } },
        'long-prompt': { title: { en: 'Long prompt', zh: '提示词较长' } },
        'build-scripts': { title: { en: 'Runs build scripts', zh: '要跑构建脚本' } },
      },
    },
  }
}

const cell = text => String(text ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ')

/** 收录说明（LIST.md）：每个收下的为什么收、体检量到了什么；没收的为什么不收。 */
export function renderList(picks, state) {
  const { records, dsh } = state
  const taken = picks.picks.filter(p => records[p.name]?.accepted)
  const missed = picks.picks.filter(p => !records[p.name]?.accepted)
  const lines = [
    '# 收录说明', '',
    `这个文件由 \`market/build.mjs\` 生成，别手改。在 DSH \`${dsh}\` 上体检，收了 ${taken.length} 个。怎么加一个、规则是什么，见 [README](../README.md)。`, '',
    '「工具」「提示词」是装上以后多出来的数量：提示词每一轮对话都要带上，越长越费额度。「启动时联网」是体检时实际量到的主机，不代表它用起来只连这些。', '',
  ]
  for (const [id, title] of Object.entries(picks.categories)) {
    const rows = taken.filter(p => p.category === id)
    if (!rows.length) continue
    lines.push(`## ${title.zh}`, '', '| 插件 | 能做什么 | 为什么收 | 工具 | 提示词 | 启动时联网 | 许可 |', '|---|---|---|---|---|---|---|')
    for (const p of rows) {
      const e = records[p.name].accepted
      lines.push(`| [${cell(p.title)}](https://www.npmjs.com/package/${p.name}/v/${e.version}) \`${e.version}\` | ${cell(p.zh)} | ${cell(p.why)} | ${e.tools.length} | ${e.promptChars > 0 ? `+${e.promptChars.toLocaleString('en-US')} 字` : '0'} | ${e.hosts.length ? cell(e.hosts.join('、')) : '无'} | ${cell(e.license)} |`)
    }
    lines.push('')
  }
  lines.push('## 挑过、没收', '')
  if (missed.length) {
    lines.push('| 插件 | 版本 | 为什么没收 |', '|---|---|---|')
    for (const p of missed) { const l = records[p.name]?.left; lines.push(`| \`${p.name}\` | ${l?.version ? `\`${l.version}\`` : ''} | ${cell(l?.reason ?? '还没体检')} |`) }
    lines.push('')
  }
  lines.push('下面这些也不收：', '', '| 插件 | 为什么 |', '|---|---|', ...picks.left.map(l => `| ${cell(l.names)} | ${cell(l.why)} |`), '')
  return lines.join('\n')
}
