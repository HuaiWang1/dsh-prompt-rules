// Run separately with DSH's Node runtime and dsh-app-boot entry (see README).
// The regular offline suite does not require a DSH installation.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const entry = process.argv[2]
const { evaluatePluginCompatibility, getDshRuntimeVersion } = await import(
  entry ? pathToFileURL(entry).href : '@deepseek-ai/dsh-app-boot'
)
const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const peer = '@deepseek-ai/dsh-storage-domain'
assert.ok(manifest.peerDependencies[peer])
for (const version of new Set(['0.3.0-rc.4', '0.4.0-rc.2', '0.4.0', '0.4.1-alpha.1', '0.4.1', getDshRuntimeVersion()])) {
  assert.equal(evaluatePluginCompatibility(manifest, {}, version), undefined, version)
}
for (const version of ['0.2.0', '0.5.0']) {
  const issue = evaluatePluginCompatibility(manifest, {}, version)
  assert.equal(issue?.requirements[peer], manifest.peerDependencies[peer], version)
}
console.log('DSH compatibility checks passed', getDshRuntimeVersion(), manifest.version)
