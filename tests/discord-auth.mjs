import assert from 'node:assert/strict'
import { createDiscordFlow, proofHash } from '../functions/discord-flow.js'

const config = { clientId: '123456789012345678', clientSecret: 'test-only-secret', redirectUri: 'https://example.test/discordAuth?action=callback' }
function fixture({ disabled = false, failProvider = false } = {}) {
  const records = new Map(), users = new Map(), requests = [], minted = [], created = []
  let clock = 1_800_000_000_000
  const store = {
    create: async (id, data) => { assert.equal(records.has(id), false); records.set(id, structuredClone(data)) },
    change: async (id, fn) => { const next = fn(records.get(id)); records.set(id, next); return next },
  }
  const auth = {
    getUser: async uid => { if (disabled) return { uid, disabled: true }; if (users.has(uid)) return users.get(uid); throw { code: 'auth/user-not-found' } },
    createUser: async input => { created.push(input); assert.equal(input.email, undefined); users.set(input.uid, input); return input },
    createCustomToken: async uid => { minted.push(uid); return 'test-token-' + uid },
  }
  const fetchFn = async (url, options) => {
    requests.push({ url, options })
    if (url.endsWith('/revoke')) return { ok: true }
    if (url.endsWith('/token')) return { ok: !failProvider, json: async () => ({ access_token: 'private-test-token', token_type: 'Bearer', scope: 'identify' }) }
    assert.equal(url, 'https://discord.com/api/v10/users/@me')
    return { ok: true, json: async () => ({ id: '123456789012345678', username: 'someone', global_name: 'Test Person', email: 'same-as-existing@example.test', verified: true, avatar: 'a'.repeat(32) }) }
  }
  return { flow: createDiscordFlow({ config, store, auth, fetchFn, now: () => clock }), records, requests, minted, created, advance: ms => { clock += ms } }
}
const verifier = 'a'.repeat(64), f = fixture()
const start = await f.flow.start(proofHash(verifier)), url = new URL(start.authorizeUrl)
assert.equal(url.searchParams.get('scope'), 'identify')
assert.equal(url.searchParams.get('state'), start.state)
assert.equal(url.searchParams.get('redirect_uri'), config.redirectUri)
assert.equal(url.searchParams.has('client_secret'), false)
assert.deepEqual(await f.flow.exchange(start.state, verifier), { pending: true })
await assert.rejects(() => f.flow.exchange(start.state, 'b'.repeat(64)), /invalid-proof/)
await assert.rejects(() => f.flow.callback('0'.repeat(64), 'test-code'), /login-expired/)
assert.equal(f.requests.length, 0)
await f.flow.callback(start.state, 'test-code')
assert.ok(f.requests.some(request => request.url.endsWith('/revoke')), 'Token revoked after profile read')
assert.equal(JSON.stringify([...f.records.values()]).includes('private-test-token'), false)
assert.equal(JSON.stringify([...f.records.values()]).includes(config.clientSecret), false)
const concurrent = await Promise.allSettled([1, 2].map(() => f.flow.exchange(start.state, verifier)))
assert.equal(concurrent.filter(result => result.status === 'fulfilled').length, 1)
assert.deepEqual(f.minted, ['discord_123456789012345678'])
assert.equal(f.created[0].email, undefined, 'No email-based account linking')
assert.ok(f.created[0].photoURL.startsWith('https://cdn.discordapp.com/avatars/'))
assert.equal(f.records.get(start.state).identity, undefined, 'No identity retained after consume')
await assert.rejects(() => f.flow.callback(start.state, 'replayed-code'), /login-already-used/)
const cancelled = await f.flow.start(proofHash(verifier))
await f.flow.callback(cancelled.state, undefined, true)
await assert.rejects(() => f.flow.exchange(cancelled.state, verifier), /login-cancelled/)
const expired = await f.flow.start(proofHash(verifier)); f.advance(600_001)
await assert.rejects(() => f.flow.callback(expired.state, 'code'), /login-expired/)
await assert.rejects(() => f.flow.exchange(expired.state, verifier), /login-expired/)
for (const option of [{ disabled: true }, { failProvider: true }]) {
  const g = fixture(option), session = await g.flow.start(proofHash(verifier))
  if (option.failProvider) await assert.rejects(() => g.flow.callback(session.state, 'code'), /provider-exchange-failed/)
  else await g.flow.callback(session.state, 'code')
  await assert.rejects(() => g.flow.exchange(session.state, verifier), option.disabled ? /account-disabled/ : /login-failed/)
  assert.equal(g.minted.length, 0)
}
assert.throws(() => createDiscordFlow({ config: { ...config, redirectUri: 'http://example.test' } }), /provider-not-configured/)
await assert.rejects(() => f.flow.start('not-a-proof'), /invalid-proof/)
console.log('PASS: Discord identity-only OAuth, state/proof, pending, expiry, denial, one-time exchange, replay/concurrent rejection, disabled account, token revocation, no email linking or secret/token persistence. No real provider contacted.')
