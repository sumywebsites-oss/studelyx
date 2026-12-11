// One-time initial provisioning. Secrets stay in memory and travel only to Google/Cloudflare over HTTPS.
// No secret files, environment-variable writes, key output or automatic key rotation.
import { execFile } from 'node:child_process'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import { createFirebaseAuth } from '../workers/discord-auth/src/firebase-auth.js'

export const target = Object.freeze({
  project: 'study8-503812', account: '4bb71786bc38fcf908d1405712454249', worker: 'studelyx-discord-login',
  clientId: '1544021272894111784', email: 'discord-login@study8-503812.iam.gserviceaccount.com',
  role: 'projects/study8-503812/roles/discordLoginAuth', secret: 'FIREBASE_SERVICE_ACCOUNT',
})
const accountPath = `projects/${target.project}/serviceAccounts/${target.email}`
const keysPath = `${accountPath}/keys`
const manager = `https://cloudresourcemanager.googleapis.com/v1/projects/${target.project}`
const iam = 'https://iam.googleapis.com/v1/'
const expectedPermissions = ['firebaseauth.users.create', 'firebaseauth.users.get']
export class ProvisionError extends Error {}
const ensure = (value, message) => { if (!value) throw new ProvisionError(message) }

function verifyWorker(settings) {
  const plain = name => settings.bindings?.find(row => row.name === name && row.type === 'plain_text')?.text
  ensure(plain('AUTH_ENABLED') === 'false', 'Worker must remain disabled while configuring secrets.')
  ensure(plain('DISCORD_CLIENT_ID') === target.clientId && plain('FIREBASE_PROJECT_ID') === target.project,
    'Worker identity/project differs from the expected target.')
}

export async function provisionSigningKey({ google, cloudflare, probe, report = () => {}, apply = false }) {
  const [billing, account, role, policy, keyList, secretList, settings, operator] = await Promise.all([
    google(`https://cloudbilling.googleapis.com/v1/projects/${target.project}/billingInfo?fields=billingEnabled`),
    google(iam + accountPath + '?fields=email,uniqueId,displayName,disabled'),
    google(iam + target.role + '?fields=name,includedPermissions,deleted,stage'),
    google(manager + ':getIamPolicy', 'POST', { options: { requestedPolicyVersion: 3 } }),
    google(iam + keysPath + '?keyTypes=USER_MANAGED&fields=keys(name,keyType,disabled)'),
    cloudflare('secrets'), cloudflare('settings'),
    google(manager + ':testIamPermissions', 'POST', {
      permissions: ['iam.serviceAccountKeys.create', 'iam.serviceAccountKeys.delete', 'iam.serviceAccountKeys.list'],
    }),
  ])
  ensure(billing.billingEnabled === false, 'Stopped: Firebase billing must be disabled.')
  ensure(account.email === target.email && /^\d+$/.test(account.uniqueId) && !account.disabled
    && account.displayName === 'Studelyx Discord login', 'Unexpected signing identity.')
  ensure(role.name === target.role && !role.deleted && role.stage === 'GA'
    && JSON.stringify([...(role.includedPermissions || [])].sort()) === JSON.stringify(expectedPermissions),
  'Dedicated role must contain exactly the two expected permissions.')
  const bindings = policy.bindings?.filter(row => row.members?.includes(`serviceAccount:${target.email}`))
  ensure(bindings?.length === 1 && bindings[0].role === target.role && !bindings[0].condition, 'Unexpected signing identity bindings.')
  verifyWorker(settings)
  ensure(Array.isArray(secretList), 'Secret metadata unavailable.')
  const existingKeys = keyList.keys ?? []
  if (secretList.some(row => row.name === target.secret)) {
    ensure(secretList.some(row => row.name === target.secret && row.type === 'secret_text'), 'Existing signing secret has an unexpected type; do not overwrite it.')
    report('Secret already exists; no key read, created or rotated.')
    return { status: 'already-configured', keys: existingKeys.length }
  }
  ensure(existingKeys.length === 0, 'A user-managed key already exists without the expected secret; review instead of creating another.')
  ensure(['iam.serviceAccountKeys.create', 'iam.serviceAccountKeys.delete', 'iam.serviceAccountKeys.list']
    .every(permission => operator.permissions?.includes(permission)), 'Key creation and safe rollback permissions are required.')
  if (!apply) {
    report('Read-only preflight passed: exact account/role, billing off, Worker disabled, no existing keys/secret.')
    return { status: 'ready', createsKeys: false }
  }

  let createdKeyId, secret, uploaded = false, creationStarted = false
  try {
    creationStarted = true
    const created = await google(iam + keysPath, 'POST', {
      privateKeyType: 'TYPE_GOOGLE_CREDENTIALS_FILE', keyAlgorithm: 'KEY_ALG_RSA_2048',
    })
    const prefix = [accountPath, `projects/${target.project}/serviceAccounts/${account.uniqueId}`]
      .find(value => created.name?.startsWith(value + '/keys/'))
    ensure(prefix, 'Unexpected new key resource; operator review required.')
    const keyId = created.name.slice((prefix + '/keys/').length)
    ensure(/^[a-f0-9]{40}$/.test(keyId), 'Unexpected key identifier; operator review required.')
    createdKeyId = keyId
    ensure(typeof created.privateKeyData === 'string' && created.privateKeyData.length < 20000, 'Missing private key material.')
    secret = Buffer.from(created.privateKeyData, 'base64').toString('utf8')
    created.privateKeyData = undefined
    const parsed = JSON.parse(secret)
    ensure(parsed.type === 'service_account' && parsed.project_id === target.project
      && parsed.client_email === target.email && parsed.private_key_id === createdKeyId
      && parsed.private_key?.startsWith('-----BEGIN PRIVATE KEY-----'), 'New key does not match the dedicated identity.')
    await probe(secret)
    report('Real Firebase read-only lookup succeeded using the dedicated signing identity.')
    // Recheck the disabled target and absence of this binding immediately before the write.
    verifyWorker(await cloudflare('settings'))
    ensure(!(await cloudflare('secrets')).some(row => row.name === target.secret), 'Secret appeared concurrently; refusing to overwrite it.')
    const result = await cloudflare('secrets', 'PUT', { name: target.secret, text: secret, type: 'secret_text' })
    ensure(result?.name === target.secret && result.type === 'secret_text', 'Secret upload result was not confirmed.')
    uploaded = true
    secret = undefined
    ensure((await cloudflare('secrets')).some(row => row.name === target.secret && row.type === 'secret_text'), 'Secret metadata not confirmed.')
    verifyWorker(await cloudflare('settings'))
    report('Signing key stored only as a Worker secret; login remains disabled. No user records created.')
    return { status: 'configured', keyId: createdKeyId }
  } catch {
    secret = undefined
    if (createdKeyId && !uploaded) {
      try {
        // Revoke only this invocation's newly created key, never an existing key or user account.
        await google(iam + keysPath + '/' + createdKeyId, 'DELETE')
        report('Revoked only the newly created key because provisioning did not complete.')
      } catch { throw new ProvisionError('Provisioning incomplete; new key revocation unconfirmed. Review dedicated IAM keys. Do not rerun blindly.') }
      throw new ProvisionError('Provisioning incomplete; new key revoked. Worker remains disabled; review before another attempt.')
    }
    if (uploaded) throw new ProvisionError('Secret upload confirmed, final verification incomplete. Key retained; no automatic rotation. Review the disabled Worker.')
    throw new ProvisionError(creationStarted
      ? 'Key creation outcome unconfirmed. Review dedicated IAM key metadata before retrying.'
      : 'Provisioning preflight failed; no key created.')
  }
}

async function main() {
  const apply = process.argv.length === 3 && process.argv[2] === '--apply'
  ensure(process.argv.length === 2 || apply, 'Use no arguments (read-only) or --apply.')
  ensure(process.env.FIREBASE_TOOLS_ROOT, 'Set FIREBASE_TOOLS_ROOT to the installed Firebase CLI directory.')
  const require = createRequire(resolve(process.env.FIREBASE_TOOLS_ROOT, 'package.json'))
  const auth = require('./lib/auth.js')
  const { requireAuth } = require('./lib/requireAuth.js')
  const login = auth.getProjectDefaultAccount(process.cwd())
  ensure(login, 'Firebase CLI login is required.')
  const options = { project: target.project, nonInteractive: true, ...login }
  await requireAuth(options)
  const tokens = login.tokens.expires_at > Date.now() + 60_000
    ? login.tokens : await auth.getAccessToken(login.tokens.refresh_token, options.authScopes)
  let cfToken
  try {
    const cwd = fileURLToPath(new URL('../workers/discord-auth/', import.meta.url))
    const cli = fileURLToPath(new URL('../workers/discord-auth/node_modules/wrangler/bin/wrangler.js', import.meta.url))
    const { stdout } = await promisify(execFile)(process.execPath, [cli, 'auth', 'token', '--json'], {
      cwd, windowsHide: true, timeout: 30000, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
    })
    const credential = JSON.parse(stdout)
    ensure(credential.type === 'oauth' && credential.token, 'Expected the owner-authorized Wrangler OAuth session.')
    cfToken = credential.token
  } catch { throw new ProvisionError('Wrangler OAuth unavailable; CLI output was not logged.') }

  async function api(url, token, method = 'GET', body) {
    const response = await fetch(url, { method, redirect: 'error', signal: AbortSignal.timeout(20000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    ensure(response.ok, `API request failed (HTTP ${response.status}); response not logged.`)
    return response.status === 204 ? {} : response.json()
  }
  const google = (url, method, body) => api(url, tokens.access_token, method, body)
  const cloudflare = async (path, method, body) => {
    ensure(['settings', 'secrets'].includes(path), 'Unexpected Cloudflare resource.')
    const result = await api(`https://api.cloudflare.com/client/v4/accounts/${target.account}/workers/scripts/${target.worker}/${path}`, cfToken, method, body)
    ensure(result.success, 'Cloudflare request was not confirmed.')
    return result.result
  }
  const probe = async secret => {
    // This reserved-looking, zero-only UID is used only for lookup; no account is created or modified.
    const firebase = createFirebaseAuth({ FIREBASE_PROJECT_ID: target.project, FIREBASE_SERVICE_ACCOUNT: secret })
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        await firebase.getUser('discord_000000000000000000000000000000')
        throw new ProvisionError('Unexpected probe record; no account changes performed.')
      } catch (error) {
        if (error.code === 'auth/user-not-found') return
        if (error instanceof ProvisionError) throw error
        if (attempt < 3) await delay(3000)
      }
    }
    throw new ProvisionError('Real Firebase lookup was not confirmed; do not broaden IAM permissions automatically.')
  }
  const result = await provisionSigningKey({ google, cloudflare, probe, apply, report: message => console.log(message) })
  console.log(JSON.stringify(result))
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { await main() } catch (error) {
    console.error(error instanceof ProvisionError ? error.message : 'Provisioning failed; raw error and credential output suppressed.')
    process.exitCode = 1
  }
}
