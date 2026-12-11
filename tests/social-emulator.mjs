import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { initializeApp as clientApp, deleteApp } from 'firebase/app'
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword, signInAnonymously } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, updateDoc, deleteDoc, terminate } from 'firebase/firestore'
const projectId = 'demo-studelyx-social'
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8088'
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9098'
const require = createRequire(new URL('../functions/package.json', import.meta.url))
const { initializeApp } = require('firebase-admin/app')
const { getFirestore: adminFirestore, Timestamp } = require('firebase-admin/firestore')
const admin = adminFirestore(initializeApp({ projectId }))
const sessions = []
const runId = Date.now().toString(36)
const name = suffix => `${runId}_${suffix}`
async function account(label, anonymous = false) {
  const app = clientApp({ projectId, apiKey: 'demo-key', authDomain: projectId + '.firebaseapp.com' }, label + runId)
  const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9098', { disableWarnings: true })
  const authResult = anonymous ? await signInAnonymously(auth) : await createUserWithEmailAndPassword(auth, `${label}.${runId}@example.test`, 'Test-only-password123!')
  const fs = getFirestore(app); connectFirestoreEmulator(fs, '127.0.0.1', 8088)
  const item = { app, auth, fs, uid: authResult.user.uid }
  sessions.push(item)
  return item
}
async function call(user, operation, extra = {}) {
  const response = await fetch(`http://127.0.0.1:5008/${projectId}/europe-central2/socialApi`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.auth.currentUser.getIdToken()}` }, body: JSON.stringify({ data: { operation, ...extra } }) })
  const body = await response.json()
  if (body.error) throw new Error(body.error.status + ': ' + body.error.message)
  return body.result
}
async function profile(user, username, overrides = {}) {
  await call(user, 'reserveUsername', { username })
  await setDoc(doc(user.fs, 'publicProfiles', user.uid), { uid: user.uid, username, displayName: username, role: 'user', publicProfile: true, profileVisibility: 'everyone', statisticsVisibility: 'nobody', lastSeenVisibility: 'nobody', averageGrade: 11, lastSeenAt: new Date().toISOString(), presenceStatus: 'online', friendIds: [], ...overrides })
}
const denied = promise => assert.rejects(promise, /permission|PERMISSION|Недостаточно|недоступно|Запрос/i)
try {
  const [a, b, c, moderator, guest] = await Promise.all(['alice', 'bob', 'cara', 'moderator', 'guest'].map(x => account(x, x === 'guest')))
  await Promise.all([profile(a, name('alice')), profile(b, name('bob'), { profileVisibility: 'friends', publicProfile: false, friendIds: [a.uid] }), profile(c, name('cara')), profile(moderator, name('moderator'))])
  await admin.doc(`publicProfiles/${moderator.uid}`).update({ role: 'admin' })
  await denied(call(a, 'adminCase', { target: b.uid }))
  await assert.rejects(call(guest, 'checkUsername', { username: name('ghost') }), /UNAUTHENTICATED/)
  await call(a, 'checkUsername', { username: 'qwatytsa' })
  await assert.rejects(call(a, 'reserveUsername', { username: name('bob') }), /ALREADY_EXISTS/)
  const reservations = await Promise.allSettled([call(a, 'reserveUsername', { username: name('race') }), call(c, 'reserveUsername', { username: name('race') })])
  assert.equal(reservations.filter(x => x.status === 'fulfilled').length, 1, 'Exactly one concurrent username claimant succeeds')
  await denied(getDoc(doc(a.fs, 'publicProfiles', b.uid)))
  assert.equal(await call(a, 'profile', { uid: b.uid }), null, 'Legacy one-way friend does not unlock profile')
  const projected = await call(a, 'profile', { uid: c.uid })
  assert.equal(projected.averageGrade, undefined); assert.equal(projected.lastSeenAt, undefined); assert.equal(projected.presenceStatus, undefined)
  await denied(updateDoc(doc(a.fs, 'publicProfiles', a.uid), { confirmedFriendIds: [b.uid] }))
  await denied(updateDoc(doc(a.fs, 'publicProfiles', a.uid), { role: 'admin' }))
  await denied(updateDoc(doc(a.fs, 'publicProfiles', a.uid), { username: name('stolen') }))
  await call(a, 'friendAction', { action: 'request', targetUid: b.uid })
  await denied(call(c, 'friendAction', { action: 'accept', targetUid: a.uid }))
  const incoming = await call(b, 'friendRequests'); assert.equal(incoming.length, 1); assert.equal(incoming[0].from, a.uid)
  await call(b, 'friendAction', { action: 'accept', targetUid: a.uid })
  assert.equal((await call(a, 'friends'))[0].uid, b.uid)
  assert.equal((await call(b, 'friends'))[0].uid, a.uid)
  assert.ok(await call(a, 'profile', { uid: b.uid }))
  await call(a, 'friendAction', { action: 'remove', targetUid: b.uid })
  assert.equal((await call(b, 'friends')).length, 0)
  await call(b, 'friendAction', { action: 'block', targetUid: a.uid })
  await denied(call(a, 'friendAction', { action: 'request', targetUid: b.uid }))
  await call(b, 'friendAction', { action: 'unblock', targetUid: a.uid })
  await updateDoc(doc(b.fs, 'publicProfiles', b.uid), { friendRequestVisibility: 'nobody' })
  await denied(call(a, 'friendAction', { action: 'request', targetUid: b.uid }))
  await call(moderator, 'moderate', { target: a.uid, kind: 'warning', reason: 'Test warning only' })
  let notices = await call(a, 'ownModeration'); assert.equal(notices.events[0].kind, 'warning')
  await call(moderator, 'moderate', { target: a.uid, kind: 'posting', days: 1, reason: 'Test posting restriction' })
  const post = { profileUid: a.uid, authorUid: a.uid, authorName: 'Test', text: 'Public test message', createdAt: new Date().toISOString() }
  await denied(setDoc(doc(a.fs, 'publicProfiles', a.uid, 'posts', 'post'), post))
  await setDoc(doc(a.fs, 'users', a.uid, 'profiles', 'private'), { privateNote: 'NEVER_LOG_THIS_LEARNING_NOTE' })
  await denied(getDoc(doc(moderator.fs, 'users', a.uid, 'profiles', 'private')))
  await denied(setDoc(doc(a.fs, 'moderationEvents', 'forged'), { targetUid: b.uid, kind: 'warning' }))
  await denied(setDoc(doc(a.fs, 'moderationStates', a.uid), {}))
  await denied(setDoc(doc(a.fs, 'conversations', 'plaintext'), { text: 'No plaintext chat' }))
  await denied(setDoc(doc(a.fs, 'publicProfiles', c.uid, 'comments', 'blocked'), { profileUid: c.uid, authorUid: a.uid, text: 'blocked', createdAt: new Date().toISOString() }))
  await call(moderator, 'moderate', { target: a.uid, kind: 'revoke', reason: 'Test appeal approved' })
  await setDoc(doc(a.fs, 'publicProfiles', a.uid, 'posts', 'post'), post)
  await setDoc(doc(a.fs, 'publicProfiles', c.uid, 'comments', 'allowed'), { profileUid: c.uid, authorUid: a.uid, text: 'Allowed public comment', createdAt: new Date().toISOString() })
  await denied(setDoc(doc(a.fs, 'publicProfiles', c.uid, 'comments', 'forged'), { profileUid: c.uid, authorUid: b.uid, text: 'forged' }))
  await call(moderator, 'moderate', { target: a.uid, kind: 'profile', days: 1, reason: 'Test hidden profile' })
  assert.equal(await call(c, 'profile', { uid: a.uid }), null)
  await call(moderator, 'moderate', { target: a.uid, kind: 'social', days: 1, reason: 'Test social restriction' })
  await denied(call(a, 'friendAction', { action: 'request', targetUid: c.uid }))
  await denied(setDoc(doc(a.fs, 'publicProfiles', c.uid, 'reputation', a.uid), { giverUid: a.uid }))
  await admin.doc(`moderationStates/${a.uid}`).set({ posting: { reason: 'expired', until: Timestamp.fromMillis(Date.now() - 1000) } })
  await setDoc(doc(a.fs, 'publicProfiles', a.uid, 'posts', 'post2'), post)
  await deleteDoc(doc(a.fs, 'publicProfiles', a.uid, 'posts', 'post2'))
  let record
  for (let n = 0; n < 30; n++) {
    record = await call(moderator, 'adminCase', { target: a.uid })
    if (record.events.some(x => x.kind === 'social-removed')) break
    await new Promise(resolve => setTimeout(resolve, 1000))
  }
  assert.ok(record.events.some(x => x.kind === 'social-published'), 'Create trigger logged')
  assert.ok(record.events.some(x => x.kind === 'social-removed'), 'Delete trigger logged')
  assert.equal(JSON.stringify(record).includes('NEVER_LOG_THIS_LEARNING_NOTE'), false)
  const audit = await admin.collection('socialAudit').where('targetUid', '==', a.uid).get()
  assert.ok(audit.docs.every(x => x.data().expireAt?.toMillis() > Date.now()))
  await denied(getDoc(doc(a.fs, 'socialAudit', audit.docs[0].id)))
  console.log('PASS: atomic usernames, private projections, guest denial, mutual friends, block/unblock, privacy, warnings, scoped/expired restrictions, appeal, immutable social audit, private learning isolation, plaintext chat denied.')
} finally {
  await Promise.all(sessions.map(async x => { await terminate(x.fs); await deleteApp(x.app) }))
  await admin.terminate()
}
