// Opt-in production smoke. Only two unique, private synthetic profiles; exact
// generated targets are verified again before cleanup. Never inspect real users.
import assert from 'node:assert/strict'
import { randomBytes, createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { encode, decode } from '../workers/community/src/firestore.js'
if (process.env.STUDY_COMMUNITY_LIVE_CHECK !== '1') throw new Error('Explicit live-test opt-in required.')
const project = 'study8-503812', base = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents`
const endpoint = 'https://studelyx-community.studelyx-discord-login.workers.dev/', site = 'http://127.0.0.1:5187'
const key = 'AIzaSyCHfstozDSaWW7rtKmWLoMIQZ9uUVuiFEY'
const require = createRequire(resolve(process.env.FIREBASE_TOOLS_ROOT, 'package.json'))
const auth = require('./lib/auth.js'), account = auth.getProjectDefaultAccount(process.cwd())
const options = { project, nonInteractive: true, ...account }
await require('./lib/requireAuth.js').requireAuth(options)
const credentials = account.tokens.expires_at > Date.now() + 60000 ? account.tokens : await auth.getAccessToken(account.tokens.refresh_token, options.authScopes)
const run = 'qat' + randomBytes(8).toString('hex'), created = []
const users = ['a', 'b'].map(suffix => ({ uid: 'smoke_' + run + '_' + suffix, name: run + suffix, email: `${run}.${suffix}@studelyx.invalid` }))
const pair = createHash('sha256').update(users.map(u => u.uid).sort().join('\0')).digest('hex')
let stage = 'health', clean = false
async function request(url, method = 'GET', body, token = credentials.access_token) {
  const res = await fetch(url, { method, redirect: 'error', signal: AbortSignal.timeout(30000), headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return res.status === 204 ? {} : res.json()
}
async function social(user, operation, data = {}, expected = 200) {
  const res = await fetch(endpoint, { method: 'POST', headers: { Origin: site, 'Content-Type': 'application/json', ...(user ? { Authorization: 'Bearer ' + user.token } : {}) }, body: JSON.stringify({ ...data, operation }), redirect: 'error', signal: AbortSignal.timeout(30000) })
  const result = await res.json()
  if (res.status !== expected) console.error('Social diagnostic:', res.status, String(result.error?.code || 'unknown').slice(0, 60), String(result.error?.diagnostic || '').slice(0, 120))
  assert.equal(res.status, expected, 'Social HTTP status')
  return result.result
}
async function cleanup() {
  const targets = users.flatMap(u => [
    ['publicProfiles/' + u.uid, row => row.uid === u.uid],
    ['usernameClaims/' + u.uid, row => row.username === u.name],
    ['usernames/' + u.name, row => row.uid === u.uid],
  ])
  targets.push(['friendRequests/' + pair, row => users.some(u => u.uid === row.from) && users.some(u => u.uid === row.to)])
  for (const [path, verify] of targets) {
    const res = await fetch(base + '/' + path, { headers: { Authorization: 'Bearer ' + credentials.access_token }, redirect: 'error', signal: AbortSignal.timeout(20000) })
    if (res.status === 404) continue
    assert(res.ok); const document = await res.json()
    assert(verify(decode({ mapValue: { fields: document.fields } })), 'Cleanup ownership check')
    await request(base + ':commit', 'POST', { writes: [{ delete: document.name, currentDocument: { updateTime: document.updateTime } }] })
  }
  for (const user of created) {
    const lookup = await request(`https://identitytoolkit.googleapis.com/v1/projects/${project}/accounts:lookup`, 'POST', { localId: [user.uid] })
    assert.equal(lookup.users?.length, 1); assert.equal(lookup.users[0].email, user.email); assert.equal(lookup.users[0].localId, user.uid)
    await request(`https://identitytoolkit.googleapis.com/v1/projects/${project}/accounts:delete`, 'POST', { localId: user.uid })
  }
  clean = true
}
try {
  assert.equal((await request(endpoint + 'health', 'GET', undefined, '')).configured, true)
  await social(null, 'checkUsername', { username: run }, 401)
  const rejected = await fetch(endpoint, { method: 'POST', headers: { Origin: 'https://untrusted.example', 'Content-Type': 'application/json' }, body: '{}' })
  assert.equal(rejected.status, 403)
  for (const user of users) {
    stage = 'temporary account creation'
    const password = randomBytes(40).toString('base64url')
    const createdUser = await request(`https://identitytoolkit.googleapis.com/v1/projects/${project}/accounts`, 'POST', { localId: user.uid, email: user.email, password, emailVerified: false, displayName: 'Temporary community smoke test' })
    assert.equal(createdUser.localId, user.uid); created.push(user)
    const login = await request(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${key}`, 'POST', { email: user.email, password, returnSecureToken: true }, '')
    assert.equal(login.localId, user.uid); user.token = login.idToken
    stage = 'live username reservation'
    await social(user, 'reserveUsername', { username: user.name })
    stage = 'private test profile creation under real rules'
    await request(base + '/publicProfiles/' + user.uid, 'PATCH', { fields: encode({ uid: user.uid, username: user.name, displayName: 'Temporary community test', role: 'user', publicProfile: false, profileVisibility: 'friends', statisticsVisibility: 'nobody', lastSeenVisibility: 'nobody', friendRequestVisibility: 'everyone', averageGrade: 12, presenceStatus: 'online', confirmedFriendIds: [] }).mapValue.fields }, user.token)
  }
  const [a, b] = users
  stage = 'collision and privacy'
  await social(a, 'checkUsername', { username: b.name }, 409)
  assert.equal(await social(a, 'profile', { uid: b.uid }), null)
  assert.equal((await social(a, 'search', { query: run })).some(p => p.uid === b.uid), false)
  const direct = await fetch(base + '/publicProfiles/' + b.uid, { headers: { Authorization: 'Bearer ' + a.token } })
  assert.equal(direct.status, 403)
  stage = 'mutual friend request and acceptance'
  await social(a, 'friendAction', { targetUid: b.uid, action: 'request' })
  assert.equal((await social(b, 'friendRequests'))[0].from, a.uid)
  await social(b, 'friendAction', { targetUid: a.uid, action: 'accept' })
  const friend = (await social(a, 'friends'))[0]
  assert.equal(friend.uid, b.uid); assert.equal(friend.averageGrade, undefined); assert.equal(friend.presenceStatus, undefined)
  stage = 'friend removal'
  await social(a, 'friendAction', { targetUid: b.uid, action: 'remove' })
  assert.equal((await social(b, 'friends')).length, 0)
  assert.equal(await social(a, 'profile', { uid: b.uid }), null)
  console.log('PASS: live Worker/Firebase authentication, atomic name reservation/collision, private profile publication, direct-read denial, pending requests, mutual friends, field privacy and removal.')
} catch {
  console.error('Live check failed at: ' + stage + '. Credentials and raw provider responses suppressed.'); process.exitCode = 1
} finally {
  try { await cleanup() } catch { console.error('Cleanup not fully confirmed; inspect only generated test targets for run ' + run + '.'); process.exitCode = 1 }
  if (clean) console.log('CLEANUP: temporary accounts and exact test-only social records removed; existing users untouched.')
}
