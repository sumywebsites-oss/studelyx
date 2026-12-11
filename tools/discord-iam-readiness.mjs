// Read-only IAM readiness for the dedicated Discord identity. No keys are read or created.
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const cliRoot = process.env.FIREBASE_TOOLS_ROOT
if (!cliRoot) throw new Error('Set FIREBASE_TOOLS_ROOT to the installed firebase-tools directory.')
const require = createRequire(resolve(cliRoot, 'package.json'))
const auth = require('./lib/auth.js')
const { requireAuth } = require('./lib/requireAuth.js')
const project = 'study8-503812'
const serviceAccount = `discord-login@${project}.iam.gserviceaccount.com`
const role = `projects/${project}/roles/discordLoginAuth`
const account = auth.getProjectDefaultAccount(process.cwd())
if (!account) throw new Error('Sign in with firebase login first.')
const options = { project, nonInteractive: true, ...account }
await requireAuth(options)
const tokens = account.tokens.expires_at > Date.now() + 60_000
  ? account.tokens : await auth.getAccessToken(account.tokens.refresh_token, options.authScopes)

async function read(name, url, summarize, body) {
  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${tokens.access_token}`, 'Content-Type': 'application/json' },
      ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
      redirect: 'error', signal: AbortSignal.timeout(20000),
    })
    const data = await response.json()
    if (!response.ok) return { name, status: response.status, error: data.error?.status, reason: data.error?.details?.find(item => item.reason)?.reason }
    return { name, status: response.status, ...summarize(data) }
  } catch { return { name, error: 'Request failed; response details omitted.' } }
}

const checks = await Promise.all([
  read('billing', `https://cloudbilling.googleapis.com/v1/projects/${project}/billingInfo?fields=billingEnabled`, data => data),
  read('iamApi', `https://serviceusage.googleapis.com/v1/projects/784275173153/services/iam.googleapis.com?fields=state`, data => data),
  read('operatorPermissions', `https://cloudresourcemanager.googleapis.com/v1/projects/${project}:testIamPermissions`, data => data, {
    permissions: ['iam.serviceAccounts.create', 'iam.serviceAccounts.get', 'iam.serviceAccountKeys.create',
      'iam.roles.create', 'iam.roles.get', 'resourcemanager.projects.getIamPolicy',
      'resourcemanager.projects.setIamPolicy', 'serviceusage.services.enable'],
  }),
  read('dedicatedServiceAccount', `https://iam.googleapis.com/v1/projects/${project}/serviceAccounts/${serviceAccount}?fields=name,email,disabled`, data => data),
  read('dedicatedRole', `https://iam.googleapis.com/v1/${role}?fields=name,includedPermissions,deleted,stage`, data => data),
])
console.log(JSON.stringify({ project, checkedAt: new Date().toISOString(), checks }, null, 2))
