// Initial setup only: one restricted Firebase Auth service identity, no IAM role/key.
// Password generated in memory and sent straight to the Worker Secret over HTTPS.
import { randomBytes } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createAuth } from '../workers/community/src/auth.js'

export const target = { project: 'study8-503812', account: '4bb71786bc38fcf908d1405712454249', worker: 'studelyx-community', uid: '__studelyx_social_v1', email: 'social-service-v1@studelyx.invalid', secret: 'SOCIAL_SERVICE_CREDENTIAL' }
const ensure = (condition, message) => { if (!condition) throw new Error(message) }
export async function provision({ google, cloudflare, probe, apply = false }) {
  const [billing, settings, secrets, users] = await Promise.all([
    google(`https://cloudbilling.googleapis.com/v1/projects/${target.project}/billingInfo?fields=billingEnabled`), cloudflare('settings'), cloudflare('secrets'),
    google(`https://identitytoolkit.googleapis.com/v1/projects/${target.project}/accounts:lookup`, 'POST', { localId: [target.uid] }),
  ])
  ensure(billing.billingEnabled === false, 'Firebase billing must stay disabled.')
  const value = name => settings.bindings?.find(row => row.type === 'plain_text' && row.name === name)?.text
  ensure(value('SOCIAL_ENABLED') === 'false' && value('FIREBASE_PROJECT_ID') === target.project && value('SERVICE_UID') === target.uid, 'Unexpected or enabled Worker; no changes made.')
  if (secrets.some(row => row.name === target.secret)) {
    ensure(users.users?.length === 1 && users.users[0].localId === target.uid && users.users[0].email === target.email && !users.users[0].disabled, 'Existing service identity differs; operator review required.')
    return { status: 'already-configured' }
  }
  ensure(!users.users?.length, 'Service UID exists without the secret; refusing to replace or reset it.')
  if (!apply) return { status: 'ready', createsIdentity: false }
  const password = randomBytes(40).toString('base64url')
  let created = false, uploadStarted = false
  try {
    const result = await google(`https://identitytoolkit.googleapis.com/v1/projects/${target.project}/accounts`, 'POST', { localId: target.uid, email: target.email, password, displayName: 'Studelyx community service (not a personal account)', emailVerified: false })
    ensure(result.localId === target.uid, 'New service identity was not confirmed.')
    created = true
    const secret = JSON.stringify({ uid: target.uid, email: target.email, password })
    await probe(secret)
    const again = await cloudflare('secrets')
    ensure(!again.some(row => row.name === target.secret), 'Secret appeared concurrently; no overwrite.')
    uploadStarted = true
    const uploaded = await cloudflare('secrets', 'PUT', { name: target.secret, type: 'secret_text', text: secret })
    ensure(uploaded.name === target.secret, 'Secret upload not confirmed; review before retry.')
    ensure((await cloudflare('secrets')).some(row => row.name === target.secret && row.type === 'secret_text'), 'Secret metadata not confirmed; review before retry.')
    return { status: 'configured', uid: target.uid, createsPersonalAccounts: false, iamChanges: false }
  } catch {
    if (created && !uploadStarted) {
      await google(`https://identitytoolkit.googleapis.com/v1/projects/${target.project}/accounts:delete`, 'POST', { localId: target.uid })
      throw new Error('Setup failed before secret upload; only the newly created technical identity was removed. No personal accounts changed.')
    }
    throw new Error('Setup was not confirmed. Do not retry blindly or reset the service identity; check metadata first. Secret/error details suppressed.')
  }
}
async function main() {
  const apply = process.argv[2] === '--apply'
  ensure(process.argv.length === 2 || (apply && process.argv.length === 3), 'Use no args (read-only) or --apply.')
  const require = createRequire(resolve(process.env.FIREBASE_TOOLS_ROOT, 'package.json'))
  const auth = require('./lib/auth.js'), account = auth.getProjectDefaultAccount(process.cwd())
  const options = { project: target.project, nonInteractive: true, ...account }
  await require('./lib/requireAuth.js').requireAuth(options)
  const tokens = account.tokens.expires_at > Date.now() + 60000 ? account.tokens : await auth.getAccessToken(account.tokens.refresh_token, options.authScopes)
  const cli = fileURLToPath(new URL('../workers/discord-auth/node_modules/wrangler/bin/wrangler.js', import.meta.url))
  const { stdout } = await promisify(execFile)(process.execPath, [cli, 'auth', 'token', '--json'], { windowsHide: true, timeout: 30000, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } })
  const cloudToken = JSON.parse(stdout)
  ensure(cloudToken.type === 'oauth' && cloudToken.token, 'Wrangler OAuth unavailable.')
  const request = async (url, token, method = 'GET', body) => {
    const response = await fetch(url, { method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}), redirect: 'error', signal: AbortSignal.timeout(20000) })
    ensure(response.ok, 'Provider request failed: HTTP ' + response.status + '. No response details logged.')
    return response.json()
  }
  const google = (url, method, body) => request(url, tokens.access_token, method, body)
  const cloudflare = async (path, method, body) => {
    const result = await request(`https://api.cloudflare.com/client/v4/accounts/${target.account}/workers/scripts/${target.worker}/${path}`, cloudToken.token, method, body)
    ensure(result.success, 'Cloudflare request not confirmed.'); return result.result
  }
  const probe = async secret => {
    const service = createAuth({ SERVICE_UID: target.uid, FIREBASE_PROJECT_ID: target.project, FIREBASE_API_KEY: 'AIzaSyCHfstozDSaWW7rtKmWLoMIQZ9uUVuiFEY', SOCIAL_SERVICE_CREDENTIAL: secret })
    await service.service() // Validates only the new technical account; never prints token.
  }
  console.log(JSON.stringify(await provision({ google, cloudflare, probe, apply })))
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { await main() } catch { console.error('Community provisioning stopped. No credentials or raw provider errors logged; inspect configuration/metadata before another attempt.'); process.exitCode = 1 }
}
