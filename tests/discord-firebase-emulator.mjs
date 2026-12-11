// Tests the Worker REST adapter against the actual Firebase Auth emulator, never production.
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { initializeApp, deleteApp } from 'firebase/app'
import { getAuth, connectAuthEmulator, signInWithCustomToken, signOut } from 'firebase/auth'
import { createFirebaseAuth } from '../workers/discord-auth/src/firebase-auth.js'

const project = 'demo-studelyx-email', origin = 'http://127.0.0.1:9097'
assert.ok(project.startsWith('demo-'))
const nativeFetch = globalThis.fetch
globalThis.fetch = (input, options) => {
  const url = new URL(typeof input === 'string' ? input : input.url || input)
  assert.equal(url.origin, origin, 'Only local Auth emulator is allowed')
  return nativeFetch(input, options)
}
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const account = { type: 'service_account', project_id: project, client_email: 'discord-test@' + project + '.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }
const adapter = createFirebaseAuth({ FIREBASE_PROJECT_ID: project, FIREBASE_SERVICE_ACCOUNT: JSON.stringify(account) }, { fetchFn: async (address, options) => {
  if (address === 'https://oauth2.googleapis.com/token') return Response.json({ access_token: 'test-only', expires_in: 3600, token_type: 'Bearer' })
  const url = new URL(address)
  assert.equal(url.origin, 'https://identitytoolkit.googleapis.com')
  assert.ok(url.pathname.startsWith('/v1/projects/' + project + '/accounts'))
  return fetch(origin + '/identitytoolkit.googleapis.com' + url.pathname, { ...options, headers: { ...options.headers, Authorization: 'Bearer owner' } })
} })
const app = initializeApp({ projectId: project, apiKey: 'fake-test-key' }, 'discord-adapter-' + Date.now())
const client = getAuth(app); connectAuthEmulator(client, origin, { disableWarnings: true })
const uid = 'discord_' + Date.now() + '12345'
try {
  await assert.rejects(adapter.getUser(uid), { code: 'auth/user-not-found' })
  const created = await adapter.createUser({ uid, displayName: 'Local Discord Test', photoURL: 'https://cdn.discordapp.com/avatars/123456789012345678/' + 'a'.repeat(32) + '.png', email: 'must-not-be-linked@example.test' })
  assert.equal(created.uid, uid); assert.equal(created.disabled, false)
  await assert.rejects(adapter.createUser({ uid, displayName: 'Duplicate' }), { code: 'auth/uid-already-exists' })
  const token = await adapter.createCustomToken(uid)
  const signedIn = (await signInWithCustomToken(client, token)).user
  assert.equal(signedIn.uid, uid); assert.equal(signedIn.email, null); assert.equal(signedIn.displayName, 'Local Discord Test')
  await signOut(client)
  assert.equal((await signInWithCustomToken(client, await adapter.createCustomToken(uid))).user.uid, uid)
  await signOut(client)
  const update = await fetch(origin + '/identitytoolkit.googleapis.com/v1/projects/' + project + '/accounts:update', { method: 'POST', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ localId: uid, disableUser: true }) })
  assert.equal(update.status, 200)
  assert.equal((await adapter.getUser(uid)).disabled, true)
  await assert.rejects(signInWithCustomToken(client, await adapter.createCustomToken(uid)), { code: 'auth/user-disabled' })
  console.log('PASS: real Firebase Auth emulator accepts Worker account lookup/create/custom-token sign-in, preserves UID, never links supplied email, detects duplicate/disabled accounts. Local demo project only; Google credentials mocked. JWT cryptography checked separately.')
} finally { await deleteApp(app) }
