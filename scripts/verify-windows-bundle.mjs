// Verify the Windows renderer bundle in a fresh directory, without replacing a
// user's dist folder or producing/publishing an installer.
import {build, loadConfigFromFile} from 'vite'
import {mkdir, mkdtemp} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const artifacts = resolve(root, 'tests/artifacts')
await mkdir(artifacts, {recursive:true})
const outDir = await mkdtemp(resolve(artifacts, 'windows-bundle-'))
const loaded = await loadConfigFromFile({command:'build', mode:'windows'}, resolve(root, 'vite.config.ts'))
if (!loaded) throw new Error('Vite configuration was not found')
const config = loaded.config
// The legacy cleanup plugin targets dist regardless of outDir. This check does
// not copy public files, so that cleanup is neither needed nor safe here.
const plugins = config.plugins.filter(plugin => plugin?.name !== 'studyflow-play-lite-assets')
await build({...config, configFile:false, root, mode:'windows', base:'./', plugins, logLevel:'warn',
  build:{...config.build, outDir, copyPublicDir:false, emptyOutDir:false}})
console.log(`Windows renderer bundle verified: ${outDir}`)
