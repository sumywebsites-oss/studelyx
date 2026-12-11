import { createHash } from 'node:crypto'
import { username, friendIds, audience, activeRestrictions, projectProfile } from '../../../functions/social-policy.js'
import { fail } from './errors.js'

const uidValue = value => {
  const uid = typeof value === 'string' ? value.trim().replace(/^ST-/i, '') : ''
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid) || uid.startsWith('__studelyx_')) fail('invalid-argument', 'Невірний ID.')
  return uid
}
const profile = row => row ? { ...row, uid: row.id } : null
const hasRestriction = (state, kinds) => activeRestrictions(state).some(item => kinds.includes(item.kind))
const pairId = (a, b) => createHash('sha256').update([a, b].sort().join('\0')).digest('hex')
const blocked = (a, b, auid, buid) => (a?.uids || []).includes(buid) || (b?.uids || []).includes(auid)

export function createSocialApi(db) {
  const usernamePeriod = 30 * 24 * 60 * 60 * 1000
  function enforceUsernamePeriod(claim, nextName) {
    const previous = claim?.username || ''
    if (!previous || previous === nextName) return
    const changedAt = Date.parse(claim?.changedAt || '')
    if (Number.isFinite(changedAt) && changedAt + usernamePeriod > Date.now()) {
      const availableAt = new Date(changedAt + usernamePeriod).toISOString()
      fail('failed-precondition', `Ім’я можна змінювати раз на 30 днів. Наступна зміна: ${availableAt}.`, 409)
    }
  }
  async function available(name, uid, tx = db) {
    // This query protects names predating the registry. The registry document
    // is the atomic lock for new names; Rules require its ownership for every
    // profile create/rename, so query phantoms cannot introduce a new name owner.
    const [reservation, legacy] = await Promise.all([tx.get('usernames/' + name), tx.query('publicProfiles', [['username', 'EQUAL', name]], 2)])
    if ((reservation && reservation.uid !== uid) || legacy.some(row => row.id !== uid)) fail('already-exists', 'Це ім’я користувача вже зайняте.', 409)
  }
  async function visible(uid, viewer) {
    const [row, state] = await Promise.all([db.get('publicProfiles/' + uid), db.get('moderationStates/' + uid)])
    const value = profile(row)
    if (!value) return null
    if (uid !== viewer) {
      if (hasRestriction(state, ['social', 'profile']) || !audience(value.profileVisibility, value, viewer, value.publicProfile ? 'everyone' : 'nobody')) return null
      const [one, two] = await Promise.all([db.get('socialBlocks/' + uid), db.get('socialBlocks/' + viewer)])
      if (blocked(one, two, uid, viewer)) return null
    }
    return projectProfile(value, viewer)
  }
  async function visibleList(ids, viewer) {
    const out = []
    // Batched reads keep a full friends/search list within Workers Free's
    // 50 outgoing-request limit. Process small batches to bound peak memory.
    const mask = ['username', 'displayName', 'avatar', 'role', 'publicProfile', 'profileVisibility', 'statisticsVisibility', 'lastSeenVisibility', 'friendRequestVisibility', 'reputationVisibility', 'commentVisibility', 'grade', 'averageGrade', 'achievementCount', 'lastSeenAt', 'presenceStatus', 'confirmedFriendIds', 'social', 'profile', 'uids']
    const viewerBlock = await db.get('socialBlocks/' + viewer)
    for (let index = 0; index < ids.length; index += 20) {
      const chunk = [...new Set(ids.slice(index, index + 20).map(uidValue))]
      const rows = await db.getMany(chunk.flatMap(id => ['publicProfiles/' + id, 'moderationStates/' + id, 'socialBlocks/' + id]), mask)
      for (let j = 0; j < chunk.length; j++) {
        const uid = chunk[j], value = profile(rows[j * 3]), state = rows[j * 3 + 1], block = rows[j * 3 + 2]
        if (!value) continue
        if (uid !== viewer && (hasRestriction(state, ['social', 'profile']) || !audience(value.profileVisibility, value, viewer, value.publicProfile ? 'everyone' : 'nobody') || blocked(block, viewerBlock, uid, viewer))) continue
        const projected = projectProfile(value, viewer)
        if (typeof projected.avatar === 'string' && projected.avatar.length > 200000) delete projected.avatar
        out.push(projected)
      }
    }
    return out
  }
  return async function call(auth, input) {
    const uid = uidValue(auth.uid), operation = input.operation
    if (operation === 'checkUsername' || operation === 'reserveUsername') {
      let name
      try { name = username(input.username) } catch { fail('invalid-argument', 'Ім’я: 3–30 символів, латиниця, цифри, . _ - без повторів роздільників.') }
      if (operation === 'checkUsername') { await available(name, uid); return { username: name } }
      await db.transaction(async tx => {
        await available(name, uid, tx)
        const [previous, claim, state] = await Promise.all([tx.get('publicProfiles/' + uid), tx.get('usernameClaims/' + uid), tx.get('moderationStates/' + uid)])
        if (hasRestriction(state, ['social', 'profile'])) fail('permission-denied', 'Зміни профілю обмежено модерацією.', 403)
        const oldName = claim?.username || previous?.username
        enforceUsernamePeriod(claim, name)
        const old = oldName && oldName !== name ? await tx.get('usernames/' + username(oldName)) : null
        tx.set('usernames/' + name, { uid })
        tx.set('usernameClaims/' + uid, { username: name, changedAt: oldName === name ? claim?.changedAt || new Date().toISOString() : new Date().toISOString() })
        if (old?.uid === uid) tx.delete('usernames/' + oldName)
        if (previous) tx.set('publicProfiles/' + uid, { username: name }, ['username'])
      })
      return { username: name }
    }
    if (operation === 'releaseUsername') {
      await db.transaction(async tx => {
        const [previous, claim, state] = await Promise.all([tx.get('publicProfiles/' + uid), tx.get('usernameClaims/' + uid), tx.get('moderationStates/' + uid)])
        if (hasRestriction(state, ['social', 'profile'])) fail('permission-denied', 'Зміни профілю обмежено модерацією.', 403)
        const oldName = claim?.username || previous?.username || ''
        if (!oldName) return
        enforceUsernamePeriod(claim, '')
        const old = await tx.get('usernames/' + username(oldName))
        if (old?.uid === uid) tx.delete('usernames/' + oldName)
        tx.set('usernameClaims/' + uid, { username: '', changedAt: new Date().toISOString() })
        if (previous) tx.set('publicProfiles/' + uid, { username: '' }, ['username'])
      })
      return { username: '' }
    }
    if (operation === 'profile') return visible(uidValue(input.uid), uid)
    if (operation === 'search') {
      const raw = String(input.query || '').trim()
      if (/^ST-[A-Za-z0-9_-]{1,128}$/i.test(raw)) {
        const hit = await visible(uidValue(raw), uid)
        return hit ? [hit] : []
      }
      const value = raw.toLowerCase().replace(/^@/, '').slice(0, 30)
      if (!value || !/^[a-z0-9_.-]+$/.test(value)) return []
      // Username-only indexed query; private profiles are projected/filtered server-side.
      const rows = await db.query('publicProfiles', [['username', 'GREATER_THAN_OR_EQUAL', value], ['username', 'LESS_THAN_OR_EQUAL', value + '\uf8ff']], 25)
      return visibleList(rows.map(row => row.id), uid)
    }
    if (operation === 'friends') {
      const own = await db.get('publicProfiles/' + uid)
      return visibleList(friendIds(own).slice(0, 200), uid)
    }
    if (operation === 'friendRequests') {
      const rows = await Promise.all(['to', 'from'].map(field => db.query('friendRequests', [[field, 'EQUAL', uid], ['status', 'EQUAL', 'pending']], 100)))
      return rows.flat().map(row => Object.fromEntries(['id', 'from', 'to', 'fromName', 'toName', 'status', 'createdAt'].filter(k => row[k] !== undefined).map(k => [k, row[k]])))
    }
    if (operation === 'blockedUsers') return (await db.get('socialBlocks/' + uid))?.uids || []
    if (operation === 'ownModeration') {
      const [state, events] = await Promise.all([db.get('moderationStates/' + uid), db.query('moderationEvents', [['targetUid', 'EQUAL', uid]], 100)])
      return { restrictions: activeRestrictions(state), events: events.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 20) }
    }
    if (operation !== 'friendAction') fail('unimplemented', 'Ця частина соціального сервісу ще готується.', 501)
    const targetUid = uidValue(input.targetUid), action = input.action
    if (targetUid === uid || !['request', 'accept', 'reject', 'cancel', 'remove', 'block', 'unblock'].includes(action)) fail('invalid-argument', 'Невірна дія.')
    await db.transaction(async tx => {
      const ownPath = 'publicProfiles/' + uid, targetPath = 'publicProfiles/' + targetUid, requestPath = 'friendRequests/' + pairId(uid, targetUid)
      const [one, two, pending, ownState, targetState, ownBlock, targetBlock] = await Promise.all([ownPath, targetPath, requestPath, 'moderationStates/' + uid, 'moderationStates/' + targetUid, 'socialBlocks/' + uid, 'socialBlocks/' + targetUid].map(path => tx.get(path)))
      const own = profile(one), target = profile(two)
      if (!own || !target) fail('not-found', 'Спочатку опублікуйте профіль.', 404)
      const ownIds = new Set(friendIds(own)), targetIds = new Set(friendIds(target)), blocks = new Set(ownBlock?.uids || [])
      if (action === 'unblock') { blocks.delete(targetUid); tx.set('socialBlocks/' + uid, { uids: [...blocks] }); return }
      if (['request', 'accept'].includes(action)) {
        if (hasRestriction(ownState, ['social']) || hasRestriction(targetState, ['social']) || blocked(ownBlock, targetBlock, uid, targetUid)) fail('permission-denied', 'Соціальну дію обмежено.', 403)
        if (action === 'request' && !audience(target.friendRequestVisibility, target, uid)) fail('permission-denied', 'Користувач вимкнув запити в друзі.', 403)
      }
      const now = new Date().toISOString()
      if (action === 'request') {
        if (ownIds.has(targetUid)) return
        if (pending?.status === 'pending') fail('already-exists', pending.to === uid ? 'Вже є вхідний запит — прийміть його.' : 'Запит вже надіслано.', 409)
        tx.set(requestPath, { from: uid, to: targetUid, fromName: String(own.displayName).slice(0, 100), toName: String(target.displayName).slice(0, 100), status: 'pending', createdAt: now }); return
      }
      if (['accept', 'reject', 'cancel'].includes(action)) {
        if (pending?.status !== 'pending' || (action === 'cancel' ? pending.from !== uid : pending.to !== uid)) fail('failed-precondition', 'Запит вже оброблено або він належить іншій людині.', 409)
        if (action === 'accept' && (ownIds.size >= 200 || targetIds.size >= 200)) fail('resource-exhausted', 'Ліміт: 200 друзів.', 429)
        tx.set(requestPath, { status: action === 'accept' ? 'accepted' : action === 'cancel' ? 'cancelled' : 'rejected', resolvedAt: now }, ['status', 'resolvedAt'])
        if (action !== 'accept') return
        ownIds.add(targetUid); targetIds.add(uid)
      } else {
        ownIds.delete(targetUid); targetIds.delete(uid)
        if (pending) tx.set(requestPath, { status: 'closed', resolvedAt: now }, ['status', 'resolvedAt'])
        if (action === 'block') { blocks.add(targetUid); if (blocks.size > 500) fail('resource-exhausted', 'Ліміт списку блокувань.', 429); tx.set('socialBlocks/' + uid, { uids: [...blocks] }) }
      }
      tx.set(ownPath, { confirmedFriendIds: [...ownIds] }, ['confirmedFriendIds'])
      tx.set(targetPath, { confirmedFriendIds: [...targetIds] }, ['confirmedFriendIds'])
    })
    return { ok: true }
  }
}
