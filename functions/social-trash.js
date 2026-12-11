import { HttpsError } from 'firebase-functions/v2/https'
import { Timestamp } from 'firebase-admin/firestore'
import { activeRestrictions, audience, isOwner } from './social-policy.js'

const fail = (code, text) => { throw new HttpsError(code, text) }
const validId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value)
export function socialTrashTarget(input) {
  if (!validId(input.parentId) || !validId(input.id)) fail('invalid-argument', 'Неверный адрес записи')
  const paths = {
    post: `publicProfiles/${input.parentId}/posts/${input.id}`,
    profileComment: `publicProfiles/${input.parentId}/comments/${input.id}`,
    contentComment: `appContent/${input.parentId}/comments/${input.id}`,
    news: `spaces/${input.parentId}/news/${input.id}`,
    group: `spaces/${input.id}`, membership: `spaces/${input.parentId}/members/${input.id}`,
    content: `appContent/${input.id}`, report: `supportReports/${input.id}`,
  }
  if (!paths[input.kind]) fail('invalid-argument', 'Неверный тип записи')
  return paths[input.kind]
}

export async function handleSocialTrash(db, auth, input) {
  const own = db.doc(`publicProfiles/${auth.uid}`)
  if (input.operation === 'spaceJoin') {
    const code = String(input.code ?? '').trim().toUpperCase()
    if (!/^[A-Z0-9]{8}$/.test(code)) fail('invalid-argument', 'Неверное приглашение')
    let spaceId
    await db.runTransaction(async tx => {
      const invitation = (await tx.get(db.doc(`spaceInvites/${code}`))).data()
      if (!invitation || !validId(invitation.spaceId)) fail('not-found', 'Приглашение недоступно')
      spaceId = invitation.spaceId
      const groupRef = db.doc(`spaces/${spaceId}`), memberRef = db.doc(`spaces/${spaceId}/members/${auth.uid}`)
      const [group, member, state] = await Promise.all([tx.get(groupRef), tx.get(memberRef), tx.get(db.doc(`moderationStates/${auth.uid}`))])
      const value = group.data()
      if (!value || value.deletedAt || value.inviteCode !== code || value.bannedUids?.includes(auth.uid) || activeRestrictions(state.data()).some(r => r.kind === 'social')) fail('permission-denied', 'Группа недоступна')
      if (member.exists) return
      const ids = [...new Set([...(value.memberIds ?? []), auth.uid])]
      if (ids.length > 200) fail('resource-exhausted', 'Лимит: 200 участников')
      tx.update(groupRef, { memberIds: ids, memberCount: ids.length })
      tx.create(memberRef, { accountId: auth.uid, name: String(auth.token.name || 'Studelyx').slice(0, 100), role: 'student', joinedAt: new Date().toISOString() })
    })
    return { spaceId }
  }
  if (input.operation === 'trashList') {
    const administrator = isOwner(auth) || (await own.get()).data()?.role === 'admin'
    const rows = await db.collection('socialTrash').where('deletedBy', '==', auth.uid).get()
    return rows.docs.filter(doc => !doc.data().purging && (!doc.data().adminOnly || administrator) && doc.data().expiresAt.toMillis() > Date.now())
      .map(doc => { const value = doc.data(); return { id: doc.id, kind: value.kind, title: value.title, deletedAt: value.deletedAt, expiresAt: value.expiresAt.toDate().toISOString() } })
      .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt))
  }
  if (input.operation === 'trashPurge') {
    if (!validId(input.trashId)) fail('invalid-argument', 'Неверный ID')
    const reference = db.doc(`socialTrash/${input.trashId}`)
    await db.runTransaction(async tx => {
      const row = (await tx.get(reference)).data()
      if (!row || row.deletedBy !== auth.uid) fail('permission-denied', 'Недостаточно прав')
      if (row.adminOnly && !isOwner(auth) && (await tx.get(own)).data()?.role !== 'admin') fail('permission-denied', 'Права администратора отозваны')
      tx.update(reference, { purging: true })
    })
    await purgeSocialTrashRecord(db, reference)
    return { ok: true }
  }
  const restoring = input.operation === 'trashRestore'
  if (restoring && !validId(input.trashId)) fail('invalid-argument', 'Неверный ID')
  const trashRef = restoring ? db.doc(`socialTrash/${input.trashId}`) : db.collection('socialTrash').doc()
  await db.runTransaction(async tx => {
    const stored = restoring ? (await tx.get(trashRef)).data() : null
    if (restoring && (!stored || stored.deletedBy !== auth.uid || stored.purging || stored.expiresAt.toMillis() <= Date.now())) fail('permission-denied', 'Запись недоступна или срок хранения истёк')
    const target = restoring ? stored : input
    const adminRoot = ['content', 'report'].includes(target.kind)
    const path = socialTrashTarget(target), ref = db.doc(path)
    const groupId = target.kind === 'group' ? target.id : target.parentId
    const inGroup = ['group', 'membership', 'news'].includes(target.kind)
    const [actor, state, snap, parent, membership] = await Promise.all([
      tx.get(own), tx.get(db.doc(`moderationStates/${auth.uid}`)), tx.get(ref),
      tx.get(db.doc(adminRoot ? path : inGroup ? `spaces/${groupId}` : target.kind === 'contentComment' ? `appContent/${target.parentId}` : `publicProfiles/${target.parentId}`)),
      inGroup ? tx.get(db.doc(`spaces/${groupId}/members/${auth.uid}`)) : Promise.resolve(null),
    ])
    const admin = isOwner(auth) || actor.data()?.role === 'admin'
    const row = restoring ? stored.payload : snap.data(), parentData = parent.data()
    if (!row || !parentData) fail('not-found', 'Исходная запись или раздел удалены')
    if (restoring && activeRestrictions(state.data()).some(r => ['social', 'posting'].includes(r.kind))) fail('permission-denied', 'Восстановление ограничено модерацией')
    if (target.kind === 'group' || adminRoot) {
      if (adminRoot ? !admin : parentData.ownerId !== auth.uid) fail('permission-denied', 'Недостаточно текущих прав')
      if (restoring ? parentData.trashId !== trashRef.id : !!parentData.deletedAt) fail('failed-precondition', 'Состояние группы изменилось')
    } else if (target.kind === 'membership') {
      if (target.id !== auth.uid || row.accountId !== auth.uid || row.role === 'owner') fail('permission-denied', 'Нельзя восстановить другого участника или владельца')
      if (restoring && (parentData.deletedAt || parentData.inviteCode !== stored.inviteCode || parentData.bannedUids?.includes(auth.uid))) fail('permission-denied', 'Группа или приглашение больше недоступны')
    } else {
      const author = target.kind === 'contentComment' ? row.userId : row.authorUid ?? row.authorId
      const ownProfile = ['post', 'profileComment'].includes(target.kind) && target.parentId === auth.uid
      const teacher = inGroup && ['owner', 'teacher'].includes(membership?.data()?.role) && !parentData.deletedAt
      if (target.kind === 'news' ? !teacher : author !== auth.uid && !ownProfile && !admin) fail('permission-denied', 'Недостаточно прав на запись')
      if (restoring && !admin && !inGroup && target.kind !== 'contentComment') {
        const profile = { ...parentData, uid: target.parentId }
        const [a, b, restriction] = await Promise.all([tx.get(db.doc(`socialBlocks/${auth.uid}`)), tx.get(db.doc(`socialBlocks/${target.parentId}`)), tx.get(db.doc(`moderationStates/${target.parentId}`))])
        if (a.data()?.uids?.includes(target.parentId) || b.data()?.uids?.includes(auth.uid) || activeRestrictions(restriction.data()).some(r => ['profile', 'social'].includes(r.kind)) || !audience(profile.profileVisibility, profile, auth.uid, profile.publicProfile ? 'everyone' : 'nobody') || (target.kind === 'profileComment' && !audience(profile.commentVisibility, profile, auth.uid))) fail('permission-denied', 'Владелец ограничил доступ или комментарии')
      }
      if (restoring && target.kind === 'contentComment' && parentData.status !== 'published' && !admin) fail('permission-denied', 'Публикация больше не открыта')
    }
    if (restoring) {
      if (adminRoot) tx.set(ref, row)
      else if (target.kind === 'group') tx.update(ref, { deletedAt: null, trashId: null })
      else {
        if (snap.exists) fail('already-exists', 'На этом месте уже есть запись')
        if (target.kind === 'membership') {
          // Rejoining never recovers a former privileged role or overrides an owner's invitation change.
          tx.create(ref, { ...row, role: 'student', joinedAt: new Date().toISOString() })
          const ids = [...new Set([...(parentData.memberIds ?? []), auth.uid])]
          if (ids.length > 200) fail('resource-exhausted', 'Лимит: 200 участников')
          tx.update(parent.ref, { memberIds: ids, memberCount: ids.length })
        } else tx.create(ref, row)
      }
      tx.delete(trashRef)
    } else {
      const days = [7, 30, 90].includes(input.days) ? input.days : 30
      const deletedAt = new Date().toISOString()
      tx.create(trashRef, { kind: target.kind, parentId: target.parentId, id: target.id, deletedBy: auth.uid, deletedAt, adminOnly: adminRoot, expiresAt: Timestamp.fromMillis(Date.now() + days * 86400000), title: String(row.title || row.name || row.text || 'Запись').slice(0, 100), payload: row, ...(target.kind === 'membership' ? { inviteCode: parentData.inviteCode || '' } : {}) })
      if (target.kind === 'group' || adminRoot) tx.update(ref, { deletedAt, trashId: trashRef.id, ...(target.kind === 'content' ? {status:'hidden'} : {}) })
      else {
        tx.delete(ref)
        if (target.kind === 'membership') { const ids = (parentData.memberIds ?? []).filter(uid => uid !== auth.uid); tx.update(parent.ref, { memberIds: ids, memberCount: ids.length }) }
      }
    }
  })
  return { trashId: trashRef.id }
}

export async function purgeSocialTrashRecord(db, reference) {
  const row = (await reference.get()).data()
  if (!row || !row.purging) return
  if (['group', 'content', 'report'].includes(row.kind)) {
    const group = db.doc(socialTrashTarget(row)), snapshot = await group.get()
    if (snapshot.data()?.trashId === reference.id) {
      const inviteCode = row.kind === 'group' ? snapshot.data().inviteCode : undefined
      if (inviteCode) { const invite = db.doc(`spaceInvites/${inviteCode}`); await db.runTransaction(async tx => { const value = await tx.get(invite); if (value.data()?.spaceId === row.id) tx.delete(invite) }) }
      await db.recursiveDelete(group)
    }
  }
  await reference.delete()
}
