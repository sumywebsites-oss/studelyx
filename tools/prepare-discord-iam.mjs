// Dedicated, least-privilege setup only. Does not create/download keys, change billing or touch Auth users.
// Run with --apply after checking the owner/project. Without --apply, no cloud writes occur.
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const project = 'study8-503812'
const projectNumber = '784275173153'
const accountId = 'discord-login'
const email = `${accountId}@${project}.iam.gserviceaccount.com`
const member = `serviceAccount:${email}`
const roleId = 'discordLoginAuth'
const roleName = `projects/${project}/roles/${roleId}`
const permissions = ['firebaseauth.users.create', 'firebaseauth.users.get']
const displayName = 'Studelyx Discord login'
const description = 'Dedicated Discord sign-in bridge. Auth lookup/create only; no learning data access.'
const iam = 'https://iam.googleapis.com/v1'
const manager = `https://cloudresourcemanager.googleapis.com/v1/projects/${project}`
const usage = 'https://serviceusage.googleapis.com/v1'
const servicePath = `projects/${projectNumber}/services/iam.googleapis.com`
const apply = process.argv.length === 3 && process.argv[2] === '--apply'

class SetupError extends Error {}
const ensure = (condition, message) => { if (!condition) throw new SetupError(message) }

async function main() {
  ensure(process.argv.length === 2 || apply, 'Use no arguments (read-only) or --apply.')
  const cliRoot = process.env.FIREBASE_TOOLS_ROOT
  ensure(cliRoot, 'Set FIREBASE_TOOLS_ROOT to the installed Firebase CLI directory.')
  const require = createRequire(resolve(cliRoot, 'package.json'))
  const auth = require('./lib/auth.js')
  const { requireAuth } = require('./lib/requireAuth.js')
  const account = auth.getProjectDefaultAccount(process.cwd())
  ensure(account, 'Sign in with firebase login first.')
  const options = { project, nonInteractive: true, ...account }
  await requireAuth(options)
  const tokens = account.tokens.expires_at > Date.now() + 60_000
    ? account.tokens : await auth.getAccessToken(account.tokens.refresh_token, options.authScopes)

  async function request(url, body, allowMissing = false) {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${tokens.access_token}`, 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }),
      redirect: 'error', signal: AbortSignal.timeout(20000),
    })
    const data = await response.json()
    if (allowMissing && response.status === 404) return null
    // Do not print API response bodies or errors that may contain credentials/other principals.
    ensure(response.ok, `Google request failed (HTTP ${response.status}); no response details logged.`)
    return data
  }

  const getPolicy = () => request(`${manager}:getIamPolicy`, { options: { requestedPolicyVersion: 3 } })
  const accountUrl = `${iam}/projects/${project}/serviceAccounts/${email}`
  const roleUrl = `${iam}/${roleName}`
  const [billing, service, existingAccount, existingRole, initialPolicy] = await Promise.all([
    request(`https://cloudbilling.googleapis.com/v1/projects/${project}/billingInfo?fields=billingEnabled`),
    request(`${usage}/${servicePath}?fields=state`),
    request(accountUrl, undefined, true),
    request(roleUrl, undefined, true),
    getPolicy(),
  ])
  ensure(billing.billingEnabled === false, 'Stopped: this setup is restricted to the project without billing.')
  ensure(!existingAccount || (existingAccount.email === email && existingAccount.displayName === displayName
    && existingAccount.description === description && !existingAccount.disabled), 'Existing service account differs; no changes made.')
  ensure(!existingRole || (existingRole.name === roleName && existingRole.title === displayName
    && !existingRole.deleted && existingRole.stage === 'GA'
    && JSON.stringify([...existingRole.includedPermissions].sort()) === JSON.stringify(permissions)),
  'Existing custom role differs; do not overwrite or broaden it.')

  function validateOwnBindings(policy) {
    ensure(policy.etag && Array.isArray(policy.bindings), 'Policy/etag unavailable; refusing to replace permissions.')
    for (const binding of policy.bindings) {
      if (binding.members?.includes(member)) ensure(binding.role === roleName && !binding.condition,
        'Dedicated account has unexpected access; requires review, not automatic changes.')
      if (binding.role === roleName) ensure(!binding.condition && binding.members?.every(item => item === member),
        'Custom role is already shared/conditional; requires review.')
    }
  }
  validateOwnBindings(initialPolicy)
  console.log(JSON.stringify({ project, apply, account: email, permissions, billingEnabled: false,
    plan: { enableIamApi: service.state !== 'ENABLED', createAccount: !existingAccount, createRole: !existingRole,
      bindRole: !initialPolicy.bindings.some(row => row.role === roleName && row.members?.includes(member)) },
    createsKeys: false }, null, 2))
  if (!apply) return

  if (service.state !== 'ENABLED') {
    let operation = await request(`${usage}/${servicePath}:enable`, {})
    ensure(/^operations\/[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(operation.name), 'Unexpected operation name; stopped.')
    for (let attempt = 0; !operation.done && attempt < 20; attempt++) {
      await delay(2000)
      operation = await request(`${usage}/${operation.name}`)
    }
    ensure(operation.done && !operation.error, 'IAM enable operation not confirmed. Do not retry blindly.')
    console.log('IAM API enabled; billing unchanged.')
  }
  if (!existingRole) {
    const role = await request(`${iam}/projects/${project}/roles`, {
      roleId, role: { title: displayName, description, includedPermissions: permissions, stage: 'GA' },
    })
    ensure(role.name === roleName, 'Unexpected custom role result; stopped.')
    console.log('Created dedicated two-permission role.')
  }
  if (!existingAccount) {
    const created = await request(`${iam}/projects/${project}/serviceAccounts`, {
      accountId, serviceAccount: { displayName, description },
    })
    ensure(created.email === email, 'Unexpected service account result; stopped.')
    console.log('Created dedicated service account; no private key created.')
  }
  const policy = await getPolicy()
  validateOwnBindings(policy)
  if (!policy.bindings.some(row => row.role === roleName && row.members?.includes(member))) {
    // Preserve every prior binding, audit config, condition and version. The etag prevents lost concurrent edits.
    const updated = { ...policy, bindings: [...policy.bindings, { role: roleName, members: [member] }] }
    await request(`${manager}:setIamPolicy`, { policy: updated })
    console.log('Added only the dedicated binding, with an etag-protected policy update.')
  }
  const [verifiedPolicy, verifiedRole, verifiedAccount, finalBilling] = await Promise.all([
    getPolicy(), request(roleUrl), request(accountUrl),
    request(`https://cloudbilling.googleapis.com/v1/projects/${project}/billingInfo?fields=billingEnabled`),
  ])
  validateOwnBindings(verifiedPolicy)
  ensure(verifiedPolicy.bindings.some(row => row.role === roleName && row.members?.includes(member)), 'Role binding not confirmed.')
  ensure(JSON.stringify([...verifiedRole.includedPermissions].sort()) === JSON.stringify(permissions), 'Unexpected final permissions.')
  ensure(verifiedAccount.email === email && !verifiedAccount.disabled, 'Service account not confirmed.')
  ensure(finalBilling.billingEnabled === false, 'Billing state changed; stop and review.')
  for (const before of policy.bindings) ensure(verifiedPolicy.bindings.some(after => after.role === before.role
    && JSON.stringify(after.condition) === JSON.stringify(before.condition)
    && before.members.every(value => after.members.includes(value))), 'Previous binding changed; review required.')
  console.log('Verified: two-permission binding, other bindings preserved, billing disabled. No keys or user records created.')
}

try { await main() } catch (error) {
  console.error(error instanceof SetupError ? error.message : 'Setup failed; no raw error/credential output logged.')
  process.exitCode = 1
}
