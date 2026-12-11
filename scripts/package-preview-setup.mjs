import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { build, createTargets, Platform } from 'electron-builder'
import * as asar from '@electron/asar'

// Wrap an existing verified Preview in NSIS without rebuilding or installing it.
const root = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(import.meta.url)
const stageArgument = process.argv[2]
if (!stageArgument || process.argv.length !== 3) throw Error('Usage: node scripts/package-preview-setup.mjs <private-build-directory>')
const stage = path.resolve(root, stageArgument)
const unpacked = path.join(stage, 'installer', 'win-unpacked')
const metadata = JSON.parse(asar.extractFile(path.join(unpacked, 'resources', 'app.asar'), 'package.json').toString('utf8'))
if (metadata.studelyxVariant !== 'preview' || !/^\d{8}-\d{6}$/.test(metadata.studelyxPrivateBuild || '')) throw Error('Only stamped Preview builds may be packaged')
await stat(path.join(unpacked, 'Studelyx-Preview.exe'))
const base = require('../electron-builder.preview.cjs')
process.env.CSC_IDENTITY_AUTO_DISCOVERY = 'false'
process.env.CSC_LINK = ''
process.env.WIN_CSC_LINK = ''
const output = path.join(stage, 'setup')
const artifacts = await build({ projectDir: root, prepackaged: unpacked, targets: createTargets([Platform.WINDOWS], 'nsis', 'x64'), publish: 'never', config: {
  ...base, extends: null, publish: null, directories: { output },
  win: { ...base.win, signAndEditExecutable: false, artifactName: `Studelyx-Preview-Setup-1.0.5-RC1-${metadata.studelyxPrivateBuild}-\${arch}.\${ext}` },
  nsis: { ...base.nsis, oneClick: false, allowToChangeInstallationDirectory: true, runAfterFinish: false },
} })
// Fail rather than handing over a missing or truncated executable.
for (const artifact of artifacts.filter(file => file.endsWith('.exe'))) {
  const bytes = await readFile(artifact)
  if (bytes.length < 1000000 || bytes.subarray(0, 2).toString() !== 'MZ') throw Error('Invalid setup executable')
}
console.log('PREVIEW_SETUP_RESULT', JSON.stringify({ output, artifacts }))
