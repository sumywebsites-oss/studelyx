// Read-only checks through Wrangler's supported auth command. Never log its token/output.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'

const accountId = '4bb71786bc38fcf908d1405712454249'
const worker = 'studelyx-discord-login'
const cwd = fileURLToPath(new URL('../workers/discord-auth/', import.meta.url))
const cli = fileURLToPath(new URL('../workers/discord-auth/node_modules/wrangler/bin/wrangler.js', import.meta.url))

async function main() {
  let credential
  try {
    const { stdout } = await promisify(execFile)(process.execPath, [cli, 'auth', 'token', '--json'], {
      cwd, windowsHide: true, timeout: 30000,
      env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
    })
    credential = JSON.parse(stdout)
    if (credential.type !== 'oauth' || typeof credential.token !== 'string' || !credential.token) throw new Error()
  } catch {
    console.error('Wrangler OAuth is unavailable. No credential or CLI error output was logged.')
    process.exitCode = 1
    return
  }

  async function read(name, path, summarize) {
    try {
      const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/${path}`, {
        headers: { Authorization: `Bearer ${credential.token}` },
        redirect: 'error', signal: AbortSignal.timeout(20000),
      })
      const data = await response.json()
      if (!response.ok || !data.success) return { name, status: response.status, errorCodes: data.errors?.map(item => item.code) }
      return { name, status: response.status, ...summarize(data.result), pagination: data.result_info }
    } catch { return { name, error: 'Request failed; response details omitted.' } }
  }

  const checks = await Promise.all([
    read('workerAccountSettings', 'workers/account-settings', data => ({ defaultUsageModel: data.default_usage_model })),
    read('subscriptions', 'subscriptions', data => ({ subscriptions: data.map(row => ({
      state: row.state, price: row.price, currency: row.currency,
      ratePlan: { id: row.rate_plan?.id, name: row.rate_plan?.public_name, scope: row.rate_plan?.scope },
    })) })),
    read('workerSubdomain', 'workers/subdomain', data => ({ subdomain: data.subdomain })),
    read('existingWorkers', 'workers/scripts', data => ({
      workers: data.map(row => ({ id: row.id, usageModel: row.usage_model })),
      targetExists: data.some(row => row.id === worker),
    })),
    read('loginSettings', `workers/scripts/${worker}/settings`, data => ({
      publicVariables: Object.fromEntries((data.bindings ?? []).filter(row => row.type === 'plain_text'
        && ['AUTH_ENABLED', 'FIREBASE_PROJECT_ID', 'DISCORD_CLIENT_ID', 'PUBLIC_BASE_URL', 'ALLOWED_ORIGINS'].includes(row.name))
        .map(row => [row.name, row.text])),
      secrets: (data.bindings ?? []).filter(row => row.type === 'secret_text').map(row => row.name),
      durableObjects: (data.bindings ?? []).filter(row => row.type === 'durable_object_namespace')
        .map(row => ({ name: row.name, className: row.class_name, scriptName: row.script_name, namespaceId: row.namespace_id })),
      observabilityEnabled: data.observability?.enabled,
    })),
  ])
  credential = undefined
  console.log(JSON.stringify({ accountId, worker, checkedAt: new Date().toISOString(), checks }, null, 2))
}

await main()
