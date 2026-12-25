// 端到端测试在随包钉死那版之外的 DSH 上跑：DSH2FORSION_MANIFEST=<follow-dsh.mjs check 出的 runtime-manifest.json>。
// 和跟版通道装好新版后同一条路：清单存进数据目录、记成在用的那一版；清单没过自检的插件不认，这里也直接报错。
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setActiveVersion, validateManifest } from '../src/engine/channel.mjs'

export async function useManifest(dataDir, file = process.env.DSH2FORSION_MANIFEST) {
  if (!file) return null
  const manifest = validateManifest(JSON.parse(await readFile(file, 'utf8')))
  await mkdir(join(dataDir, 'channel'), { recursive: true })
  await writeFile(join(dataDir, 'channel', `manifest-${manifest.dsh}.json`), JSON.stringify(manifest) + '\n')
  await setActiveVersion(dataDir, manifest.dsh)
  console.log(`DSH under test: ${manifest.dsh} (from ${file})`)
  return manifest.dsh
}
