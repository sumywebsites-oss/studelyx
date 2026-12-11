import { createHash, randomUUID } from 'node:crypto'
import { Stamp } from './firestore.js'
import { fail } from './errors.js'
import { activeRestrictions, isOwner, restrictionKinds, username } from '../../../functions/social-policy.js'

const validId = value => typeof value === 'string' && /^[A-Za-z0-9_.-]{1,128}$/.test(value)
const denied = message => fail('permission-denied', message, 403)
const clean = (value, max) => String(value || '').trim().slice(0, max)

async function requireAdmin(db, auth, tx = db) {
  const actor = await tx.get('publicProfiles/' + auth.uid)
  if (!isOwner(auth) && !['admin', 'owner'].includes(actor?.role)) denied('Недостатньо прав.')
  return actor
}

async function targetUid(db, value, tx = db) {
  const target = String(value || '').trim()
  if (target.startsWith('@')) {
    let name
    try { name = username(target) } catch { fail('invalid-argument', 'Невірне @ім’я.') }
    const rows = await tx.query('publicProfiles', [['username', 'EQUAL', name]], 2)
    if (rows.length !== 1) fail('not-found', 'Профіль не знайдено. Спробуйте постійний ID.', 404)
    return rows[0].id
  }
  const uid = target.replace(/^ST-/i, '')
  if (!validId(uid) || uid.startsWith('__studelyx_')) fail('invalid-argument', 'Невірний ID.')
  return uid
}

const reportKinds = new Set(['user', 'post', 'profileComment', 'contentComment', 'group', 'news'])
function reportedPath(input) {
  const kind = input.targetKind
  if (!reportKinds.has(kind)) fail('invalid-argument', 'Невірний тип скарги.')
  if (kind === 'user') return 'publicProfiles/' + String(input.targetUid || '').replace(/^ST-/i, '')
  if (!validId(input.parentId) || !validId(input.targetId)) fail('invalid-argument', 'Невірна адреса матеріалу.')
  return {
    post: `publicProfiles/${input.parentId}/posts/${input.targetId}`,
    profileComment: `publicProfiles/${input.parentId}/comments/${input.targetId}`,
    contentComment: `appContent/${input.parentId}/comments/${input.targetId}`,
    group: `spaces/${input.targetId}`,
    news: `spaces/${input.parentId}/news/${input.targetId}`,
  }[kind]
}

export async function createSocialReport(db, auth, input) {
  const category = clean(input.category, 40)
  const reason = clean(input.reason, 1200)
  if (!['spam', 'harassment', 'danger', 'privacy', 'impersonation', 'other'].includes(category) || reason.length < 10) fail('invalid-argument', 'Оберіть причину та додайте опис від 10 символів.')
  const path = reportedPath(input)
  const target = await db.get(path)
  if (!target) fail('not-found', 'Матеріал більше недоступний.', 404)
  const targetAccountId = input.targetKind === 'user'
    ? target.id
    : target.authorUid || target.authorId || target.userId || target.ownerId || ''
  if (targetAccountId === auth.uid) fail('failed-precondition', 'Не можна скаржитися на власний матеріал.', 409)
  const id = randomUUID(), now = new Date().toISOString()
  await db.transaction(async tx => {
    const [empty, state] = await Promise.all([tx.get('socialReports/' + id), tx.get('moderationStates/' + auth.uid)])
    if (empty) fail('already-exists', 'Повторіть дію.', 409)
    if (activeRestrictions(state).some(item => item.kind === 'social')) denied('Соціальні дії обмежено модерацією.')
    tx.set('socialReports/' + id, {
      reporterUid: auth.uid, targetUid: targetAccountId, targetKind: input.targetKind,
      targetId: input.targetId || target.id, parentId: input.parentId || '', path,
      category, reason, status: 'open', createdAt: now,
      snapshot: {
        title: clean(target.title || target.name || '', 160),
        text: clean(target.text || target.body || target.bio || '', 2000),
        authorUid: clean(targetAccountId, 128),
      },
    })
  })
  return { id, status: 'open' }
}

export async function handleModeration(db, auth, input) {
  if (input.operation === 'reportCreate') return createSocialReport(db, auth, input)
  await requireAdmin(db, auth)
  if (input.operation === 'adminReports') {
    const status = ['open', 'reviewing', 'resolved', 'dismissed'].includes(input.status) ? input.status : 'open'
    const rows = await db.query('socialReports', [['status', 'EQUAL', status]], 200)
    return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(row => ({
      id: row.id, reporterUid: row.reporterUid, targetUid: row.targetUid, targetKind: row.targetKind,
      targetId: row.targetId, parentId: row.parentId, category: row.category, reason: row.reason,
      status: row.status, createdAt: row.createdAt, snapshot: row.snapshot,
      resolvedAt: row.resolvedAt, resolutionNote: row.resolutionNote,
    }))
  }
  if (input.operation === 'reportResolve') {
    if (!validId(input.reportId) || !['reviewing', 'resolved', 'dismissed'].includes(input.status)) fail('invalid-argument', 'Невірне рішення.')
    const path = 'socialReports/' + input.reportId
    await db.transaction(async tx => {
      const [report] = await Promise.all([tx.get(path), requireAdmin(db, auth, tx)])
      if (!report) fail('not-found', 'Скаргу не знайдено.', 404)
      tx.set(path, { status: input.status, resolutionNote: clean(input.note, 500), resolvedAt: new Date().toISOString(), resolvedBy: auth.uid }, ['status', 'resolutionNote', 'resolvedAt', 'resolvedBy'])
    })
    return { ok: true }
  }
  if (!['adminCase', 'moderate'].includes(input.operation)) fail('unimplemented', 'Ця дія ще не підтримується.', 501)
  const uid = await targetUid(db, input.target)
  const target = await db.get('publicProfiles/' + uid)
  if (!target) fail('not-found', 'Профіль не знайдено.', 404)
  if (input.operation === 'moderate') {
    const kind = input.kind, reason = clean(input.reason, 500), days = Number(input.days)
    if (!['warning', 'revoke', ...restrictionKinds].includes(kind) || reason.length < 5) fail('invalid-argument', 'Вкажіть тип і причину (5–500 символів).')
    if (uid === auth.uid) fail('failed-precondition', 'Не можна модерувати власний акаунт.', 409)
    if (!['warning', 'revoke'].includes(kind) && ![1, 7, 30, 3650].includes(days)) fail('invalid-argument', 'Невірний строк.')
    const eventPath = 'moderationEvents/' + randomUUID(), now = new Date().toISOString()
    await db.transaction(async tx => {
      const [freshTarget, _actor, event, state] = await Promise.all([
        tx.get('publicProfiles/' + uid), requireAdmin(db, auth, tx), tx.get(eventPath), tx.get('moderationStates/' + uid),
      ])
      if (!freshTarget || event) fail('failed-precondition', 'Стан профілю змінився.', 409)
      if (freshTarget.role === 'owner' || (freshTarget.role === 'admin' && !isOwner(auth))) denied('Не можна обмежувати цей службовий акаунт.')
      if (kind === 'revoke') tx.set('moderationStates/' + uid, {})
      else if (kind !== 'warning') {
        const until = new Stamp(new Date(Date.now() + days * 86400000).toISOString())
        tx.set('moderationStates/' + uid, { [kind]: { reason, until } }, state ? [kind] : undefined)
      }
      tx.set(eventPath, { actorUid: auth.uid, targetUid: uid, kind, reason, createdAt: now, ...(!['warning', 'revoke'].includes(kind) ? { until: new Date(Date.now() + days * 86400000).toISOString() } : {}) })
    })
  }
  const [state, moderation, activity] = await Promise.all([
    db.get('moderationStates/' + uid), db.query('moderationEvents', [['targetUid', 'EQUAL', uid]], 100), db.query('socialAudit', [['targetUid', 'EQUAL', uid]], 100),
  ])
  return {
    uid, username: target.username || '', displayName: target.displayName, role: target.role,
    restrictions: activeRestrictions(state),
    events: [...moderation, ...activity].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100).map(row => ({ id: row.id, actorUid: row.actorUid, targetUid: row.targetUid, kind: row.kind, reason: row.reason, text: row.text, path: row.path, createdAt: row.createdAt, until: row.until })),
  }
}

export function reportFingerprint(input) {
  return createHash('sha256').update(JSON.stringify(input)).digest('hex')
}
