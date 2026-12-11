// Builds a short-lived production compatibility ruleset from the strict,
// emulator-tested source. It never edits firestore.community.rules.
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const strictPath = join(root, 'firestore.community.rules')
const strictHelper = 'function legacySocialClient() { return false; }'
const compatibilityHelper = 'function legacySocialClient() { return request.time < timestamp.date(2026, 10, 15); }'
const deploy = process.argv.includes('--deploy')
const strict = await readFile(strictPath, 'utf8')

if (strict.split(strictHelper).length !== 2) throw new Error('Strict legacy helper is missing or duplicated')
if ((strict.match(/legacySocialClient\(\)/g) || []).length !== 4) throw new Error('Expected exactly three guarded legacy create rules')

const compatibility = strict.replace(strictHelper, compatibilityHelper)
if (!compatibility.includes(compatibilityHelper)) throw new Error('Compatibility helper was not generated')
const digest = createHash('sha256').update(compatibility).digest('hex')

if (!deploy) {
  console.log(`PASS: compatibility rules generated in memory; SHA-256 ${digest}; legacy publishing expires 2026-10-15; strict source unchanged.`)
  process.exit(0)
}

const directory = await mkdtemp(join(tmpdir(), 'studelyx-community-rules-'))
try {
  const rulesPath = join(directory, 'firestore.rules')
  const configPath = join(directory, 'firebase.json')
  await writeFile(rulesPath, compatibility, 'utf8')
  await writeFile(configPath, JSON.stringify({ firestore: { database: '(default)', location: 'europe-central2', rules: 'firestore.rules' } }, null, 2), 'utf8')
  const npxArgs = ['--yes', 'firebase-tools', 'deploy', '--only', 'firestore:rules', '--project', 'study8-503812', '--config', configPath, '--non-interactive']
  const command = process.platform === 'win32' ? process.execPath : 'npx'
  const args = process.platform === 'win32'
    ? [join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npx-cli.js'), ...npxArgs]
    : npxArgs
  const code = await new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: directory, stdio: 'inherit', windowsHide: true })
    child.once('error', reject)
    child.once('exit', value => resolve(value ?? 1))
  })
  if (code !== 0) throw new Error(`Firebase rules deployment failed with exit code ${code}`)
  console.log(`PASS: compatibility rules deployed; SHA-256 ${digest}; strict source unchanged. Deploy the canonical rules after the 1.0.4_1 migration window.`)
} finally {
  await rm(directory, { recursive: true, force: true })
}
