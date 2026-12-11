import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore'
import { socialCall } from './socialBackend'
import { moveSocialToTrash } from './socialTrash'
import { sendBrowserNotification } from './desktopBackground'
import { db } from '../database/db'
import { firestore, requireFirebaseUser } from './firebase'
import { SyncError } from './sync'
import { recordNotificationHistory } from './notificationHistory'
import { requireParentalFeature } from './parentalControl'
import type { NewsItem, NewsType, StudySpace } from '../types'

interface RemoteSpace extends Omit<StudySpace, 'userId' | 'role'> { memberIds: string[] }
interface RemoteNews extends Omit<NewsItem, 'userId' | 'read' | 'appliedAt'> {}

function withoutUndefined<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => withoutUndefined(item)) as T
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([, item]) => item !== undefined).map(([key, item]) => [key, withoutUndefined(item)])) as T
  return value
}

async function accountFor(userId: string) {
  requireParentalFeature(userId, 'community')
  const account = await db.syncAccounts.where('userId').equals(userId).first()
  if (!account) throw new SyncError('Сначала подключите облачную синхронизацию в настройках', 404)
  const user = await requireFirebaseUser(account.accountId)
  return { account, user }
}

async function roleFor(spaceId: string, uid: string) {
  const member = await getDoc(doc(firestore, 'spaces', spaceId, 'members', uid))
  return (member.data()?.role || 'student') as StudySpace['role']
}

export async function refreshSpaces(userId: string) {
  const { user } = await accountFor(userId)
  const result = await getDocs(query(collection(firestore, 'spaces'), where('memberIds', 'array-contains', user.uid)))
  const spaces = await Promise.all(result.docs.filter(item => !item.data().deletedAt).map(async (item) => {
    const remote = item.data() as RemoteSpace
    return { id: item.id, userId, name: remote.name, type: remote.type, role: await roleFor(item.id, user.uid), inviteCode: remote.inviteCode, memberCount: Number(remote.memberCount || remote.memberIds?.length || 1), createdAt: remote.createdAt } satisfies StudySpace
  }))
  await db.transaction('rw', db.spaces, db.news, async () => {
    const remoteIds = new Set(spaces.map((space) => space.id))
    const cached = await db.spaces.where('userId').equals(userId).toArray()
    const removed = cached.filter((space) => !remoteIds.has(space.id)).map((space) => space.id)
    await db.spaces.bulkDelete(removed)
    await db.news.where('userId').equals(userId).filter(item => removed.includes(item.spaceId)).delete()
    if (spaces.length) await db.spaces.bulkPut(spaces)
  })
  return spaces
}

export async function refreshNews(userId: string, notify = false) {
  const spaces = await refreshSpaces(userId)
  const initializedKey = `studyflow-news-initialized-${userId}`
  const canNotify = notify && localStorage.getItem(initializedKey) === 'true' && 'Notification' in window && Notification.permission === 'granted'
  for (const space of spaces) {
    const result = await getDocs(collection(firestore, 'spaces', space.id, 'news'))
    const items = result.docs.map((item) => ({ id: item.id, ...item.data() } as RemoteNews)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const ids = new Set(items.map(item => item.id))
    await db.news.where('userId').equals(userId).filter(item => item.spaceId === space.id && !ids.has(item.id)).delete()
    for (const remote of items) {
      const existing = await db.news.get(remote.id)
      await db.news.put({ ...remote, userId, read: existing?.read ?? false, appliedAt: existing?.appliedAt })
      if (!existing && canNotify) {
        const body = `${space.name} · ${remote.body.slice(0, 150)}`
        await recordNotificationHistory({ userId, type: 'news', title: remote.title, body, sourceKey: `news:${remote.id}`, actionPath: '/news' })
        await sendBrowserNotification({ userId, title: remote.title, body, path: '/news', key: `studyflow-news-${remote.id}` })
      }
    }
  }
  localStorage.setItem(initializedKey, 'true')
}

export async function createSpace(userId: string, input: { name: string; type: 'class' | 'family' }) {
  const { user } = await accountFor(userId)
  const id = crypto.randomUUID()
  const inviteCode = crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()
  const createdAt = new Date().toISOString()
  await setDoc(doc(firestore, 'spaces', id), { id, name: input.name.trim(), type: input.type, inviteCode, memberIds: [user.uid], memberCount: 1, ownerId: user.uid, createdAt })
  await setDoc(doc(firestore, 'spaces', id, 'members', user.uid), { accountId: user.uid, name: user.displayName || 'Studelyx', email: user.email || '', role: 'owner', joinedAt: createdAt })
  await setDoc(doc(firestore, 'spaceInvites', inviteCode), { spaceId: id, ownerId: user.uid, createdAt })
  const space: StudySpace = { id, userId, name: input.name.trim(), type: input.type, role: 'owner', inviteCode, memberCount: 1, createdAt }
  await db.spaces.put(space)
  return space
}

export async function joinSpace(userId: string, code: string) {
  await accountFor(userId)
  const { spaceId } = await socialCall<{ spaceId: string }>('spaceJoin', { code: code.trim().replace(/\s/g, '').toUpperCase() })
  await refreshSpaces(userId)
  const space = await db.spaces.get(spaceId)
  if (!space) throw new SyncError('Не удалось загрузить учебную группу', 500)
  return space
}

export async function leaveSpace(userId: string, spaceId: string) {
  const { user } = await accountFor(userId)
  await moveSocialToTrash('membership', spaceId, user.uid)
  await db.transaction('rw', db.spaces, db.news, async () => {
    await db.spaces.delete(spaceId)
    await db.news.where('spaceId').equals(spaceId).delete()
  })
}

export async function deleteSpace(userId: string, spaceId: string) {
  await accountFor(userId)
  await moveSocialToTrash('group', spaceId, spaceId)
  await db.transaction('rw', db.spaces, db.news, async () => {
    await db.spaces.delete(spaceId)
    await db.news.where('spaceId').equals(spaceId).delete()
  })
}

export async function publishNews(userId: string, spaceId: string, input: { type: NewsType; title: string; body: string; payload: NewsItem['payload'] }) {
  const { user } = await accountFor(userId)
  const member = await getDoc(doc(firestore, 'spaces', spaceId, 'members', user.uid))
  const role = member.data()?.role
  if (role !== 'owner' && role !== 'teacher') throw new SyncError('Только учитель или владелец группы может публиковать новости', 403)
  const id = crypto.randomUUID(); const createdAt = new Date().toISOString()
  const remote: RemoteNews = { id, spaceId, type: input.type, title: input.title.trim(), body: input.body.trim(), payload: input.payload, authorName: user.displayName || member.data()?.name || 'Studelyx', createdAt }
  await setDoc(doc(firestore, 'spaces', spaceId, 'news', id), withoutUndefined(remote))
  const item: NewsItem = { ...remote, userId, read: true }
  await db.news.put(item)
  return item
}

export async function publishImportedNews(userId: string, spaceId: string, input: { id: string; title: string; body: string; authorName: string; createdAt: string }) {
  const { user } = await accountFor(userId)
  const role = await roleFor(spaceId, user.uid)
  if (role !== 'owner' && role !== 'teacher') throw new SyncError('Только учитель или владелец группы может переносить новости Telegram', 403)
  const remote: RemoteNews = {
    id: input.id,
    spaceId,
    type: 'announcement',
    title: input.title.trim(),
    body: input.body.trim(),
    payload: {},
    authorName: input.authorName.trim() || 'Telegram',
    createdAt: input.createdAt,
  }
  await setDoc(doc(firestore, 'spaces', spaceId, 'news', input.id), withoutUndefined(remote), { merge: true })
  const existing = await db.news.get(input.id)
  const item: NewsItem = { ...remote, userId, read: existing?.read ?? true, appliedAt: existing?.appliedAt }
  await db.news.put(item)
  return item
}

export interface SpaceMember { accountId: string; name: string; email: string; role: 'owner' | 'teacher' | 'student'; joinedAt: string }
export async function loadSpaceMembers(userId: string, spaceId: string) {
  await accountFor(userId)
  const result = await getDocs(collection(firestore, 'spaces', spaceId, 'members'))
  return result.docs.map((item) => item.data() as SpaceMember)
}
export async function changeMemberRole(userId: string, spaceId: string, memberId: string, role: 'teacher' | 'student') {
  const { user } = await accountFor(userId)
  if (await roleFor(spaceId, user.uid) !== 'owner') throw new SyncError('Только владелец может менять роли', 403)
  await updateDoc(doc(firestore, 'spaces', spaceId, 'members', memberId), { role })
}

export async function markSpaceNewsRead(userId: string, spaceId: string) {
  const unread = await db.news.where('spaceId').equals(spaceId).filter((item) => item.userId === userId && !item.read).toArray()
  await db.news.bulkPut(unread.map((item) => ({ ...item, read: true })))
}

export async function applyNewsChange(item: NewsItem) {
  if (item.type === 'lesson-change' && item.payload.date && item.payload.lessonNumber) {
    await db.scheduleExceptions.put({ id: `news-${item.id}`, userId: item.userId, date: item.payload.date, lessonNumber: item.payload.lessonNumber, type: 'changed', note: item.body })
  } else if (item.type === 'bell-change' && item.payload.lessonNumber && (item.payload.startTime || item.payload.endTime)) {
    const settings = await db.settings.where('userId').equals(item.userId).first()
    if (settings) {
      const period = await db.bellPeriods.where('[templateId+lessonNumber]').equals([settings.activeBellScheduleId, item.payload.lessonNumber]).first()
      if (period) await db.bellPeriods.update(period.id, { ...(item.payload.startTime ? { startTime: item.payload.startTime } : {}), ...(item.payload.endTime ? { endTime: item.payload.endTime } : {}) })
    }
  }
  await db.news.update(item.id, { appliedAt: new Date().toISOString(), read: true })
}
