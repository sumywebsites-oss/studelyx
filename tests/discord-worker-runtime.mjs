// Real workerd/Durable Objects + isolated Chromium. Every provider request is mocked.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { generateKeyPairSync, verify } from 'node:crypto'

const requireWorker = createRequire(new URL('../workers/discord-auth/package.json', import.meta.url))
const { Miniflare, Log, LogLevel } = requireWorker('miniflare')
const { build } = requireWorker('esbuild')
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const root = fileURLToPath(new URL('../', import.meta.url))
const base = 'https://login.example.test/', site = 'http://127.0.0.1:5187'
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const account = { type: 'service_account', project_id: 'demo-studelyx-discord', client_email: 'login@demo-studelyx-discord.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }
const bindings = { AUTH_ENABLED: 'true', FIREBASE_PROJECT_ID: account.project_id, FIREBASE_SERVICE_ACCOUNT: JSON.stringify(account), DISCORD_CLIENT_ID: '123456789012345678', DISCORD_CLIENT_SECRET: 'test-only-secret', PUBLIC_BASE_URL: base, ALLOWED_ORIGINS: site }
let existing = false, minted = 0, revoked = 0, badAuthorize = false
const outboundPaths = []
const outbound = async request => {
  const url = request.url
  outboundPaths.push(new URL(url).hostname + new URL(url).pathname)
  if (url === 'https://discord.com/api/oauth2/token') return Response.json({ access_token: 'test-only-discord-token', token_type: 'Bearer', scope: 'identify' })
  if (url === 'https://discord.com/api/oauth2/token/revoke') { revoked++; return Response.json({}) }
  if (url === 'https://discord.com/api/v10/users/@me') return Response.json({ id: '123456789012345678', username: 'only-test-user', avatar: 'a'.repeat(32) })
  if (url === 'https://oauth2.googleapis.com/token') {
    const form = new URLSearchParams(await request.text()), [head, payload, signature] = form.get('assertion').split('.')
    assert.ok(verify('RSA-SHA256', Buffer.from(head + '.' + payload), publicKey, Buffer.from(signature, 'base64url')))
    return Response.json({ access_token: 'test-google-token', token_type: 'Bearer', expires_in: 3600 })
  }
  const prefix = 'https://identitytoolkit.googleapis.com/v1/projects/demo-studelyx-discord/accounts'
  if (url === prefix + ':lookup') return Response.json(existing ? { users: [{ localId: 'discord_123456789012345678' }] } : {})
  if (url === prefix) {
    const input = await request.json(); assert.equal(input.localId, 'discord_123456789012345678'); assert.equal(input.email, undefined)
    existing = true; return Response.json({ localId: input.localId })
  }
  throw new Error('Unexpected outbound request: test refuses all real network traffic')
}
const bundled = await build({ absWorkingDir: root, entryPoints: ['workers/discord-auth/src/worker.js'], bundle: true, format: 'esm', platform: 'node', target: 'es2022', write: false })
const mf = new Miniflare({ host: '127.0.0.1', cf: false, logRequests: false, log: new Log(LogLevel.ERROR), workers: [{
  config: {
    name: 'discord-test', type: 'worker', compatibilityDate: '2026-08-31', compatibilityFlags: ['nodejs_compat'],
    manifest: { mainModule: 'worker.js', modules: { 'worker.js': { type: 'esm', contents: bundled.outputFiles[0].text } } },
    env: { ...Object.fromEntries(Object.entries(bindings).map(([name, value]) => [name, { type: 'text', value }])), LOGIN: { type: 'durable-object', worker: 'discord-test', exportName: 'DiscordLogin' } },
    exports: { default: { type: 'worker' }, DiscordLogin: { type: 'durable-object', storage: 'sqlite' } },
  },
  dev: { outboundService: { type: 'fetcher', handler: outbound }, stripCfConnectingIp: false },
}] })
const mocks = {
  '@capacitor/core': 'export const Capacitor = { isNativePlatform: () => false }',
  'firebase/auth': `export async function signInWithCustomToken(auth,token){ await window.verifyTestToken(token);return {user:{uid:'discord_123456789012345678'}} }`,
  './firebase': 'export const firebaseAuth = {}',
  './sync': 'export const friendlyFirebaseError = e => e.message; export const readyLoginForFirebaseUser = user => user.uid',
}
const client = await build({ absWorkingDir: root, stdin: { resolveDir: root, contents: `import { signInWithDiscord } from './src/services/discordAuth.ts'; document.querySelector('button').onclick = async () => { document.querySelector('output').textContent='Pending';try{document.querySelector('output').textContent=await signInWithDiscord()}catch(e){document.querySelector('output').textContent=e.message} };` }, bundle: true, format: 'esm', write: false, define: { 'import.meta.env.VITE_DISCORD_AUTH_URL': JSON.stringify(base) }, plugins: [{ name: 'test-boundaries', setup(build) { build.onResolve({ filter: /^(firebase\/auth|@capacitor\/core|\.\/firebase|\.\/sync)$/ }, args => ({ path: args.path, namespace: 'fixture' })); build.onLoad({ filter: /.*/, namespace: 'fixture' }, args => ({ contents: mocks[args.path] })) } }] })
let browser
const responses = []
try {
  await mf.ready
  const blocked = await mf.dispatchFetch(base + '?action=start', { method: 'POST', headers: { Origin: 'https://evil.example.test', 'Content-Type': 'application/json' }, body: '{}' })
  assert.equal(blocked.status, 403)
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || undefined })
  const context = await browser.newContext()
  await context.exposeFunction('verifyTestToken', token => {
    const [head, payload, signature] = token.split('.')
    assert.ok(verify('RSA-SHA256', Buffer.from(head + '.' + payload), publicKey, Buffer.from(signature, 'base64url')))
    assert.equal(JSON.parse(Buffer.from(payload, 'base64url')).uid, 'discord_123456789012345678'); minted++
  })
  let lastState
  async function routeAll(route) {
    const request = route.request(), url = new URL(request.url())
    if (url.href === site + '/discord-test') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><title>Isolated Discord test</title><button>Discord test login</button><output></output><script type="module" src="/fixture.js"></script>' })
    if (url.href === site + '/fixture.js') return route.fulfill({ contentType: 'text/javascript', body: client.outputFiles[0].text })
    if (url.origin === new URL(base).origin) {
      const headers = { ...request.headers(), 'CF-Connecting-IP': '192.0.2.10' }
      const response = await mf.dispatchFetch(url.href, { method: request.method(), headers, body: request.postData() || undefined, redirect: 'manual' })
      responses.push({ action: url.searchParams.get('action'), status: response.status })
      let body = await response.text()
      if (url.searchParams.get('action') === 'start' && response.status === 200) {
        const session = JSON.parse(body); lastState = session.state
        if (badAuthorize) { session.authorizeUrl = 'https://evil.test/?action=authorize'; body = JSON.stringify(session) }
      }
      if (response.status === 303) {
        // Playwright routes only the first URL in a redirected request chain. Start a
        // separate fixture navigation so Discord is intercepted rather than contacted.
        const next = new URL(response.headers.get('Location'))
        assert.equal(next.origin, 'https://discord.com')
        const returnedHeaders = Object.fromEntries(response.headers)
        delete returnedHeaders.location
        returnedHeaders['content-type'] = 'text/html'
        return route.fulfill({ status: 200, headers: returnedHeaders, body: '<!doctype html><meta http-equiv="refresh" content="0;url=' + next.href.replaceAll('&', '&amp;') + '">' })
      }
      return route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body })
    }
    if (url.origin === 'https://discord.com' && url.pathname === '/oauth2/authorize') {
      assert.equal(url.searchParams.get('scope'), 'identify')
      assert.equal(url.searchParams.get('redirect_uri'), base + '?action=callback')
      const state = url.searchParams.get('state'); assert.match(state, /^[a-f0-9]{64}$/)
      return route.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset="utf-8"><title>Fake Discord consent</title><h1>Test consent — no real account</h1><form action="${base}" method="get"><input type="hidden" name="action" value="callback"><input type="hidden" name="state" value="${state}"><button name="code" value="test-code">Confirm test</button><button name="error" value="access_denied">Cancel test</button></form>` })
    }
    await route.abort('blockedbyclient')
  }
  await context.route('**/*', routeAll)
  const page = await context.newPage()
  await page.goto(site + '/discord-test')
  const open = async () => {
    const [popup] = await Promise.all([context.waitForEvent('page'), page.getByRole('button', { name: 'Discord test login' }).click()])
    await popup.waitForURL('https://discord.com/oauth2/authorize?**')
    return popup
  }
  let popup = await open()
  // A callback copied into an unrelated browser has no proof cookie and cannot redeem the session.
  const stranger = await browser.newContext(); await stranger.route('**/*', routeAll)
  const other = await stranger.newPage()
  const copied = await other.goto(base + '?action=callback&state=' + lastState + '&code=test-code')
  assert.equal(copied.status(), 403); assert.equal(minted, 0)
  await stranger.close()
  await popup.getByRole('button', { name: 'Confirm test' }).click()
  await page.waitForFunction(() => document.querySelector('output').textContent !== 'Pending')
  assert.equal(await page.locator('output').textContent(), 'discord_123456789012345678')
  assert.equal(minted, 1); assert.equal(revoked, 1)
  popup = await open(); await popup.getByRole('button', { name: 'Cancel test' }).click()
  await page.waitForFunction(() => document.querySelector('output').textContent.includes('отменён'))
  assert.equal(minted, 1)
  popup = await open(); await popup.close()
  await page.waitForFunction(() => document.querySelector('output').textContent.includes('закрыто'))
  badAuthorize = true
  await page.getByRole('button', { name: 'Discord test login' }).click()
  await page.waitForFunction(() => document.querySelector('output').textContent.includes('Неверный ответ'))
  assert.equal(minted, 1)
  console.log('PASS: real local workerd + SQLite Durable Object + isolated Chromium popup. Browser-proof POST, secure cookie callback, copied-link rejection, RSA token signature, return to original client, denial/close/malicious-endpoint rejection. All Discord/Google/Firebase responses mocked; no cloud deployment or real account login.')
} catch (error) {
  console.error('Fixture response statuses:', responses)
  console.error('Fixture outbound paths:', outboundPaths)
  if (browser) for (const ctx of browser.contexts()) for (const tab of ctx.pages()) console.error('Fixture visible text:', (await tab.locator('body').innerText().catch(() => '')).slice(0, 600))
  throw error
} finally { await browser?.close(); await mf.dispose() }
