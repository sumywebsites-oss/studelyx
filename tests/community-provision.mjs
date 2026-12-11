import assert from 'node:assert/strict'
import { provision, target } from '../tools/provision-community.mjs'

function fixture(options = {}) {
  const calls = [], secrets = options.secret ? [{ name: target.secret, type: 'secret_text' }] : []
  let user = options.user ? { localId: target.uid, email: target.email } : undefined
  const google = async (url, method = 'GET', body) => {
    calls.push({ url, method })
    if (url.includes('billingInfo')) return { billingEnabled: options.paid ?? false }
    if (url.endsWith('accounts:lookup')) return { users: user ? [user] : [] }
    if (url.endsWith('/accounts') && method === 'POST') {
      assert.equal(body.localId, target.uid); assert.equal(body.email, target.email)
      assert(body.password.length >= 40); assert.equal(body.emailVerified, false)
      user = { localId: body.localId, email: body.email }; return user
    }
    if (url.endsWith('accounts:delete')) { assert.equal(body.localId, target.uid); user = undefined; return {} }
    throw new Error('Unexpected Google request')
  }
  const cloudflare = async (path, method = 'GET', body) => {
    calls.push({ path, method })
    if (path === 'settings') return { bindings: Object.entries({ SOCIAL_ENABLED: 'false', FIREBASE_PROJECT_ID: target.project, SERVICE_UID: target.uid }).map(([name, text]) => ({ name, text, type: 'plain_text' })) }
    if (path === 'secrets' && method === 'GET') return [...secrets]
    assert.equal(path, 'secrets'); assert.equal(method, 'PUT'); assert.equal(body.name, target.secret)
    const value = JSON.parse(body.text)
    assert.equal(value.uid, target.uid); assert.equal(value.email, target.email); assert(value.password.length >= 40)
    if (options.uploadFails) throw new Error('Uncertain provider response')
    secrets.push({ name: target.secret, type: 'secret_text' }); return secrets[0]
  }
  const probe = async secret => { assert.equal(JSON.parse(secret).uid, target.uid); if (options.probeFails) throw new Error('Probe failed') }
  return { google, cloudflare, probe, calls, user: () => user }
}

let f = fixture()
assert.equal((await provision(f)).status, 'ready'); assert(!f.user())
assert(!f.calls.some(call => call.url?.endsWith('/accounts') || call.method === 'PUT'))
f = fixture(); assert.equal((await provision({ ...f, apply: true })).status, 'configured'); assert(f.user())
assert.equal((await provision({ ...f, apply: true })).status, 'already-configured')
assert.equal(f.calls.filter(call => call.url?.endsWith('/accounts')).length, 1)
for (const options of [{ paid: true }, { user: true }, { secret: true }]) {
  f = fixture(options); await assert.rejects(provision({ ...f, apply: true }))
  assert(!f.calls.some(call => call.url?.endsWith('/accounts') || call.method === 'PUT'))
}
f = fixture({ probeFails: true }); await assert.rejects(provision({ ...f, apply: true }), /newly created technical/); assert(!f.user())
f = fixture({ uploadFails: true }); await assert.rejects(provision({ ...f, apply: true }), /not confirmed/); assert(f.user())
assert(!f.calls.some(call => call.url?.endsWith('accounts:delete')))
console.log('PASS: provisioning dry-run, free-only guard, exact UID/secret targeting, idempotence, collisions, safe pre-upload rollback and uncertain-upload preservation; no network.')
