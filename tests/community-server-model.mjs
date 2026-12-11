// Free Cloudflare Worker server model against Firebase Auth/Firestore emulators only.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { encode } from '../workers/community/src/firestore.js'

process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8088'
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9098'
const project = 'demo-studelyx-community', apiKey = 'demo-key', site = 'http://127.0.0.1:5187'
const requireAdmin = createRequire(new URL('../functions/package.json', import.meta.url))
const app = requireAdmin('firebase-admin/app').initializeApp({ projectId: project }, 'server-model-' + Date.now())
const adminAuth = requireAdmin('firebase-admin/auth').getAuth(app)
const db = requireAdmin('firebase-admin/firestore').getFirestore(app)
const root = `http://127.0.0.1:8088/v1/projects/${project}/databases/(default)/documents`
const service = { uid: '__studelyx_social_v1', email: 'social-service-v1@studelyx.invalid', password: 'Emulator-only-technical-password-12345678901234567890' }
const env = { SOCIAL_ENABLED: 'true', FIREBASE_PROJECT_ID: project, FIREBASE_API_KEY: apiKey, SERVICE_UID: service.uid, SOCIAL_SERVICE_CREDENTIAL: JSON.stringify(service), ALLOWED_ORIGINS: site }
const rewrite = async (url, options) => {
  const target = new URL(url)
  if (target.hostname === 'identitytoolkit.googleapis.com') return fetch('http://127.0.0.1:9098/identitytoolkit.googleapis.com' + target.pathname + target.search, options)
  if (target.hostname === 'firestore.googleapis.com' && target.pathname.includes('/projects/' + project + '/')) return fetch('http://127.0.0.1:8088' + target.pathname + target.search, options)
  throw new Error('Test refuses all production/external requests')
}
const requireWorker = createRequire(new URL('../workers/discord-auth/package.json', import.meta.url))
const { Miniflare, Log, LogLevel } = requireWorker('miniflare')
const bundle = await requireWorker('esbuild').build({ absWorkingDir: fileURLToPath(new URL('../', import.meta.url)), entryPoints: ['workers/community/src/worker.js'], bundle: true, write: false, format: 'esm', platform: 'node', target: 'es2022' })
const mf = new Miniflare({ host: '127.0.0.1', cf: false, logRequests: false, log: new Log(LogLevel.ERROR), workers: [{
  config: { name: 'community-server-model', type: 'worker', compatibilityDate: '2026-08-31', compatibilityFlags: ['nodejs_compat'],
    manifest: { mainModule: 'worker.js', modules: { 'worker.js': { type: 'esm', contents: bundle.outputFiles[0].text } } },
    env: { ...Object.fromEntries(Object.entries(env).map(([key, value]) => [key, { type: 'text', value }])), COMMUNITY: { type: 'durable-object', worker: 'community-server-model', exportName: 'Community' } },
    exports: { default: { type: 'worker' }, Community: { type: 'durable-object', storage: 'sqlite' } },
  },
  dev: { stripCfConnectingIp: false, outboundService: { type: 'fetcher', handler: async request => rewrite(request.url, { method: request.method, headers: request.headers, body: request.method === 'GET' ? undefined : await request.text(), redirect: 'manual' }) } },
}] })
const run = Date.now().toString(36)
async function account(label) {
  const response = await rewrite('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + apiKey, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: `${label}.${run}@example.test`, password: 'Emulator-password-123!', returnSecureToken: true }) })
  const data = await response.json(); assert(response.ok)
  return { uid: data.localId, token: data.idToken }
}
let ip = 10
async function response(who, operation, data = {}) {
  return mf.dispatchFetch('https://community.example.test/', { method: 'POST', headers: { Origin: site, 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.' + ip++, Authorization: 'Bearer ' + who.token }, body: JSON.stringify({ operation, ...data }) })
}
async function call(who, operation, data = {}) {
  const result = await response(who, operation, data), body = await result.json()
  if (!result.ok) throw new Error(body.error.code + ': ' + body.error.message)
  return body.result
}
async function write(who, path, value) {
  return fetch(root + '/' + path, { method: 'PATCH', headers: { Authorization: 'Bearer ' + who.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: encode(value).mapValue.fields }) })
}

try {
  await mf.ready
  await adminAuth.createUser(service).catch(error => { if (error.code !== 'auth/uid-already-exists') throw error })
  const [admin, owner, member, stranger, nameless] = await Promise.all(['admin-model', 'owner-model', 'member-model', 'stranger-model', 'nameless-model'].map(account))
  for (const [who, label] of [[admin, 'admin'], [owner, 'owner'], [member, 'member'], [stranger, 'stranger']]) {
    const name = `${run}_${label}`
    await call(who, 'reserveUsername', { username: name })
    assert.equal((await write(who, 'publicProfiles/' + who.uid, { uid: who.uid, username: name, displayName: label, role: 'user', publicProfile: true, profileVisibility: 'everyone', commentVisibility: 'everyone', friendRequestVisibility: 'everyone', confirmedFriendIds: [] })).status, 200)
  }
  assert.equal((await write(nameless, 'publicProfiles/' + nameless.uid, { uid: nameless.uid, username: '', displayName: 'Nameless', role: 'user', publicProfile: true, profileVisibility: 'everyone', commentVisibility: 'everyone', confirmedFriendIds: [] })).status, 200, 'Username is optional')
  assert.equal((await call(owner, 'search', { query: 'ST-' + nameless.uid }))[0].uid, nameless.uid)
  await db.doc('publicProfiles/' + admin.uid).update({ role: 'admin' })

  assert.equal((await write(owner, `publicProfiles/${owner.uid}/posts/direct-${run}`, { profileUid: owner.uid, authorUid: owner.uid, authorName: 'owner', text: 'Bypass attempt', createdAt: new Date().toISOString() })).status, 403, 'Direct social publishing is blocked')
  const post = await call(owner, 'profilePostCreate', { profileUid: owner.uid, text: 'Recoverable post' })
  const postPath = `publicProfiles/${owner.uid}/posts/${post.id}`
  assert.equal((await db.doc(postPath).get()).data().text, 'Recoverable post')
  const comment = await call(member, 'profileCommentCreate', { profileUid: owner.uid, text: 'Server checked comment' })
  assert.equal((await db.doc(`publicProfiles/${owner.uid}/comments/${comment.id}`).get()).data().authorUid, member.uid)
  const contentId = 'content-' + run
  await db.doc('appContent/' + contentId).set({ status: 'published', title: 'Release notes' })
  assert.equal((await write(member, `appContent/${contentId}/comments/direct-${run}`, { id: 'direct-' + run, userId: member.uid, text: 'Bypass', createdAt: new Date().toISOString() })).status, 403, 'Direct shared comment publishing is blocked')
  const contentComment = await call(member, 'contentCommentCreate', { contentId, text: 'Audited release comment' })
  assert.equal((await db.doc(`appContent/${contentId}/comments/${contentComment.id}`).get()).data().userId, member.uid)
  const publishedAudit = await db.collection('socialAudit').where('kind', '==', 'social-published').get()
  assert(publishedAudit.docs.some(row => row.data().path === postPath), 'Publishing is written to the audit log')
  assert(publishedAudit.docs.some(row => row.data().path === `appContent/${contentId}/comments/${contentComment.id}`), 'Shared content comments are written to the audit log')
  await assert.rejects(call(stranger, 'trashMove', { kind: 'post', parentId: owner.uid, id: post.id }), /permission-denied/)
  const moved = await call(owner, 'trashMove', { kind: 'post', parentId: owner.uid, id: post.id, days: 7 })
  assert.equal((await db.doc(postPath).get()).exists, false)
  const restored = await Promise.allSettled([call(owner, 'trashRestore', { trashId: moved.trashId }), call(owner, 'trashRestore', { trashId: moved.trashId })])
  assert.equal(restored.filter(item => item.status === 'fulfilled').length, 1, 'Concurrent restore is atomic')
  assert.equal((await db.doc(postPath).get()).data().text, 'Recoverable post')
  const lifecycleAudit = await db.collection('socialAudit').where('targetUid', '==', owner.uid).get()
  assert(lifecycleAudit.docs.some(row => row.data().kind === 'social-removed'))
  assert(lifecycleAudit.docs.some(row => row.data().kind === 'social-restored'))

  const groupId = 'group-' + run, inviteCode = run.toUpperCase().slice(-8).padStart(8, 'A')
  await db.doc('spaces/' + groupId).set({ id: groupId, ownerId: owner.uid, name: 'Server group', memberIds: [owner.uid], memberCount: 1, inviteCode })
  await db.doc(`spaces/${groupId}/members/${owner.uid}`).set({ accountId: owner.uid, role: 'owner', name: 'owner' })
  await db.doc('spaceInvites/' + inviteCode).set({ spaceId: groupId, ownerId: owner.uid })
  await db.doc(`spaces/${groupId}/news/news-${run}`).set({ title: 'Nested record', authorUid: owner.uid })
  assert.equal((await call(member, 'spaceJoin', { code: inviteCode })).spaceId, groupId)
  const left = await call(member, 'trashMove', { kind: 'membership', parentId: groupId, id: member.uid })
  await call(member, 'trashRestore', { trashId: left.trashId })
  assert.equal((await db.doc(`spaces/${groupId}/members/${member.uid}`).get()).data().role, 'student', 'Privileged role is never recovered')
  const groupTrash = await call(owner, 'trashMove', { kind: 'group', parentId: groupId, id: groupId })
  await call(owner, 'trashRestore', { trashId: groupTrash.trashId })
  const groupFinal = await call(owner, 'trashMove', { kind: 'group', parentId: groupId, id: groupId })
  await call(owner, 'trashPurge', { trashId: groupFinal.trashId })
  assert.equal((await db.doc('spaces/' + groupId).get()).exists, false)
  assert.equal((await db.collection(`spaces/${groupId}/members`).get()).empty, true)
  assert.equal((await db.collection(`spaces/${groupId}/news`).get()).empty, true)
  assert.equal((await db.doc('spaceInvites/' + inviteCode).get()).exists, false)

  const complaint = await call(owner, 'reportCreate', { targetKind: 'user', targetUid: stranger.uid, category: 'harassment', reason: 'Repeated harassment in a public profile.' })
  await assert.rejects(call(stranger, 'adminReports'), /permission-denied/)
  const inbox = await call(admin, 'adminReports', { status: 'open' })
  assert(inbox.some(row => row.id === complaint.id && row.targetUid === stranger.uid))
  await call(admin, 'reportResolve', { reportId: complaint.id, status: 'resolved', note: 'Reviewed in emulator' })
  assert((await call(admin, 'adminReports', { status: 'resolved' })).some(row => row.id === complaint.id))
  const moderation = await call(admin, 'moderate', { target: 'ST-' + stranger.uid, kind: 'warning', reason: 'Emulator warning only' })
  assert(moderation.events.some(row => row.kind === 'warning'))
  assert((await call(stranger, 'ownModeration')).events.some(row => row.kind === 'warning'))

  await db.doc('usernameClaims/' + owner.uid).update({ changedAt: new Date(Date.now() - 31 * 86400000).toISOString() })
  await call(owner, 'releaseUsername')
  assert.equal((await db.doc('publicProfiles/' + owner.uid).get()).data().username, '')
  assert.equal((await call(member, 'search', { query: 'ST-' + owner.uid }))[0].uid, owner.uid)
  console.log('PASS: free Worker server model covers server-audited publishing, optional/monthly usernames, ID search, server join, shared trash/restore/purge, reports, admin inbox and moderation. Emulator data only.')
} finally {
  await mf.dispose(); await db.terminate(); await requireAdmin('firebase-admin/app').deleteApp(app)
}
