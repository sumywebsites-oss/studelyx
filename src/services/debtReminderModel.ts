import type { DebtReminderPreferences, Homework, Language, Subject } from '../types/index.ts'
import { homeworkDebtAge } from './homeworkModel.ts'
import { homeworkOverdue } from './homeworkOverview.ts'
import { localDateKey } from './schedule.ts'

export const DEFAULT_DEBT_REMINDERS: DebtReminderPreferences = { enabled: false, everyDays: 1, time: '18:00', minimumAgeDays: 0 }
export function validDebtReminders(value: unknown): value is DebtReminderPreferences {
  if (!value || typeof value !== 'object') return false
  const v = value as DebtReminderPreferences
  if (!(typeof v.enabled === 'boolean' && [1, 3, 7].includes(v.everyDays) && typeof v.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v.time) && [0, 3, 7, 14].includes(v.minimumAgeDays))) return false
  if (v.intervalMinutes !== undefined && ![0,30,60,120].includes(v.intervalMinutes)) return false
  if (v.repeatCount !== undefined && (!Number.isSafeInteger(v.repeatCount) || v.repeatCount < 0)) return false
  return !v.intervalMinutes || v.repeatCount !== undefined
}
/** Unknown imported settings never silently opt a user into notifications. */
export function debtReminderPreferences(value: unknown): DebtReminderPreferences {
  return validDebtReminders(value) ? { enabled: value.enabled, everyDays: value.everyDays, time: value.time, minimumAgeDays: value.minimumAgeDays, ...(value.intervalMinutes !== undefined ? {intervalMinutes:value.intervalMinutes,repeatCount:value.repeatCount??1}: {}) } : { ...DEFAULT_DEBT_REMINDERS }
}
function dateOrdinal(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN
  const stamp = Date.parse(date + 'T00:00:00Z')
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === date ? stamp / 86_400_000 : NaN
}
/** Calendar days, not 24-hour intervals: evening reminders stay at local time through DST. */
export function debtReminderSlot(preferences: DebtReminderPreferences, now: Date) {
  if (!validDebtReminders(preferences) || !preferences.enabled || !Number.isFinite(now.getTime())) return undefined
  const [h,m]=preferences.time.split(':').map(Number), start=h*60+m, current=now.getHours()*60+now.getMinutes()
  if(current<start) return undefined
  const slot=preferences.intervalMinutes?Math.floor((current-start)/preferences.intervalMinutes):0
  const minute=start+slot*(preferences.intervalMinutes??0)
  return localDateKey(now)+'T'+String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0')
}
export function debtReminderDue(preferences: DebtReminderPreferences, lastDate: string | undefined, now: Date, lastSlot?:string, deliveredCount=0) {
  if(preferences.intervalMinutes && preferences.repeatCount && deliveredCount>=preferences.repeatCount)return false
  if (!preferences.enabled || !Number.isFinite(now.getTime())) return false
  const [hours, minutes] = preferences.time.split(':').map(Number)
  if (now.getHours() * 60 + now.getMinutes() < hours * 60 + minutes) return false
  const slot=debtReminderSlot(preferences,now)
  if(!slot || (lastSlot && lastSlot>=slot)) return false
  if(preferences.intervalMinutes && lastDate===localDateKey(now)) return !!lastSlot && lastSlot.slice(0,10)===lastDate
  if (!lastDate) return true
  const last = dateOrdinal(lastDate)
  // A malformed receipt must not block the preference forever; future receipts do prevent replay.
  return !Number.isFinite(last) || dateOrdinal(localDateKey(now)) - last >= preferences.everyDays
}

export function debtDigest(items: Homework[], subjects: Subject[], nextLessons: Record<string, number>, preferences: DebtReminderPreferences, now: Date, language: Language) {
  const debts = items.filter(item => homeworkOverdue(item, now) && homeworkDebtAge(item, now) >= preferences.minimumAgeDays)
  if (!debts.length) return
  const ru = language === 'ru', oldest = debts.reduce((age, item) => Math.max(age, homeworkDebtAge(item, now)), 0)
  const upcoming = debts.filter(item => Number.isFinite(nextLessons[item.subjectId]) && nextLessons[item.subjectId] > now.getTime()).sort((a, b) => nextLessons[a.subjectId] - nextLessons[b.subjectId])[0]
  const title = (ru ? 'Учебные долги: ' : 'Навчальні борги: ') + debts.length
  let body = (ru ? 'Самый старый: ' : 'Найстаріший: ') + (oldest ? oldest + ' дн.' : (ru ? 'меньше дня.' : 'менше дня.'))
  if (upcoming) {
    const subject = subjects.find(s => s.id === upcoming.subjectId), name = ru ? subject?.nameRu : subject?.nameUk
    const start = new Date(nextLessons[upcoming.subjectId])
    const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate() + 1)
    const day = localDateKey(start) === localDateKey(now) ? (ru ? 'сегодня' : 'сьогодні') : localDateKey(start) === localDateKey(tomorrow) ? (ru ? 'завтра' : 'завтра') : start.toLocaleDateString(ru ? 'ru-RU' : 'uk-UA', { day: 'numeric', month: 'short' })
    body += ' ' + (ru ? 'Ближайший урок' : 'Найближчий урок') + (name ? ': ' + name : '') + ' — ' + day + ', ' + start.toLocaleTimeString(ru ? 'ru-RU' : 'uk-UA', { hour: '2-digit', minute: '2-digit' }) + '.'
  }
  body += ru ? ' Можно начать с одного задания.' : ' Можна почати з одного завдання.'
  return { title, body, count: debts.length, actionPath: '/homework?filter=overdue' }
}
