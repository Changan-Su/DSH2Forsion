// 随仓的拓展（addons/）：清单对得上本插件的拓展位置，登记的地址是引擎半身认的写法，宿主没开放拓展位置时说一声、不报错。
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { indexUrl } from '../src/engine/indexes.mjs'

let n = 0
const it = async (name, fn) => { await fn(); n++; console.log(`ok ${n} ${name}`) }
const at = file => readFile(new URL(`../${file}`, import.meta.url), 'utf8')
const source = await at('addons/dsh-catalog/main.js'), manifest = JSON.parse(await at('addons/dsh-catalog/manifest.json')), base = JSON.parse(await at('plugin/manifest.json'))
const run = ctx => new Function('ctx', source)(ctx)

await it('manifest: extends this plugin and uses a point it declares', () => {
  assert.equal(manifest.extends.id, base.id)
  assert.deepEqual(manifest.extends.uses.points, base.extensionPoints.map(p => p.name))
  assert.deepEqual([manifest.apiVersion, Boolean(manifest.minAppVersion), Boolean(manifest.nameEn && manifest.descriptionEn)], [2, true, true])
})
await it('registers one catalog address the engine half accepts', () => {
  const added = []
  run({ base: { point: name => { assert.equal(name, 'plugin-indexes'); return { add: item => added.push(item) } } } })
  assert.equal(added.length, 1)
  assert.ok(indexUrl(added[0].value.url), added[0].value.url)
})
await it('add-on points switched off in the host: says so once; any other error is thrown', () => {
  const notes = [], failing = code => ({ getLocale: () => 'en', notify: m => notes.push(m), base: { point: () => { throw Object.assign(new Error('x'), { code }) } } })
  run(failing('addon-not-implemented'))
  assert.equal(notes.length, 1)
  assert.throws(() => run(failing('addon-point-kind')), /x/)
})
console.log(`check-addon-unit: ${n} passed`)
