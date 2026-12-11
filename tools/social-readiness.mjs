// Read-only: social fields + rules only, never users/{uid}/learning documents.
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const project = 'study8-503812'
const require = createRequire(resolve(process.env.FIREBASE_TOOLS_ROOT, 'package.json'))
const auth = require('./lib/auth.js')
const { requireAuth } = require('./lib/requireAuth.js')
const account = auth.getProjectDefaultAccount(process.cwd())
const options = { project, nonInteractive: true, ...account }
await requireAuth(options)
const credentials = account.tokens.expires_at > Date.now() + 60000 ? account.tokens : await auth.getAccessToken(account.tokens.refresh_token, options.authScopes)
async function read(url, body) {
  const response = await fetch(url, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + credentials.access_token, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}), redirect: 'error', signal: AbortSignal.timeout(20000) })
  if (!response.ok) throw new Error('Read failed: HTTP ' + response.status)
  return response.json()
}
try {
  const [billing, release, rows] = await Promise.all([
    read(`https://cloudbilling.googleapis.com/v1/projects/${project}/billingInfo?fields=billingEnabled`),
    read(`https://firebaserules.googleapis.com/v1/projects/${project}/releases/cloud.firestore`),
    read(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents:runQuery`, { structuredQuery: { from: [{ collectionId: 'publicProfiles' }], select: { fields: ['username', 'role', 'publicProfile'].map(fieldPath => ({ fieldPath })) }, limit: 501 } }),
  ])
  const rules = await read('https://firebaserules.googleapis.com/v1/' + release.rulesetName)
  const profiles = rows.filter(row => row.document).map(row => row.document)
  const names = profiles.map(row => row.fields?.username?.stringValue).filter(Boolean)
  const duplicates = [...new Set(names.filter((name, index) => names.indexOf(name) !== index))]
  console.log(JSON.stringify({ project, billingEnabled: billing.billingEnabled, rulesetName: release.rulesetName,
    socialProfiles: profiles.length, scanComplete: profiles.length < 501, duplicateUsernames: duplicates,
    profileRoles: profiles.reduce((out, row) => { const role = row.fields?.role?.stringValue || 'unset'; out[role] = (out[role] || 0) + 1; return out }, {}),
    rules: rules.source?.files?.map(file => ({ name: file.name, content: file.content })) }, null, 2))
} catch (error) { console.error(error.message.startsWith('Read failed:') ? error.message : 'Read-only social check failed; response details suppressed.'); process.exitCode = 1 }
