import { cp, copyFile, mkdir, mkdtemp, readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { build as buildWeb, loadConfigFromFile } from 'vite'
import { build as buildDesktop, createTargets, Platform } from 'electron-builder'

// Local-only installer. No release command, publication or personal data copy.
const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)
const require = createRequire(import.meta.url)
const args = process.argv.slice(2)
if (args.some(arg => !['--main','--unpacked'].includes(arg))) throw Error('Usage: node scripts/build-private-windows.mjs [--main] [--unpacked]')
const mainApp = args.includes('--main')
const unpacked = args.includes('--unpacked')
const metadata = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
const base = mainApp ? metadata.build : require('../electron-builder.preview.cjs')
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, '').replace('T', '-')
const parent = path.join(root, 'tests', 'artifacts')
await mkdir(parent, { recursive: true })
const stage = await mkdtemp(path.join(parent, `windows-private-${stamp}-`))
const web = path.join(stage, 'web'), output = path.join(stage, 'installer')
// A direct copy avoids a transient Windows lock on the repository's native
// calculator binary while electron-builder updates the packaged resources.
const calculatorStage = path.join(stage, 'calculator-engine-bin')
await mkdir(calculatorStage, { recursive: true })
await cp(path.join(root, 'native', 'calculator-engine', 'bin', 'StudyFlow.CalculatorEngine.exe'), path.join(calculatorStage, 'StudyFlow.CalculatorEngine.exe'))
console.log('Private build directory:', stage)
console.log('App identity:', mainApp ? 'Studelyx (main app, not Preview)' : 'Studelyx Preview')
await new Promise((resolve, reject) => {
  const child = spawn(process.execPath, ['node_modules/typescript/bin/tsc', '-b'], { cwd: root, stdio: 'inherit', windowsHide: true })
  child.once('error', reject)
  child.once('exit', code => code === 0 ? resolve() : reject(Error(`TypeScript failed: ${code}`)))
})
for (const helper of ['scripts/build-teams-helper.cjs','scripts/build-notification-helper.cjs']) await new Promise((resolve, reject) => {
  const child = spawn(process.execPath, [helper], { cwd: root, stdio: 'inherit', windowsHide: true })
  child.once('error', reject)
  child.once('exit', code => code === 0 ? resolve() : reject(Error(`Helper build failed (${helper}): ${code}`)))
})
const loaded = await loadConfigFromFile({ command: 'build', mode: 'windows' }, path.join(root, 'vite.config.ts'))
if (!loaded) throw Error('Vite config not found')
// The normal lite-assets hook removes dist/textbooks by a hardcoded path.
// Exclude it here: build to a fresh directory and never touch the existing dist.
const plugins = loaded.config.plugins.filter(plugin => plugin?.name !== 'studyflow-play-lite-assets')
await buildWeb({ ...loaded.config, configFile: false, root, mode: 'windows', base: './', plugins,
  build: { ...loaded.config.build, outDir: web, copyPublicDir: false, emptyOutDir: false } })
for (const entry of await readdir(path.join(root, 'public'), { withFileTypes: true })) {
  if (entry.name === 'textbooks') continue // Same lightweight policy as the normal Windows build.
  await cp(path.join(root, 'public', entry.name), path.join(web, entry.name), { recursive: true, force: false, errorOnExist: true })
}
process.env.CSC_IDENTITY_AUTO_DISCOVERY = 'false'
process.env.CSC_LINK = ''
process.env.WIN_CSC_LINK = ''
const artifacts = await buildDesktop({ projectDir: root, targets: createTargets([Platform.WINDOWS], unpacked ? 'dir' : 'nsis', 'x64'), publish: 'never',
  // This script is always a local build. Never inherit the release GitHub
  // publisher from package.json, even for the main (non-Preview) identity.
  config: { ...base, extends: null, publish: null, electronDist: 'node_modules/electron/dist', directories: { output },
    extraMetadata: { ...base.extraMetadata, studelyxVariant: mainApp ? 'stable' : 'preview', studelyxDisplayVersion: mainApp ? metadata.studelyxDisplayVersion : `${metadata.studelyxDisplayVersion} Preview ${stamp}`, studelyxPrivateBuild: stamp },
    files: [{ from: web, to: 'dist', filter: ['**/*'] }, 'electron/**/*', 'package.json', '!node_modules/@capacitor{,/**/*}'],
    // Copy this helper after electron-builder's resource scan. Including an
    // .exe as extraResources makes Windows Defender race the builder's copy.
    extraResources: [],
    afterPack: async (context) => {
      const targetDir = path.join(context.appOutDir, 'resources', 'calculator-engine')
      await mkdir(targetDir, { recursive: true })
      await copyFile(path.join(calculatorStage, 'StudyFlow.CalculatorEngine.exe'), path.join(targetDir, 'StudyFlow.CalculatorEngine.exe'))
    },
    // The local unsigned build must not rewrite every bundled helper .exe;
    // Windows Defender can hold the calculator binary during that pass.
    // The calculator itself is still packaged as an extra resource.
    win: { ...base.win, signAndEditExecutable: false, artifactName: mainApp ? base.win.artifactName : `Studelyx-Preview-Setup-${stamp}-\${arch}.\${ext}` },
    nsis: { ...base.nsis, ...(!mainApp ? { oneClick: false, allowToChangeInstallationDirectory: true } : {}), runAfterFinish: false },
  },
})
console.log('PRIVATE_INSTALLER_RESULT', JSON.stringify({ stage, artifacts }))
