// Read-only operator check. Uses the existing Firebase CLI login, never prints tokens or client secrets.
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const cliRoot = process.env.FIREBASE_TOOLS_ROOT
if (!cliRoot) throw new Error('Set FIREBASE_TOOLS_ROOT to the installed firebase-tools directory.')
const require = createRequire(resolve(cliRoot, 'package.json'))
const auth = require('./lib/auth.js')
const { requireAuth } = require('./lib/requireAuth.js')
const account = auth.getProjectDefaultAccount(process.cwd())
if (!account) throw new Error('Sign in with firebase login first.')
const project = 'study8-503812', number = '784275173153'
const options = { project, nonInteractive: true, ...account }
await requireAuth(options)
const tokens = account.tokens.expires_at > Date.now() + 60_000
  ? account.tokens : await auth.getAccessToken(account.tokens.refresh_token, options.authScopes)

async function read(name, url, summarize) {
  try {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${tokens.access_token}` }, signal: AbortSignal.timeout(20000) })
    const data = await response.json()
    if (!response.ok) return { name, status: response.status, error: data.error?.status, reason: data.error?.details?.find(item => item.reason)?.reason }
    return { name, status: response.status, ...summarize(data) }
  } catch { return { name, error: 'Request failed or timed out. No response details logged.' } }
}

const result = await Promise.all([
  read('billing', `https://cloudbilling.googleapis.com/v1/projects/${project}/billingInfo?fields=billingEnabled`, data => data),
  read('auth', `https://identitytoolkit.googleapis.com/admin/v2/projects/${project}/config?fields=authorizedDomains,signIn.email,signIn.phoneNumber.enabled,signIn.anonymous.enabled`, data => data),
  read('providers', `https://identitytoolkit.googleapis.com/admin/v2/projects/${project}/defaultSupportedIdpConfigs?pageSize=100&fields=defaultSupportedIdpConfigs(name,enabled,clientId),nextPageToken`, data => ({ providers: (data.defaultSupportedIdpConfigs ?? []).map(row => ({ provider: row.name.split('/').at(-1), enabled: !!row.enabled, clientIdConfigured: !!row.clientId })), more: !!data.nextPageToken })),
  read('functions', `https://cloudfunctions.googleapis.com/v2/projects/${project}/locations/europe-central2/functions?pageSize=100&fields=functions(name,state,serviceConfig.uri),nextPageToken`, data => ({ functions: data.functions ?? [], more: !!data.nextPageToken })),
  read('services', `https://serviceusage.googleapis.com/v1/projects/${number}/services?filter=state:ENABLED&pageSize=200&fields=services(config.name),nextPageToken`, data => ({ enabled: (data.services ?? []).map(row => row.config.name).filter(name => /functions|billing|secret|scheduler|identity|firestore|run.googleapis|artifact|cloudbuild/.test(name)), more: !!data.nextPageToken })),
  read('hosting', `https://firebasehosting.googleapis.com/v1beta1/projects/${project}/sites?fields=sites(name,defaultUrl),nextPageToken`, data => data),
  read('discordSecret', `https://secretmanager.googleapis.com/v1/projects/${project}/secrets?filter=name:DISCORD_CLIENT_SECRET&fields=secrets(name),nextPageToken`, data => ({ exists: (data.secrets ?? []).some(row => row.name.endsWith('/DISCORD_CLIENT_SECRET')) })),
])
console.log(JSON.stringify({ project, checkedAt: new Date().toISOString(), checks: result }, null, 2))
