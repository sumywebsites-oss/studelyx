import { initializeApp } from 'firebase-admin/app'
export { sendLessonCallAlert } from './lesson-call-push.js'
export { discordAuth } from './discord-auth.js'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import { onCall, HttpsError } from 'firebase-functions/v2/https'
import { onDocumentWritten } from 'firebase-functions/v2/firestore'
import { createHash } from 'node:crypto'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { handleSocialTrash, purgeSocialTrashRecord } from './social-trash.js'
import { username, isOwner, friendIds, audience, activeRestrictions, projectProfile, restrictionKinds } from './social-policy.js'

initializeApp()
const db = getFirestore()
const region = 'europe-central2'
const fail = (code, message) => { throw new HttpsError(code, message) }
const uidValue = value => {
  const uid = String(value ?? '').replace(/^ST-/, '')
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) fail('invalid-argument', 'Неверный ID')
  return uid
}
const ref = (collection, uid) => db.collection(collection).doc(uid)
const pairId = (a, b) => createHash('sha256').update([a, b].sort().join('\0')).digest('hex')
const data = snap => snap.exists ? { ...snap.data(), uid: snap.id } : null
const restrictionRef = uid => ref('moderationStates', uid)
const hasRestriction = (state, kinds) => activeRestrictions(state).some(item => kinds.includes(item.kind))
const blocked = async (a, b) => {
  const [one, two] = await Promise.all([ref('socialBlocks', a).get(), ref('socialBlocks', b).get()])
  return (one.data()?.uids ?? []).includes(b) || (two.data()?.uids ?? []).includes(a)
}
async function rateLimit(uid) {
  const reference = ref('socialRateLimits', uid), window = Math.floor(Date.now() / 60_000)
  await db.runTransaction(async tx => {
    const previous = (await tx.get(reference)).data()
    const count = previous?.window === window ? previous.count + 1 : 1
    if (count > 60) fail('resource-exhausted', 'Слишком много запросов. Подождите минуту.')
    tx.set(reference, { window, count, expireAt: Timestamp.fromMillis(Date.now() + 86_400_000) })
  })
}
async function requireAdmin(auth) {
  const profile = data(await ref('publicProfiles', auth.uid).get())
  if (!isOwner(auth) && profile?.role !== 'admin') fail('permission-denied', 'Недостаточно прав')
  return profile
}
async function available(name, uid, tx) {
  const reservation = await (tx ? tx.get(ref('usernames', name)) : ref('usernames', name).get())
  const legacyQuery = db.collection('publicProfiles').where('username', '==', name).limit(2)
  const legacy = await (tx ? tx.get(legacyQuery) : legacyQuery.get())
  if ((reservation.exists && reservation.data().uid !== uid) || legacy.docs.some(item => item.id !== uid)) fail('already-exists', 'Это имя пользователя занято. Оно не является логином чужого аккаунта.')
}
async function visibleProfile(uid, viewer) {
  const [profileSnap, state] = await Promise.all([ref('publicProfiles', uid).get(), restrictionRef(uid).get()])
  const profile = data(profileSnap)
  if (!profile) return null
  if (uid !== viewer && (hasRestriction(state.data(), ['social', 'profile']) || !audience(profile.profileVisibility, profile, viewer, profile.publicProfile ? 'everyone' : 'nobody') || await blocked(uid, viewer))) return null
  return projectProfile(profile, viewer)
}

export const socialApi = onCall({ region, maxInstances: 5, timeoutSeconds: 30 }, async request => {
  const auth = request.auth
  if (!auth || auth.token.firebase?.sign_in_provider === 'anonymous') fail('unauthenticated', 'Подключите аккаунт. Гостю социальные действия недоступны.')
  const input = request.data ?? {}, operation = input.operation
  await rateLimit(auth.uid)
  if (['spaceJoin', 'trashList', 'trashMove', 'trashRestore', 'trashPurge'].includes(operation)) return handleSocialTrash(db, auth, input)
  if (operation === 'checkUsername' || operation === 'reserveUsername') {
    let name
    try { name = username(input.username) } catch (error) { fail('invalid-argument', error.message) }
    if (operation === 'checkUsername') { await available(name, auth.uid); return { username: name } }
    const ownRef = ref('publicProfiles', auth.uid)
    await db.runTransaction(async tx => {
      await available(name, auth.uid, tx)
      const previous = await tx.get(ownRef)
      const claimRef = ref('usernameClaims', auth.uid)
      const claim = await tx.get(claimRef)
      const oldName = claim.data()?.username || previous.data()?.username
      const oldRef = oldName && oldName !== name ? ref('usernames', oldName) : null
      const old = oldRef ? await tx.get(oldRef) : null
      tx.set(ref('usernames', name), { uid: auth.uid })
      tx.set(claimRef, { username: name })
      if (old?.data()?.uid === auth.uid) tx.delete(oldRef)
      if (previous.exists) tx.update(ownRef, { username: name })
    })
    return { username: name }
  }
  if (operation === 'profile') return visibleProfile(uidValue(input.uid), auth.uid)
  if (operation === 'search') {
    const value = String(input.query ?? '').trim().toLowerCase().replace(/^@/, '').slice(0, 30)
    if (!value) return []
    const hits = await db.collection('publicProfiles').where('publicProfile', '==', true).where('username', '>=', value).where('username', '<=', value + '\uf8ff').limit(25).get()
    return (await Promise.all(hits.docs.map(hit => visibleProfile(hit.id, auth.uid)))).filter(Boolean)
  }
  if (operation === 'friends') {
    const own = data(await ref('publicProfiles', auth.uid).get())
    return (await Promise.all(friendIds(own).slice(0, 200).map(uid => visibleProfile(uid, auth.uid)))).filter(Boolean)
  }
  if (operation === 'friendRequests') {
    const [incoming, outgoing] = await Promise.all(['to', 'from'].map(field => db.collection('friendRequests').where(field, '==', auth.uid).where('status', '==', 'pending').limit(100).get()))
    return [...incoming.docs, ...outgoing.docs].map(item => ({ id: item.id, ...item.data() }))
  }
  if (operation === 'blockedUsers') return (await ref('socialBlocks', auth.uid).get()).data()?.uids ?? []
  if (operation === 'friendAction') {
    const targetUid = uidValue(input.targetUid), action = input.action
    if (targetUid === auth.uid || !['request', 'accept', 'reject', 'cancel', 'remove', 'block', 'unblock'].includes(action)) fail('invalid-argument', 'Неверное действие')
    const ownRef = ref('publicProfiles', auth.uid), targetRef = ref('publicProfiles', targetUid)
    const requestRef = ref('friendRequests', pairId(auth.uid, targetUid))
    await db.runTransaction(async tx => {
      const [ownSnap, targetSnap, pending, ownState, targetState, ownBlock, targetBlock] = await Promise.all([ownRef, targetRef, requestRef, restrictionRef(auth.uid), restrictionRef(targetUid), ref('socialBlocks', auth.uid), ref('socialBlocks', targetUid)].map(reference => tx.get(reference)))
      const own = data(ownSnap), target = data(targetSnap), entry = pending.data()
      if (!own || !target) fail('not-found', 'Сначала создайте публичный профиль')
      const ownIds = new Set(friendIds(own)), targetIds = new Set(friendIds(target)), blocks = new Set(ownBlock.data()?.uids ?? [])
      const now = new Date().toISOString()
      if (action === 'unblock') { blocks.delete(targetUid); tx.set(ref('socialBlocks', auth.uid), { uids: [...blocks] }); return }
      if (['request', 'accept'].includes(action)) {
        if (hasRestriction(ownState.data(), ['social']) || hasRestriction(targetState.data(), ['social']) || blocks.has(targetUid) || (targetBlock.data()?.uids ?? []).includes(auth.uid)) fail('permission-denied', 'Социальное действие недоступно')
        if (!audience(target.friendRequestVisibility, target, auth.uid) && action === 'request') fail('permission-denied', 'Пользователь отключил запросы в друзья')
      }
      if (action === 'request') {
        if (ownIds.has(targetUid)) return
        if (entry?.status === 'pending') fail('already-exists', entry.to === auth.uid ? 'Уже есть входящий запрос — примите его в разделе запросов.' : 'Запрос уже отправлен.')
        tx.set(requestRef, { from: auth.uid, to: targetUid, fromName: own.displayName, toName: target.displayName, status: 'pending', createdAt: now }); return
      }
      if (action === 'accept' || action === 'reject' || action === 'cancel') {
        if (entry?.status !== 'pending' || (action === 'cancel' ? entry.from !== auth.uid : entry.to !== auth.uid)) fail('failed-precondition', 'Запрос уже обработан или принадлежит другому пользователю')
        tx.update(requestRef, { status: action === 'accept' ? 'accepted' : action === 'cancel' ? 'cancelled' : 'rejected', resolvedAt: now })
        if (action !== 'accept') return
        if (ownIds.size >= 200 || targetIds.size >= 200) fail('resource-exhausted', 'Лимит: 200 друзей')
        ownIds.add(targetUid); targetIds.add(auth.uid)
      } else {
        ownIds.delete(targetUid); targetIds.delete(auth.uid)
        if (pending.exists) tx.update(requestRef, { status: 'closed', resolvedAt: now })
        if (action === 'block') { blocks.add(targetUid); tx.set(ref('socialBlocks', auth.uid), { uids: [...blocks] }) }
      }
      // Preserve the old one-way friendIds as legacy data, never grant access by it.
      tx.update(ownRef, { confirmedFriendIds: [...ownIds] })
      tx.update(targetRef, { confirmedFriendIds: [...targetIds] })
    })
    return { ok: true }
  }
  if (operation === 'ownModeration') {
    const state = await restrictionRef(auth.uid).get()
    const warnings = await db.collection('moderationEvents').where('targetUid', '==', auth.uid).orderBy('createdAt', 'desc').limit(20).get()
    return { restrictions: activeRestrictions(state.data()), events: warnings.docs.map(item => ({ id: item.id, ...item.data() })) }
  }
  if (operation === 'adminCase' || operation === 'moderate') {
    await requireAdmin(auth)
    let targetUid
    if (input.target?.startsWith('@')) {
      const profiles = await db.collection('publicProfiles').where('username', '==', username(input.target)).limit(2).get()
      if (profiles.size !== 1) fail('not-found', 'Профиль не найден или имя неоднозначно. Используйте ID.')
      targetUid = profiles.docs[0].id
    } else targetUid = uidValue(input.target)
    const profile = data(await ref('publicProfiles', targetUid).get())
    if (!profile) fail('not-found', 'Профиль не найден')
    if (operation === 'moderate') {
      const kind = input.kind, reason = String(input.reason ?? '').trim()
      if (!['warning', 'revoke', ...restrictionKinds].includes(kind) || reason.length < 5 || reason.length > 500) fail('invalid-argument', 'Укажите тип и причину (5–500 символов)')
      if (targetUid === auth.uid) fail('failed-precondition', 'Нельзя модерировать самого себя')
      // Re-read target role inside the transaction to prevent a promotion race.
      const eventRef = db.collection('moderationEvents').doc()
      const duration = Number(input.days)
      if (!['warning', 'revoke'].includes(kind) && ![1, 7, 30, 3650].includes(duration)) fail('invalid-argument', 'Неверный срок')
      const now = new Date().toISOString(), until = Timestamp.fromMillis(Date.now() + (Number.isFinite(duration) ? duration : 0) * 86_400_000)
      await db.runTransaction(async tx => {
        const [freshTarget, freshActor] = await Promise.all([tx.get(ref('publicProfiles', targetUid)), tx.get(ref('publicProfiles', auth.uid))])
        if (!isOwner(auth) && freshActor.data()?.role !== 'admin') fail('permission-denied', 'Права администратора отозваны')
        if (freshTarget.data()?.role === 'owner' || (freshTarget.data()?.role === 'admin' && !isOwner(auth))) fail('permission-denied', 'Нельзя ограничивать этот служебный аккаунт')
        if (kind === 'revoke') tx.set(restrictionRef(targetUid), {})
        else if (kind !== 'warning') tx.set(restrictionRef(targetUid), { [kind]: { reason, until } }, { merge: true })
        tx.create(eventRef, { actorUid: auth.uid, targetUid, kind, reason, createdAt: now, ...(kind !== 'warning' && kind !== 'revoke' ? { until: until.toDate().toISOString() } : {}) })
      })
    }
    const [state, moderation, activity] = await Promise.all([restrictionRef(targetUid).get(), db.collection('moderationEvents').where('targetUid', '==', targetUid).orderBy('createdAt', 'desc').limit(50).get(), db.collection('socialAudit').where('targetUid', '==', targetUid).orderBy('createdAt', 'desc').limit(50).get()])
    return { uid: targetUid, username: profile.username, displayName: profile.displayName, role: profile.role, restrictions: activeRestrictions(state.data()), events: [...moderation.docs, ...activity.docs].map(item => ({ id: item.id, ...item.data() })).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }
  }
  fail('invalid-argument', 'Неизвестное социальное действие')
})

export const expireSocialTrash = onSchedule({ schedule: 'every 24 hours', region, maxInstances: 1, timeoutSeconds: 540 }, async () => {
  const [expired, pending] = await Promise.all([db.collection('socialTrash').where('expiresAt', '<=', Timestamp.now()).limit(100).get(), db.collection('socialTrash').where('purging', '==', true).limit(100).get()])
  for (const item of new Map([...expired.docs, ...pending.docs].map(item => [item.id, item])).values()) {
    const marked = await db.runTransaction(async tx => { const current = await tx.get(item.ref); if (!current.exists || (!current.data().purging && current.data().expiresAt.toMillis() > Date.now())) return false; tx.update(item.ref, { purging: true }); return true })
    if (marked) await purgeSocialTrashRecord(db, item.ref)
  }
})

// Only these social collections are logged. No users/{uid}/**, learning data,
// files, credentials or private conversations are observed by these triggers.
function audit(document) {
  return onDocumentWritten({ document, region, retry: true }, async event => {
    const before = event.data?.before, after = event.data?.after
    if (!before || !after || (before.exists && after.exists)) return
    const value = (after.exists ? after : before).data()
    const actorUid = value.authorUid || value.userId
    if (!actorUid) return
    const id = createHash('sha256').update(event.id).digest('hex')
    await ref('socialAudit', id).set({ actorUid, targetUid: actorUid, kind: after.exists ? 'social-published' : 'social-removed', text: String(value.text ?? '').slice(0, 2000), path: (after.exists ? after : before).ref.path, createdAt: event.time, expireAt: Timestamp.fromMillis(Date.parse(event.time) + 90 * 86_400_000) })
  })
}
export const auditProfilePost = audit('publicProfiles/{uid}/posts/{id}')
export const auditProfileComment = audit('publicProfiles/{uid}/comments/{id}')
export const auditNewsComment = audit('appContent/{contentId}/comments/{id}')
