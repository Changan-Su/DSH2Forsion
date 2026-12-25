// DSH2Forsion 的拓展：把精选插件目录的地址登记给它。加进 DSH「发现」页、停用后撤掉，都由 DSH2Forsion 做（见它的 README）。
// 宿主用 new Function('ctx', source) 求值：本文件就是 setup 体，不许顶层 import / export。
// 目录由 DSH2Forsion 仓的 market/ 生成；jsDelivr 直接端出仓库 main 分支上的文件，更新后最多十几小时生效。
const CATALOG = 'https://cdn.jsdelivr.net/gh/Changan-Su/DSH2Forsion@main/market/index.json'

try {
  ctx.base.point('plugin-indexes').add({ id: 'picks', value: { url: CATALOG } })
} catch (error) {
  // 这个版本的 Forsion 还没开放拓展位置：目录加不上，说一声，别让人以为装坏了
  if (error?.code !== 'addon-not-implemented') throw error
  ctx.notify?.(ctx.getLocale?.() === 'en'
    ? 'This version of Forsion does not let add-ons register plugin catalogs yet, so Discover will not show the picks.'
    : '这个版本的 Forsion 还不让拓展登记插件目录，「发现」页里不会出现精选插件。')
}
