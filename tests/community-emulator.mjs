// Actual workerd + SQLite limits + Auth/Firestore emulators; no production network.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { encode } from '../workers/community/src/firestore.js'
import { createAuth } from '../workers/community/src/auth.js'
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8088'
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9098'
const project = 'demo-studelyx-community', apiKey = 'demo-key', site = 'http://127.0.0.1:5187'
const requireAdmin = createRequire(new URL('../functions/package.json', import.meta.url))
const app = requireAdmin('firebase-admin/app').initializeApp({ projectId: project })
const adminAuth = requireAdmin('firebase-admin/auth').getAuth(app)
const db = requireAdmin('firebase-admin/firestore').getFirestore(app)
const root = `http://127.0.0.1:8088/v1/projects/${project}/databases/(default)/documents`
const service = { uid: '__studelyx_social_v1', email: 'social-service-v1@studelyx.invalid', password: 'Emulator-only-technical-password-12345678901234567890' }
const env = { SOCIAL_ENABLED: 'true', FIREBASE_PROJECT_ID: project, FIREBASE_API_KEY: apiKey, SERVICE_UID: service.uid, SOCIAL_SERVICE_CREDENTIAL: JSON.stringify(service), ALLOWED_ORIGINS: site }
let outboundCount = 0
const rewrite = async (url, options) => {
  outboundCount++
  const target = new URL(url)
  if (target.hostname === 'identitytoolkit.googleapis.com') return fetch('http://127.0.0.1:9098/identitytoolkit.googleapis.com' + target.pathname + target.search, options)
  if (target.hostname === 'firestore.googleapis.com' && target.pathname.includes('/projects/' + project + '/')) {
    const response = await fetch('http://127.0.0.1:8088' + target.pathname + target.search, options)
    return response
  }
  throw new Error('Test refuses all production/external requests')
}
const requireWorker = createRequire(new URL('../workers/discord-auth/package.json', import.meta.url))
const { Miniflare, Log, LogLevel } = requireWorker('miniflare')
const bundle = await requireWorker('esbuild').build({ absWorkingDir: fileURLToPath(new URL('../', import.meta.url)), entryPoints: ['workers/community/src/worker.js'], bundle: true, write: false, format: 'esm', platform: 'node', target: 'es2022' })
const bundleText = bundle.outputFiles[0].text
await adminAuth.createUser(service).catch(error => { if (error.code !== 'auth/uid-already-exists') throw error })
const mf = new Miniflare({ host: '127.0.0.1', cf: false, logRequests: false, log: new Log(LogLevel.ERROR), workers: [{
  config: { name: 'community-test', type: 'worker', compatibilityDate: '2026-08-31', compatibilityFlags: ['nodejs_compat'],
    manifest: { mainModule: 'worker.js', modules: { 'worker.js': { type: 'esm', contents: bundleText } } },
    env: { ...Object.fromEntries(Object.entries(env).map(([k, value]) => [k, { type: 'text', value }])), COMMUNITY: { type: 'durable-object', worker: 'community-test', exportName: 'Community' } },
    exports: { default: { type: 'worker' }, Community: { type: 'durable-object', storage: 'sqlite' } } },
  dev: { stripCfConnectingIp: false, outboundService: { type: 'fetcher', handler: async request => rewrite(request.url, { method: request.method, headers: request.headers, body: request.method === 'GET' ? undefined : await request.text(), redirect: 'manual' }) } },
}] })
const run = Date.now().toString(36)
async function account(label) {
  const response = await rewrite('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + apiKey, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: `${label}.${run}@example.test`, password: 'Emulator-password-123!', returnSecureToken: true }) })
  const data = await response.json(); assert(response.ok)
  return { uid: data.localId, token: data.idToken }
}
let ip = 1
async function response(who, operation, data = {}, origin = site) {
  return mf.dispatchFetch('https://community.example.test/', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.' + ip++, ...(who ? { Authorization: 'Bearer ' + who.token } : {}) }, body: JSON.stringify({ ...data, operation }) })
}
async function call(who, operation, data) {
  const res = await response(who, operation, data); const body = await res.json()
  if (!res.ok) throw new Error(body.error.code + ': ' + body.error.message)
  return body.result
}
async function write(who, path, value) {
  return fetch(root + '/' + path, { method: 'PATCH', headers: { Authorization: 'Bearer ' + who.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: encode(value).mapValue.fields }) })
}
try {
  await mf.ready
  const [a, b, c] = await Promise.all(['alice', 'bob', 'cara'].map(account))
  const unauthenticated = await response(null, 'checkUsername', { username: 'free_name' })
  assert.equal(unauthenticated.status, 401, await unauthenticated.text())
  assert.equal((await response(a, 'checkUsername', { username: 'free_name' }, 'https://evil.test')).status, 403)
  for (const [who, label] of [[a, 'alice'], [b, 'bob'], [c, 'cara']]) {
    const name = run + '_' + label
    await call(who, 'reserveUsername', { username: name })
    const res = await write(who, 'publicProfiles/' + who.uid, { uid: who.uid, username: name, displayName: label, role: 'user', publicProfile: true, profileVisibility: 'everyone', statisticsVisibility: 'nobody', lastSeenVisibility: 'nobody', averageGrade: 12, lastSeenAt: 'SECRET_PRESENCE', presenceStatus: 'online', confirmedFriendIds: [], friendIds: [] })
    assert.equal(res.status, 200, 'Own profile publication after server reservation')
  }
  console.log('PASS: real REST service authentication, transactions, profile publication and basic HTTP denial.')
  const hit = await call(a, 'profile', { uid: c.uid })
  assert.equal(hit.uid, c.uid); assert.equal(hit.averageGrade, undefined); assert.equal(hit.lastSeenAt, undefined)
  assert.equal((await call(a, 'search', { query: run + '_car' }))[0].uid, c.uid)
  await assert.rejects(call(a, 'reserveUsername', { username: run + '_bob' }), /already-exists/)
  const [raceA, raceB] = await Promise.all(['race-a', 'race-b'].map(account))
  const race = await Promise.allSettled([call(raceA, 'reserveUsername', { username: run + '_race' }), call(raceB, 'reserveUsername', { username: run + '_race' })])
  assert.equal(race.filter(x => x.status === 'fulfilled').length, 1, 'Single concurrent name owner')
  await assert.rejects(call(a, 'reserveUsername', { username: run + '_changed' }), /failed-precondition/, 'Username changes are limited to once per 30 days')
  assert.equal((await call(a, 'search', { query: 'ST-' + c.uid }))[0].uid, c.uid, 'Exact persistent ID search')
  await db.doc('publicProfiles/' + b.uid).update({ publicProfile: false, profileVisibility: 'friends', friendIds: [a.uid] })
  assert.equal(await call(a, 'profile', { uid: b.uid }), null)
  await call(a, 'friendAction', { targetUid: b.uid, action: 'request' })
  await assert.rejects(call(c, 'friendAction', { targetUid: a.uid, action: 'accept' }), /failed-precondition/)
  assert.equal((await call(b, 'friendRequests'))[0].from, a.uid)
  await call(b, 'friendAction', { targetUid: a.uid, action: 'accept' })
  assert.equal((await call(a, 'friends'))[0].uid, b.uid)
  assert.equal((await call(b, 'friends'))[0].uid, a.uid)
  assert.equal((await call(a, 'profile', { uid: b.uid })).uid, b.uid)
  await call(a, 'friendAction', { targetUid: b.uid, action: 'remove' })
  assert.equal((await call(b, 'friends')).length, 0)
  await call(b, 'friendAction', { targetUid: a.uid, action: 'block' })
  await assert.rejects(call(a, 'friendAction', { targetUid: b.uid, action: 'request' }), /permission-denied/)
  await call(b, 'friendAction', { targetUid: a.uid, action: 'unblock' })
  await db.doc('publicProfiles/' + b.uid).update({ friendRequestVisibility: 'nobody' })
  await assert.rejects(call(a, 'friendAction', { targetUid: b.uid, action: 'request' }), /permission-denied/)
  assert.equal((await write(a, 'usernames/stolen', { uid: a.uid })).status, 403)
  const own = (await db.doc('publicProfiles/' + a.uid).get()).data()
  assert.equal((await write(a, 'publicProfiles/' + a.uid, { ...own, role: 'admin' })).status, 403)
  assert.equal((await write(a, 'publicProfiles/' + a.uid, { ...own, confirmedFriendIds: [c.uid] })).status, 403)
  const serviceAuth = createAuth(env, { fetchFn: rewrite })
  const technical = { token: await serviceAuth.service() }
  await db.doc('users/' + a.uid + '/profiles/private').set({ privateNote: 'NEVER_RETURN_LEARNING_DATA' })
  for (const who of [technical, b]) assert.equal((await fetch(root + '/users/' + a.uid + '/profiles/private', { headers: { Authorization: 'Bearer ' + who.token } })).status, 403)
  assert.equal((await write(technical, 'users/' + service.uid + '/profiles/own', { privateNote: 'no' })).status, 403)
  assert.equal((await write(technical, 'publicProfiles/' + a.uid, { ...own, role: 'admin' })).status, 403)
  await assert.rejects(serviceAuth.verify(technical.token), /особистий/)
  const batch = db.batch(), manyIds = Array.from({ length: 200 }, (_, i) => `many_${run}_${i}`)
  for (const id of manyIds) batch.set(db.doc('publicProfiles/' + id), { uid: 'stored-id-must-not-win', id: 'spoofed', username: id, displayName: 'Synthetic friend', publicProfile: false, profileVisibility: 'friends', confirmedFriendIds: [a.uid], averageGrade: 12, statisticsVisibility: 'nobody' })
  batch.update(db.doc('publicProfiles/' + a.uid), { confirmedFriendIds: manyIds })
  await batch.commit()
  outboundCount = 0
  const many = await call(a, 'friends')
  assert.equal(many.length, 200); assert(many.every(row => manyIds.includes(row.uid) && row.averageGrade === undefined))
  assert(outboundCount < 50, '200 friends must fit the free per-request subrequest limit')
  console.log('PASS: 200 friends retrieved with', outboundCount, 'outbound calls; hidden fields and stored ID spoofing remain protected.')
  const anon = await rewrite('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + apiKey, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }) })
  const anonBody = await anon.json()
  assert.equal((await response({ token: anonBody.idToken }, 'checkUsername', { username: 'guest_name' })).status, 401)
  await adminAuth.updateUser(c.uid, { disabled: true })
  assert.equal((await response(c, 'checkUsername', { username: 'disabled_name' })).status, 401)
  console.log('PASS: actual workerd/SQLite + Firestore Rules + Firebase Auth emulators: collision/race, private projections, mutual friends, spoofed acceptance, remove/block/privacy, anonymous and disabled denial. Technical identity cannot read/write learning records or grant roles. No real user accounts or production requests.')
} finally { await mf.dispose(); await db.terminate(); await requireAdmin('firebase-admin/app').deleteApp(app) }
