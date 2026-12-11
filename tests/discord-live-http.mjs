// Opt-in real Worker check: creates one short-lived login session, then cancels it.
// No Discord authorization code, identity lookup or Firebase user creation is performed.
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'

const base = 'https://studelyx-discord-login.studelyx-discord-login.workers.dev/'
const origin = 'http://127.0.0.1:5187'
if (process.env.STUDY_DISCORD_LIVE_CHECK !== '1') throw new Error('Set STUDY_DISCORD_LIVE_CHECK=1 only for the approved real Worker check.')
let stage = 'preflight'
const call = (action, options = {}) => fetch(base + '?action=' + action, {
  redirect: 'manual', signal: AbortSignal.timeout(20000), ...options,
})
const json = (value, requestOrigin = origin) => ({ method: 'POST',
  headers: { Origin: requestOrigin, 'Content-Type': 'application/json' }, body: JSON.stringify(value) })
try {
  const blocked = await call('start', json({}, 'https://untrusted.example.test'))
  assert.equal(blocked.status, 403)
  assert.equal(blocked.headers.get('Access-Control-Allow-Origin'), null)
  const preflight = await call('start', { method: 'OPTIONS', headers: { Origin: origin,
    'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' } })
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin)

  stage = 'start'
  const verifier = randomBytes(32).toString('hex')
  const challenge = createHash('sha256').update(verifier).digest('hex')
  const started = await call('start', json({ challenge }))
  assert.equal(started.status, 200)
  assert.equal(started.headers.get('cache-control'), 'no-store')
  const session = await started.json()
  assert.match(session.state, /^[a-f0-9]{64}$/)
  assert.equal(session.browserBinding, true)
  assert.equal(session.authorizeUrl, base + '?action=authorize')
  const input = { state: session.state, verifier }

  stage = 'proof checks'
  const wrongProof = await call('exchange', json({ ...input, verifier: randomBytes(32).toString('hex') }))
  assert.equal(wrongProof.status, 403)
  const callback = base + '?action=callback&error=access_denied&state=' + session.state
  const copied = await fetch(callback, { redirect: 'manual', signal: AbortSignal.timeout(20000) })
  assert.equal(copied.status, 403)

  stage = 'authorize'
  const form = { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(input).toString() }
  const authorized = await call('authorize', form)
  assert.equal(authorized.status, 303)
  const location = new URL(authorized.headers.get('Location'))
  assert.equal(location.origin, 'https://discord.com')
  assert.equal(location.pathname, '/oauth2/authorize')
  assert.equal(location.searchParams.get('client_id'), '1544021272894111784')
  assert.equal(location.searchParams.get('scope'), 'identify')
  assert.equal(location.searchParams.get('redirect_uri'), base + '?action=callback')
  assert.equal(location.searchParams.get('state'), session.state)
  const cookie = authorized.headers.get('set-cookie')
  assert(cookie?.startsWith('__Host-studelyx-discord-'))
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) assert(cookie.includes(flag))
  assert.equal((await call('authorize', form)).status, 409)
  assert.equal((await call('exchange', json(input))).status, 202)

  stage = 'cancel and replay rejection'
  const cookieHeader = cookie.split(';', 1)[0]
  const cancelled = await fetch(callback, { headers: { Cookie: cookieHeader }, redirect: 'manual', signal: AbortSignal.timeout(20000) })
  assert.equal(cancelled.status, 200)
  assert(cancelled.headers.get('set-cookie')?.includes('Max-Age=0'))
  const exchanged = await call('exchange', json(input))
  assert.equal(exchanged.status, 403)
  assert.equal((await exchanged.json()).error, 'login-cancelled')
  const replay = await fetch(callback, { headers: { Cookie: cookieHeader }, redirect: 'manual', signal: AbortSignal.timeout(20000) })
  assert.equal(replay.status, 409)
  console.log('PASS: live Worker origin/preflight, proof binding, Discord redirect parameters, secure cookie, pending exchange, cancellation and replay rejection. One temporary session; no user login or identity data accessed.')
} catch {
  console.error('Live Worker check failed at: ' + stage + '. Session/cookie/response details suppressed.')
  process.exitCode = 1
}
