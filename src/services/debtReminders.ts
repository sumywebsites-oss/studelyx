import { db } from '../database/db'
import { useAppStore } from '../store/useAppStore'
import type { DebtReminderPreferences, NotificationHistoryEntry } from '../types'
import { debtDigest, debtReminderDue, debtReminderPreferences, debtReminderSlot, validDebtReminders } from './debtReminderModel'
import { nextFocusLessons } from './focusPriority'
import { localDateKey } from './schedule'

export async function saveDebtReminderPreferences(userId: string, settingsId: string, patch: Partial<DebtReminderPreferences>) {
  const allowed = ['enabled', 'everyDays', 'time', 'minimumAgeDays', 'intervalMinutes', 'repeatCount']
  if (Object.keys(patch).some(key => !allowed.includes(key))) throw new Error('Невідоме налаштування / Неизвестная настройка')
  await db.transaction('rw', db.settings, async () => {
    const settings = await db.settings.get(settingsId)
    if (!settings || settings.userId !== userId || useAppStore.getState().userId !== userId) throw new Error('Профіль змінено / Профиль изменён')
    const next = { ...debtReminderPreferences(settings.debtReminders), ...patch }
    if (!validDebtReminders(next)) throw new Error('Перевір частоту та час / Проверь частоту и время')
    const resetSeries=next.enabled&&(!settings.debtReminders?.enabled||(!settings.debtReminders?.intervalMinutes&&next.intervalMinutes))
    if (await db.settings.update(settingsId, { debtReminders: next, ...(resetSeries?{debtReminderSeriesCount:0}:{}) }) !== 1) throw new Error('Не вдалося зберегти / Не удалось сохранить')
    if (useAppStore.getState().userId !== userId) throw new Error('Профіль змінено / Профиль изменён')
  })
}

/** Commit one in-app digest AND its frequency receipt together, across windows.
 * The system toast is a best-effort mirror, not proof of OS delivery. No network in this transaction.
 */
export async function createDebtReminder(userId: string, now = new Date()) {
  if (useAppStore.getState().userId !== userId) return
  const initial = await db.settings.where('userId').equals(userId).first()
  if (!initial || !debtReminderDue(debtReminderPreferences(initial.debtReminders), initial.debtReminderLastDate, now, initial.debtReminderLastSlot, initial.debtReminderSeriesCount)) return
  return db.transaction('rw', [db.settings, db.homework, db.notificationHistory, db.scheduleLessons, db.bellPeriods, db.subjects, db.scheduleExceptions, db.schoolCalendar, db.schoolEvents], async () => {
    const settings = await db.settings.where('userId').equals(userId).first()
    if (!settings || useAppStore.getState().userId !== userId) return
    const preferences = debtReminderPreferences(settings.debtReminders)
    if (!debtReminderDue(preferences, settings.debtReminderLastDate, now, settings.debtReminderLastSlot, settings.debtReminderSeriesCount)) return
    const items = await db.homework.where('userId').equals(userId).toArray()
    const subjects = await db.subjects.toArray(), nextLessons = await nextFocusLessons(userId, now)
    const digest = debtDigest(items, subjects, nextLessons, preferences, now, settings.language)
    if (!digest || useAppStore.getState().userId !== userId) return
    const date = localDateKey(now), slot=debtReminderSlot(preferences,now)!, sourceKey = `${userId}:debt-digest:${preferences.intervalMinutes?slot:date}`
    const existing = await db.notificationHistory.where('sourceKey').equals(sourceKey).first()
    const entry: NotificationHistoryEntry = { id: crypto.randomUUID(), userId, type: 'homework', title: digest.title, body: digest.body, actionPath: digest.actionPath, read: false, sourceKey, createdAt: now.toISOString() }
    if (!existing) await db.notificationHistory.add(entry)
    if (await db.settings.update(settings.id, { debtReminderLastDate: date, debtReminderLastSlot:slot, ...(preferences.intervalMinutes&&!existing?{debtReminderSeriesCount:(settings.debtReminderSeriesCount??0)+1}:{}) }) !== 1) throw new Error('Не вдалося зберегти нагадування / Не удалось сохранить напоминание')
    if (useAppStore.getState().userId !== userId) throw new Error('Профіль змінено / Профиль изменён')
    return existing ? undefined : { entry, sound: settings.notificationSound }
  })
}
