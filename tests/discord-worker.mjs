import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { generateKeyPairSync, verify } from 'node:crypto'
import { createDiscordFlow, proofHash } from '../functions/discord-flow.js'
import { createFirebaseAuth } from '../workers/discord-auth/src/firebase-auth.js'
import { createLoginStore } from '../workers/discord-auth/src/storage.js'
import { configuration, createHttpHandler } from '../workers/discord-auth/src/http.js'

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const credentials = { type: 'service_account', project_id: 'demo-studelyx-discord', client_email: 'discord-login@demo-studelyx-discord.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }
const env = { AUTH_ENABLED: 'true', FIREBASE_PROJECT_ID: credentials.project_id, FIREBASE_SERVICE_ACCOUNT: JSON.stringify(credentials), DISCORD_CLIENT_ID: '123456789012345678', DISCORD_CLIENT_SECRET: 'test-only-secret', PUBLIC_BASE_URL: 'https://login.example.test/', ALLOWED_ORIGINS: 'https://study.example.test,http://127.0.0.1:5187' }
let clock = 1_800_000_000_000
const jwt = token => {
  const [head, payload, signature] = token.split('.')
  assert.deepEqual(JSON.parse(Buffer.from(head, 'base64url')), { alg: 'RS256', typ: 'JWT' })
  assert.ok(verify('RSA-SHA256', Buffer.from(head + '.' + payload), publicKey, Buffer.from(signature, 'base64url')))
  return JSON.parse(Buffer.from(payload, 'base64url'))
}
let id = '123456789012345678', disabled = false, failLookup = false, failCreate = false, mismatchedUser = false, oauthCalls = 0, providerCalls = 0, revocations = 0
const users = new Map(), creates = [], requests = []
const firebaseFetch = async (url, options) => {
  requests.push({ url, options })
  assert.equal(options.redirect, 'manual')
  if (url === 'https://oauth2.googleapis.com/token') {
    const assertion = jwt(options.body.get('assertion'))
    assert.equal(assertion.scope, 'https://www.googleapis.com/auth/identitytoolkit')
    assert.equal(assertion.aud, url); assert.equal(assertion.iss, credentials.client_email)
    assert.equal(assertion.exp - assertion.iat, 3600)
    oauthCalls++
    return Response.json({ access_token: 'test-google-token', token_type: 'Bearer', expires_in: 3600 })
  }
  assert.equal(options.headers.Authorization, 'Bearer test-google-token')
  const input = JSON.parse(options.body)
  const root = 'https://identitytoolkit.googleapis.com/v1/projects/demo-studelyx-discord'
  if (url === root + '/accounts:lookup') {
    assert.deepEqual(Object.keys(input), ['localId']); assert.equal(input.localId.length, 1)
    if (failLookup) return Response.json({ error: { message: 'DO-NOT-LEAK-PRIVATE-ERROR' } }, { status: 403 })
    const user = users.get(input.localId[0])
    return Response.json(user ? { users: [{ ...user, disabled, ...(mismatchedUser ? { localId: 'wrong-account' } : {}) }] } : {})
  }
  assert.equal(url, root + '/accounts')
  assert.deepEqual(Object.keys(input).sort(), ['displayName', 'localId', 'photoUrl'])
  if (failCreate) return Response.json({ error: { message: 'PRIVATE' } }, { status: 403 })
  if (users.has(input.localId)) return Response.json({ error: { message: 'DUPLICATE_LOCAL_ID' } }, { status: 400 })
  creates.push(input); users.set(input.localId, input)
  return Response.json({ localId: input.localId })
}
const providerFetch = async url => {
  providerCalls++
  if (url === 'https://discord.com/api/oauth2/token/revoke') { revocations++; return Response.json({}) }
  if (url === 'https://discord.com/api/oauth2/token') return Response.json({ access_token: 'test-discord-token', scope: 'identify', token_type: 'Bearer' })
  assert.equal(url, 'https://discord.com/api/v10/users/@me')
  return Response.json({ id, username: 'name', global_name: 'Public Name', email: 'never-match@example.test', avatar: 'a'.repeat(32) })
}
// Real SQLite, with the same synchronous transaction boundary used by the Durable Object.
const db = new DatabaseSync(':memory:')
let alarm = null
const storage = {
  sql: { exec: (query, ...args) => db.prepare(query).all(...args) },
  transactionSync(fn) { db.exec('BEGIN'); try { const value = fn(); db.exec('COMMIT'); return value } catch (error) { db.exec('ROLLBACK'); throw error } },
  getAlarm: async () => alarm, setAlarm: async time => { alarm = time }, deleteAlarm: async () => { alarm = null },
}
const store = createLoginStore(storage, () => clock)
const auth = createFirebaseAuth(env, { fetchFn: firebaseFetch, now: () => clock })
const flow = createDiscordFlow({ config: configuration(env).flow, store, auth, fetchFn: providerFetch, now: () => clock })
const http = createHttpHandler({ env, flow, store })
const verifier = 'a'.repeat(64)
const request = (action, data, overrides = {}) => new Request(env.PUBLIC_BASE_URL + '?action=' + action, {
  method: 'POST', headers: { Origin: 'https://study.example.test', 'CF-Connecting-IP': '192.0.2.1', 'Content-Type': action === 'authorize' ? 'application/x-www-form-urlencoded' : 'application/json', ...overrides.headers },
  body: action === 'authorize' ? new URLSearchParams(data) : JSON.stringify(data), ...Object.fromEntries(Object.entries(overrides).filter(([name]) => name !== 'headers')),
})
async function start() { const response = await http(request('start', { challenge: proofHash(verifier) })); assert.equal(response.status, 200); return response.json() }
async function authorize(session) {
  const response = await http(request('authorize', { state: session.state, verifier }))
  assert.equal(response.status, 303)
  const url = new URL(response.headers.get('Location'))
  assert.equal(url.origin, 'https://discord.com'); assert.equal(url.searchParams.get('scope'), 'identify')
  assert.equal(url.searchParams.get('redirect_uri'), env.PUBLIC_BASE_URL + '?action=callback')
  assert.ok(!url.href.includes(verifier))
  const cookie = response.headers.get('Set-Cookie')
  for (const attr of ['__Host-', 'HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) assert.ok(cookie.includes(attr))
  return cookie.split(';')[0]
}
const callback = (session, cookie, extra = 'code=test-code') => new Request(env.PUBLIC_BASE_URL + '?action=callback&state=' + session.state + '&' + extra, { headers: { 'CF-Connecting-IP': '192.0.2.1', ...(cookie ? { Cookie: cookie } : {}) } })
const exchange = session => http(request('exchange', { state: session.state, verifier }))

try {
  const preflight = await http(new Request(env.PUBLIC_BASE_URL + '?action=start', { method: 'OPTIONS', headers: { Origin: 'https://study.example.test' } }))
  assert.equal(preflight.status, 204); assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), 'https://study.example.test')
  for (const origin of ['null', 'https://study.example.test.evil.test', 'https://evil.test', '*']) assert.equal((await http(request('start', {}, { headers: { Origin: origin } }))).status, 403)
  assert.equal((await http(request('start', {}, { headers: { 'Content-Type': 'text/plain' } }))).status, 415)
  assert.equal((await http(request('start', { text: 'x'.repeat(4100) }))).status, 413)
  assert.equal((await http(request('start', {}, { body: '{' }))).status, 400)
  const session = await start()
  assert.equal(session.browserBinding, true); assert.equal(session.authorizeUrl, env.PUBLIC_BASE_URL + '?action=authorize')
  assert.equal((await exchange(session)).status, 202)
  assert.equal((await http(callback(session))).status, 403, 'Direct/forwarded callback cannot claim a browser-unbound login')
  assert.equal(providerCalls, 0)
  assert.equal((await http(request('authorize', { state: session.state, verifier }, { headers: { Origin: 'https://evil.test' } }))).status, 403, 'Cross-site form cannot bind victim browser')
  assert.equal((await http(request('authorize', { state: session.state, verifier: 'b'.repeat(64) }))).status, 403)
  const cookie = await authorize(session)
  assert.equal((await http(callback(session, cookie + '-wrong'))).status, 403)
  assert.equal((await http(callback(session))).status, 403, 'State without HttpOnly browser proof fails before contacting Discord')
  assert.equal(providerCalls, 0)
  assert.equal((await http(callback(session, cookie))).status, 200)
  assert.equal(revocations, 1)
  const dataBefore = JSON.stringify(db.prepare('SELECT * FROM sessions').all())
  for (const secret of ['test-discord-token', 'test-google-token', env.DISCORD_CLIENT_SECRET, verifier, 'never-match@example.test']) assert.ok(!dataBefore.includes(secret))
  const concurrent = await Promise.all([exchange(session), exchange(session)])
  assert.deepEqual(concurrent.map(response => response.status).sort(), [200, 409])
  const response = concurrent.find(item => item.status === 200)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  const token = jwt((await response.json()).token)
  assert.equal(token.uid, 'discord_' + id); assert.equal(token.sub, credentials.client_email)
  assert.equal(token.aud, 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit')
  assert.equal(token.exp - token.iat, 300); assert.equal(token.claims, undefined)
  assert.equal(creates.length, 1); assert.equal(oauthCalls, 1, 'Google credential is cached in memory only')
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM sessions').all()).includes('Public Name'))
  assert.equal((await http(callback(session, cookie))).status, 409)
  assert.equal((await http(request('authorize', { state: session.state, verifier }))).status, 409)
  for (const problem of ['disabled', 'lookup', 'mismatch', 'create']) {
    disabled = problem === 'disabled'; failLookup = problem === 'lookup'; mismatchedUser = problem === 'mismatch'; failCreate = problem === 'create'
    if (failCreate) id = '223456789012345678'
    const another = await start(), browserCookie = await authorize(another)
    assert.equal((await http(callback(another, browserCookie))).status, 200)
    const failed = await exchange(another)
    assert.ok(failed.status >= 400); const message = await failed.text()
    assert.ok(!message.includes('PRIVATE')); assert.ok(!message.includes('token'))
    assert.equal((await exchange(another)).status, 409)
  }
  disabled = failLookup = mismatchedUser = failCreate = false
  const cancelled = await start(), cancelledCookie = await authorize(cancelled)
  assert.equal((await http(callback(cancelled, cancelledCookie, 'error=access_denied'))).status, 200)
  assert.equal((await exchange(cancelled)).status, 403)
  const expired = await start(), expiredCookie = await authorize(expired)
  clock += 600001
  assert.equal((await http(callback(expired, expiredCookie))).status, 410)
  assert.equal((await exchange(expired)).status, 410)
  const originalAlarm = alarm
  await start(); assert.equal(alarm, originalAlarm, 'Continuous starts must not postpone cleanup')
  await store.cleanup()
  assert.equal(db.prepare('SELECT count(*) AS n FROM sessions').get().n, 1)
  clock += 86400_001; await store.cleanup()
  assert.equal(db.prepare('SELECT count(*) AS n FROM sessions').get().n, 0)
  assert.equal(db.prepare('SELECT count(*) AS n FROM limits').get().n, 0); assert.equal(alarm, null)
  for (let i = 0; i < 10; i++) await start()
  const limited = await http(request('start', { challenge: proofHash(verifier) }))
  assert.equal(limited.status, 429); assert.equal(limited.headers.get('Retry-After'), '60')
  await assert.rejects(auth.createCustomToken('some-other-user'), /invalid-identity/)
  assert.throws(() => createFirebaseAuth({ ...env, FIREBASE_PROJECT_ID: 'other-project' }), /provider-not-configured/)
  assert.throws(() => configuration({ ...env, ALLOWED_ORIGINS: '*' }), /provider-not-configured/)
  assert.throws(() => configuration({ ...env, PUBLIC_BASE_URL: 'http://login.example.test/' }), /provider-not-configured/)
  const desktopConfig = configuration({ ...env, ALLOW_LOOPBACK_ORIGINS: 'true' })
  assert.equal(desktopConfig.allowOrigin('http://localhost:43187'), true)
  assert.equal(desktopConfig.allowOrigin('http://127.0.0.1:43189'), true)
  assert.equal(desktopConfig.allowOrigin('https://localhost:43187'), false)
  assert.equal(desktopConfig.allowOrigin('http://evil.example.test:43187'), false)
  console.log('PASS: Discord Worker HTTP + real SQLite transactions + verified RSA signatures. Browser-bound POST/cookie flow, origin checks, no forwarded login, identity-only, one-time concurrent claim, disabled/failing accounts, expiry/cleanup, rate limits, private errors. Only in-memory fixtures; no real services contacted.')
} finally { db.close() }
