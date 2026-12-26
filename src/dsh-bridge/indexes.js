// 「发现」页的插件目录地址（DSH 自带的自定义插件索引，服务 pluginMarket）：读和改都经它自己的公开方法，
// 由 DSH 存进自己的设置。那个 bundle 没开时服务不在，照实回 available: false，不替用户打开。

const service = ctx => { const s = ctx.get?.('pluginMarket'); return typeof s?.listIndexes === 'function' && typeof s.setIndexes === 'function' ? s : null }
const urls = market => market.listIndexes().map(x => x.url)

export function readIndexes(ctx) {
  const market = service(ctx)
  return market ? { available: true, urls: urls(market) } : { available: false, urls: [] }
}

/**
 * 在 DSH 此刻的地址表上加几条、去几条，别的原样、顺序不动。读不出来就抛错，不当成空表写回去。
 * DSH 只有「整张换」的写法，没有版本号可比：读表和交回去在同一拍里做完，中间插不进用户的改动。
 */
export async function changeIndexes(ctx, { add = [], remove = [] }) {
  const strings = list => { if (!Array.isArray(list) || list.some(x => typeof x !== 'string')) throw new Error('add and remove must be lists of addresses'); return list }
  const drop = new Set(strings(remove)), extra = strings(add)
  const market = service(ctx)
  if (!market) return { available: false, urls: [] }
  const before = urls(market)
  const next = [...before.filter(u => !drop.has(u)), ...extra.filter(u => !before.includes(u))]
  if (next.length !== before.length || next.some((u, i) => u !== before[i])) {
    await market.setIndexes(next)
    // 设置写完到服务里读得到之间有一小段；等到对上再回话，引擎半身据此记账
    for (const end = Date.now() + 3000; ;) {
      const now = urls(market)
      if (extra.every(u => now.includes(u)) && ![...drop].some(u => now.includes(u))) break
      if (Date.now() > end) throw new Error('DSH did not take the new index addresses')
      await new Promise(r => setTimeout(r, 50))
    }
  }
  return { available: true, urls: urls(market) }
}
