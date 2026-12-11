import { db } from '../database/db'
import { recoveryStore } from './recoveryStore'
import { trashRetention } from './trash'
import { useAppStore } from '../store/useAppStore'
import { requireParentalFeature } from './parentalControl'
import { portableFocus, type FocusSession } from './focusModel'

const excluded = new Set(['users', 'syncAccounts', 'spaces', 'news', 'trash'])
export async function captureRecoveryPoint(userId: string, title: string) {
  const user = await db.users.get(userId)
  if (!user) return
  const payload: Record<string, unknown[]> = {}
  await db.transaction('r', db.tables, async () => {
    for (const table of db.tables) if (!excluded.has(table.name)) payload[table.name] = await table.where('userId').equals(userId).toArray()
  })
  payload.focusSessions = (payload.focusSessions as FocusSession[]).map(portableFocus)
  const settings = await db.settings.where('userId').equals(userId).first()
  const id = crypto.randomUUID()
  await recoveryStore.points.add({ id, userId, sourceName: user.name, title, createdAt: new Date().toISOString(), days: trashRetention(settings?.trashRetentionDays), payload })
  return id
}
export async function captureAllRecoveryPoints(title: string) {
  for (const user of await db.users.toArray()) await captureRecoveryPoint(user.id, title)
}
export async function purgeRecoveryPoints() {
  await recoveryStore.points.filter(item => !!item.days && Date.parse(item.createdAt) + item.days * 86400000 <= Date.now()).delete()
}
/** Restore records to their original existing profile; never restore login credentials or overwrite new rows. */
export async function restoreRecoveryPoint(id: string, userId: string) {
  if (useAppStore.getState().userId !== userId) throw new Error('Откройте исходный профиль / Відкрийте початковий профіль')
  requireParentalFeature(userId, 'profileRemoval')
  const point = await recoveryStore.points.get(id)
  if (!point || point.userId !== userId || (point.days && Date.parse(point.createdAt) + point.days * 86400000 <= Date.now())) throw new Error('Недоступная точка восстановления / Недоступна точка відновлення')
  await db.transaction('rw', db.tables, async () => {
    if (!await db.users.get(userId)) throw new Error('Сначала восстановите исходный профиль из резервного файла / Спочатку відновіть початковий профіль із резервного файлу')
    for (const [name, values] of Object.entries(point.payload)) {
      if (excluded.has(name) || !db.tables.some(t => t.name === name)) throw new Error('Недопустимая таблица')
      for (const value of values) {
        const row = value as { id: string; userId: string }
        if (row.userId !== userId) throw new Error('Недопустимый профиль')
        const current = await db.table(name).get(row.id)
        // Binary files cannot be compared using JSON (different Blobs serialize as {}).
        if (current && (name === 'files' || JSON.stringify(current) !== JSON.stringify(row))) throw new Error('Есть новые или изменённые данные. Сначала сохраните резервную копию и уберите конфликтующие записи в корзину. / Є нові або змінені дані.')
        if (!current) {
          const slots: Record<string, string[]> = { notes: ['entityType', 'entityId'], bookmarks: ['bookId', 'page'], favorites: ['entityType', 'entityId'], bellPeriods: ['templateId', 'lessonNumber'], scheduleLessons: ['scheduleId', 'dayOfWeek', 'lessonNumber'], schoolCalendar: ['date'], notificationHistory: ['sourceKey'] }
          const keys = slots[name]
          if (keys && await db.table(name).where('userId').equals(userId).filter(other => keys.every(key => other[key] === (row as unknown as Record<string, unknown>)[key])).count()) throw new Error('На этом месте уже есть новая запись / На цьому місці вже є новий запис')
        }
      }
    }
    for (const [name, rows] of Object.entries(point.payload)) for (const value of rows) {
      const row = value as { id: string }
      if (!await db.table(name).get(row.id)) await db.table(name).add(name === 'focusSessions' ? portableFocus(value as FocusSession) : row)
    }
  })
  await recoveryStore.points.delete(id)
}
