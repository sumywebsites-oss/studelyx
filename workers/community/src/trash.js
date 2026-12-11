import { randomUUID } from 'node:crypto'
import { Stamp } from './firestore.js'
import { fail } from './errors.js'
import { activeRestrictions, audience, isOwner } from '../../../functions/social-policy.js'

const validId = value => typeof value === 'string' && /^[A-Za-z0-9_.-]{1,128}$/.test(value)
const denied = message => fail('permission-denied', message, 403)

export function socialTrashTarget(input) {
  if (!validId(input.parentId) || !validId(input.id)) fail('invalid-argument', 'Невірна адреса запису.')
  const paths = {
    post: `publicProfiles/${input.parentId}/posts/${input.id}`,
    profileComment: `publicProfiles/${input.parentId}/comments/${input.id}`,
    contentComment: `appContent/${input.parentId}/comments/${input.id}`,
    news: `spaces/${input.parentId}/news/${input.id}`,
    group: `spaces/${input.id}`,
    membership: `spaces/${input.parentId}/members/${input.id}`,
    content: `appContent/${input.id}`,
    report: `supportReports/${input.id}`,
  }
  if (!paths[input.kind]) fail('invalid-argument', 'Невірний тип запису.')
  return paths[input.kind]
}

const restricted = (state, kinds) => activeRestrictions(state).some(item => kinds.includes(item.kind))
const expires = value => value instanceof Stamp ? value.toMillis() : Date.parse(value?.value || value)
const auditExpiry = () => new Stamp(new Date(Date.now() + 90 * 86400000).toISOString())

async function administrator(db, auth, actor) {
  return isOwner(auth) || actor?.role === 'admin' || actor?.role === 'owner'
}

export async function handleSpaceJoin(db, auth, input) {
  const code = String(input.code || '').trim().toUpperCase()
  if (!/^[A-Z0-9]{8}$/.test(code)) fail('invalid-argument', 'Невірне запрошення.')
  let spaceId
  await db.transaction(async tx => {
    const invitation = await tx.get('spaceInvites/' + code)
    if (!invitation || !validId(invitation.spaceId)) fail('not-found', 'Запрошення недоступне.', 404)
    spaceId = invitation.spaceId
    const groupPath = 'spaces/' + spaceId, memberPath = `${groupPath}/members/${auth.uid}`
    const [group, member, state] = await Promise.all([
      tx.get(groupPath), tx.get(memberPath), tx.get('moderationStates/' + auth.uid),
    ])
    if (!group || group.deletedAt || group.inviteCode !== code || (group.bannedUids || []).includes(auth.uid) || restricted(state, ['social'])) denied('Група недоступна.')
    if (member) return
    const ids = [...new Set([...(group.memberIds || []), auth.uid])]
    if (ids.length > 200) fail('resource-exhausted', 'Ліміт: 200 учасників.', 429)
    tx.set(groupPath, { memberIds: ids, memberCount: ids.length }, ['memberIds', 'memberCount'])
    tx.set(memberPath, { accountId: auth.uid, name: String(auth.token.name || 'Studelyx').slice(0, 100), role: 'student', joinedAt: new Date().toISOString() })
  })
  return { spaceId }
}

export async function handleSocialTrash(db, auth, input) {
  const ownPath = 'publicProfiles/' + auth.uid
  if (input.operation === 'trashList') {
    const actor = await db.get(ownPath)
    const admin = await administrator(db, auth, actor)
    const rows = await db.query('socialTrash', [['deletedBy', 'EQUAL', auth.uid]], 201)
    return rows
      .filter(row => !row.purging && (!row.adminOnly || admin) && expires(row.expiresAt) > Date.now())
      .map(row => ({ id: row.id, kind: row.kind, title: row.title, deletedAt: row.deletedAt, expiresAt: row.expiresAt.toDate().toISOString() }))
      .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt))
  }
  if (input.operation === 'trashPurge') {
    if (!validId(input.trashId)) fail('invalid-argument', 'Невірний ID.')
    const trashPath = 'socialTrash/' + input.trashId
    await db.transaction(async tx => {
      const [row, actor] = await Promise.all([tx.get(trashPath), tx.get(ownPath)])
      if (!row || row.deletedBy !== auth.uid) denied('Недостатньо прав.')
      if (row.adminOnly && !(await administrator(db, auth, actor))) denied('Права адміністратора відкликано.')
      tx.set(trashPath, { purging: true }, ['purging'])
    })
    await purgeSocialTrashRecord(db, trashPath)
    return { ok: true }
  }

  const restoring = input.operation === 'trashRestore'
  if (!restoring && input.operation !== 'trashMove') fail('unimplemented', 'Ця дія ще не підтримується.', 501)
  if (restoring && !validId(input.trashId)) fail('invalid-argument', 'Невірний ID.')
  const trashId = restoring ? input.trashId : randomUUID()
  const trashPath = 'socialTrash/' + trashId
  const auditPath = 'socialAudit/' + randomUUID()
  await db.transaction(async tx => {
    const [stored, actor, state, audit] = await Promise.all([tx.get(trashPath), tx.get(ownPath), tx.get('moderationStates/' + auth.uid), tx.get(auditPath)])
    if (audit) fail('already-exists', 'Повторіть дію.', 409)
    if (restoring && (!stored || stored.deletedBy !== auth.uid || stored.purging || expires(stored.expiresAt) <= Date.now())) denied('Запис недоступний або строк зберігання минув.')
    if (!restoring && stored) fail('already-exists', 'Повторіть дію.', 409)
    const target = restoring ? { ...stored, id: stored.targetId } : input
    const adminRoot = ['content', 'report'].includes(target.kind)
    const path = socialTrashTarget(target)
    const groupId = target.kind === 'group' ? target.id : target.parentId
    const inGroup = ['group', 'membership', 'news'].includes(target.kind)
    const parentPath = adminRoot || target.kind === 'group'
      ? path
      : inGroup
        ? 'spaces/' + groupId
        : target.kind === 'contentComment'
          ? 'appContent/' + target.parentId
          : 'publicProfiles/' + target.parentId
    const membershipPath = inGroup ? `spaces/${groupId}/members/${auth.uid}` : null
    const [snapshot, parent, membership] = await Promise.all([
      tx.get(path),
      parentPath === path ? Promise.resolve(null) : tx.get(parentPath),
      membershipPath === path ? Promise.resolve(null) : membershipPath ? tx.get(membershipPath) : Promise.resolve(null),
    ])
    const parentData = parentPath === path ? snapshot : parent
    const memberData = membershipPath === path ? snapshot : membership
    const row = restoring ? stored.payload : snapshot
    const admin = await administrator(db, auth, actor)
    if (!row || !parentData) fail('not-found', 'Початковий запис або розділ видалено.', 404)
    if (restoring && restricted(state, ['social', 'posting'])) denied('Відновлення обмежено модерацією.')

    if (target.kind === 'group' || adminRoot) {
      if (adminRoot ? !admin : parentData.ownerId !== auth.uid) denied('Недостатньо прав.')
      if (restoring ? parentData.trashId !== trashId : Boolean(parentData.deletedAt)) fail('failed-precondition', 'Стан запису змінився.', 409)
    } else if (target.kind === 'membership') {
      if (target.id !== auth.uid || row.accountId !== auth.uid || row.role === 'owner') denied('Не можна відновити іншого учасника або власника.')
      if (restoring && (parentData.deletedAt || parentData.inviteCode !== stored.inviteCode || (parentData.bannedUids || []).includes(auth.uid))) denied('Група або запрошення більше недоступні.')
    } else {
      const author = target.kind === 'contentComment' ? row.userId : row.authorUid ?? row.authorId
      const ownProfile = ['post', 'profileComment'].includes(target.kind) && target.parentId === auth.uid
      const teacher = inGroup && ['owner', 'teacher'].includes(memberData?.role) && !parentData.deletedAt
      if (target.kind === 'news' ? !teacher : author !== auth.uid && !ownProfile && !admin) denied('Недостатньо прав на запис.')
      if (restoring && !admin && !inGroup && target.kind !== 'contentComment') {
        const targetUid = target.parentId
        const [one, two, targetState] = await Promise.all([
          tx.get('socialBlocks/' + auth.uid), tx.get('socialBlocks/' + targetUid), tx.get('moderationStates/' + targetUid),
        ])
        const profile = { ...parentData, uid: targetUid }
        if ((one?.uids || []).includes(targetUid) || (two?.uids || []).includes(auth.uid) || restricted(targetState, ['profile', 'social']) || !audience(profile.profileVisibility, profile, auth.uid, profile.publicProfile ? 'everyone' : 'nobody') || (target.kind === 'profileComment' && !audience(profile.commentVisibility, profile, auth.uid))) denied('Власник обмежив доступ або коментарі.')
      }
      if (restoring && target.kind === 'contentComment' && parentData.status !== 'published' && !admin) denied('Публікація більше не відкрита.')
    }

    if (restoring) {
      if (adminRoot) tx.set(path, row)
      else if (target.kind === 'group') tx.set(path, { deletedAt: null, trashId: null }, ['deletedAt', 'trashId'])
      else {
        if (snapshot) fail('already-exists', 'На цьому місці вже є запис.', 409)
        if (target.kind === 'membership') {
          const ids = [...new Set([...(parentData.memberIds || []), auth.uid])]
          if (ids.length > 200) fail('resource-exhausted', 'Ліміт: 200 учасників.', 429)
          tx.set(path, { ...row, role: 'student', joinedAt: new Date().toISOString() })
          tx.set(parentPath, { memberIds: ids, memberCount: ids.length }, ['memberIds', 'memberCount'])
        } else tx.set(path, row)
      }
      tx.delete(trashPath)
      tx.set(auditPath, { actorUid: auth.uid, targetUid: auth.uid, kind: 'social-restored', text: String(row.title || row.name || row.text || 'Запис').slice(0, 2000), path, createdAt: new Date().toISOString(), expireAt: auditExpiry() })
      return
    }

    const retention = [7, 30, 90].includes(Number(input.days)) ? Number(input.days) : 30
    const deletedAt = new Date().toISOString()
    tx.set(trashPath, {
      kind: target.kind, parentId: target.parentId, targetId: target.id, deletedBy: auth.uid,
      deletedAt, adminOnly: adminRoot, expiresAt: new Stamp(new Date(Date.now() + retention * 86400000).toISOString()),
      title: String(row.title || row.name || row.text || 'Запис').slice(0, 100), payload: row,
      ...(target.kind === 'membership' ? { inviteCode: parentData.inviteCode || '' } : {}),
    })
    tx.set(auditPath, { actorUid: auth.uid, targetUid: auth.uid, kind: 'social-removed', text: String(row.title || row.name || row.text || 'Запис').slice(0, 2000), path, createdAt: deletedAt, expireAt: auditExpiry() })
    if (target.kind === 'group' || adminRoot) {
      const update = { deletedAt, trashId }
      if (target.kind === 'content') update.status = 'hidden'
      tx.set(path, update, Object.keys(update))
    } else {
      tx.delete(path)
      if (target.kind === 'membership') {
        const ids = (parentData.memberIds || []).filter(value => value !== auth.uid)
        tx.set(parentPath, { memberIds: ids, memberCount: ids.length }, ['memberIds', 'memberCount'])
      }
    }
  })
  return { trashId }
}

async function deleteCollection(db, path) {
  for (let page = 0; page < 20; page++) {
    const rows = await db.list(path, 500)
    if (!rows.length) return
    await db.deleteMany(rows.map(row => `${path}/${row.id}`))
    if (rows.length < 500) return
  }
  throw new Error('Social collection purge limit exceeded')
}

export async function purgeSocialTrashRecord(db, trashPath) {
  const row = await db.get(trashPath)
  if (!row || !row.purging) return
  if (['group', 'content', 'report'].includes(row.kind)) {
    const targetPath = socialTrashTarget({ ...row, id: row.targetId })
    const target = await db.get(targetPath)
    if (target?.trashId === row.id) {
      if (row.kind === 'group') {
        await deleteCollection(db, `${targetPath}/members`)
        await deleteCollection(db, `${targetPath}/news`)
        const inviteCode = target.inviteCode
        if (inviteCode && validId(inviteCode)) {
          const invitePath = 'spaceInvites/' + inviteCode, invite = await db.get(invitePath)
          if (invite?.spaceId === row.targetId) await db.deleteMany([invitePath])
        }
      } else if (row.kind === 'content') {
        await deleteCollection(db, `${targetPath}/comments`)
        await deleteCollection(db, `${targetPath}/reactions`)
      }
      await db.deleteMany([targetPath])
    }
  }
  await db.deleteMany([trashPath])
}

export async function purgeExpiredSocialTrash(db, limit = 25) {
  const rows = await db.query('socialTrash', [['expiresAt', 'LESS_THAN_OR_EQUAL', new Stamp(new Date().toISOString())]], limit)
  for (const row of rows) {
    const path = 'socialTrash/' + row.id
    if (!row.purging) await db.transaction(async tx => {
      const fresh = await tx.get(path)
      if (fresh && expires(fresh.expiresAt) <= Date.now()) tx.set(path, { purging: true }, ['purging'])
    })
    await purgeSocialTrashRecord(db, path)
  }
  return rows.length
}
