import { randomUUID } from 'node:crypto'
import { Stamp } from './firestore.js'
import { fail } from './errors.js'
import { activeRestrictions, audience } from '../../../functions/social-policy.js'

const denied = message => fail('permission-denied', message, 403)
const restricted = (state, kinds) => activeRestrictions(state).some(item => kinds.includes(item.kind))

function auditRecord(auth, targetUid, kind, text, path) {
  const now = new Date().toISOString()
  return {
    actorUid: auth.uid, targetUid, kind, text: String(text || '').slice(0, 2000), path,
    createdAt: now, expireAt: new Stamp(new Date(Date.now() + 90 * 86400000).toISOString()),
  }
}

export async function handleSocialContent(db, auth, input) {
  const operation = input.operation
  if (!['profilePostCreate', 'profileCommentCreate', 'contentCommentCreate'].includes(operation)) fail('unimplemented', 'Ця дія ще не підтримується.', 501)
  if (operation === 'contentCommentCreate') {
    const contentId = String(input.contentId || ''), parentId = String(input.parentId || '')
    if (!/^[A-Za-z0-9_.-]{1,128}$/.test(contentId) || (parentId && !/^[A-Za-z0-9_.-]{1,128}$/.test(parentId))) fail('invalid-argument', 'Невірний матеріал.')
    const text = String(input.text || '').trim()
    if (!text || text.length > 500) fail('invalid-argument', 'Текст має містити від 1 до 500 символів.')
    const id = randomUUID(), recordPath = `appContent/${contentId}/comments/${id}`, auditPath = 'socialAudit/' + randomUUID()
    await db.transaction(async tx => {
      const [content, own, ownState, empty, audit, parent] = await Promise.all([
        tx.get('appContent/' + contentId), tx.get('publicProfiles/' + auth.uid), tx.get('moderationStates/' + auth.uid),
        tx.get(recordPath), tx.get(auditPath), parentId ? tx.get(`appContent/${contentId}/comments/${parentId}`) : Promise.resolve(null),
      ])
      if (!content || content.status !== 'published') fail('not-found', 'Матеріал більше недоступний.', 404)
      if (!own) fail('not-found', 'Спочатку опублікуйте профіль.', 404)
      if (empty || audit) fail('already-exists', 'Повторіть дію.', 409)
      if (parentId && !parent) fail('not-found', 'Коментар, на який ви відповідаєте, більше недоступний.', 404)
      if (restricted(ownState, ['social', 'posting'])) denied('Публікації обмежено модерацією.')
      const now = new Date().toISOString()
      tx.set(recordPath, {
        id, userId: auth.uid, userName: String(own.displayName || auth.token.name || 'Studelyx').slice(0, 100),
        userPhoto: String(own.avatar || '').slice(0, 200000), text, createdAt: now, ...(parentId ? { parentId } : {}),
      })
      tx.set(auditPath, auditRecord(auth, auth.uid, 'social-published', text, recordPath))
    })
    return { id }
  }
  const profileUid = String(input.profileUid || '')
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(profileUid) || profileUid.startsWith('__studelyx_')) fail('invalid-argument', 'Невірний профіль.')
  const text = String(input.text || '').trim()
  const max = operation === 'profilePostCreate' ? 2000 : 500
  if (!text || text.length > max) fail('invalid-argument', `Текст має містити від 1 до ${max} символів.`)
  if (operation === 'profilePostCreate' && profileUid !== auth.uid) denied('Публікувати можна лише у власному профілі.')
  const id = randomUUID(), profilePath = 'publicProfiles/' + profileUid
  const recordPath = operation === 'profilePostCreate' ? `${profilePath}/posts/${id}` : `${profilePath}/comments/${id}`
  const auditPath = 'socialAudit/' + randomUUID()
  await db.transaction(async tx => {
    const [profile, own, ownState, targetState, ownBlock, targetBlock, empty, audit] = await Promise.all([
      tx.get(profilePath), tx.get('publicProfiles/' + auth.uid), tx.get('moderationStates/' + auth.uid),
      profileUid === auth.uid ? Promise.resolve(null) : tx.get('moderationStates/' + profileUid),
      tx.get('socialBlocks/' + auth.uid), profileUid === auth.uid ? Promise.resolve(null) : tx.get('socialBlocks/' + profileUid),
      tx.get(recordPath), tx.get(auditPath),
    ])
    if (!profile || !own) fail('not-found', 'Спочатку опублікуйте профіль.', 404)
    if (empty || audit) fail('already-exists', 'Повторіть дію.', 409)
    if (restricted(ownState, ['social', 'posting'])) denied('Публікації обмежено модерацією.')
    if (operation === 'profileCommentCreate') {
      if (restricted(targetState, ['social', 'profile']) || (ownBlock?.uids || []).includes(profileUid) || (targetBlock?.uids || []).includes(auth.uid)) denied('Коментарі недоступні.')
      if (!audience(profile.profileVisibility, { ...profile, uid: profileUid }, auth.uid, profile.publicProfile ? 'everyone' : 'nobody') || !audience(profile.commentVisibility, { ...profile, uid: profileUid }, auth.uid)) denied('Користувач обмежив коментарі.')
    }
    const now = new Date().toISOString()
    const record = operation === 'profilePostCreate'
      ? { profileUid, authorUid: auth.uid, authorName: String(own.displayName || auth.token.name || 'Studelyx').slice(0, 100), authorAvatar: String(own.avatar || '').slice(0, 200000), text, createdAt: now }
      : { profileUid, authorUid: auth.uid, authorName: String(own.displayName || auth.token.name || 'Studelyx').slice(0, 100), authorAvatar: String(own.avatar || '').slice(0, 200000), text, createdAt: now }
    tx.set(recordPath, record)
    tx.set(auditPath, auditRecord(auth, auth.uid, 'social-published', text, recordPath))
  })
  return { id }
}
