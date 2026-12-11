import { db } from '../database/db'

export const scheduleTables = ['scheduleLessons', 'bellPeriods', 'bellSchedules', 'scheduleExceptions', 'schoolCalendar', 'schoolEvents', 'schedules', 'settings', 'subjects', 'teachers', 'books'] as const
export type ScheduleTable = typeof scheduleTables[number]
type Row = Record<string, unknown> & { id: string; userId?: string }
export interface ScheduleChange { table: ScheduleTable; id: string; before?: Row; after?: Row }
export interface ScheduleEdit { id: string; userId: string; createdAt: number; label: string; changes: ScheduleChange[]; undone: number }
const canonical = (value: unknown): string => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => a.localeCompare(b))) : v)
export function scheduleDiff(table: ScheduleTable, before: object[], after: object[]): ScheduleChange[] {
  const left = new Map((before as Row[]).map(v => [v.id, v])), right = new Map((after as Row[]).map(v => [v.id, v]))
  return [...new Set([...left.keys(), ...right.keys()])].filter(id => canonical(left.get(id)) !== canonical(right.get(id))).map(id => ({ table, id, before: left.get(id), after: right.get(id) }))
}
function checkOwner(userId: string, change: ScheduleChange) {
  if (!scheduleTables.includes(change.table) || [change.before, change.after].some(v => v && (v.id !== change.id || v.userId !== userId))) throw new Error('Не можна змінювати дані іншого профілю.')
}
async function apply(userId: string, changes: ScheduleChange[], reverse = false) {
  for (const change of changes) {
    checkOwner(userId, change)
    const expected = reverse ? change.after : change.before, value = reverse ? change.before : change.after
    const actual = await db.table(change.table).get(change.id)
    if (change.table === 'settings' && expected && value && actual) {
      const fields = [...new Set([...Object.keys(expected), ...Object.keys(value)])].filter(k => canonical(expected[k]) !== canonical(value[k]))
      if (fields.some(k => canonical(actual[k]) !== canonical(expected[k]))) throw new Error('Налаштування розкладу вже змінилися. Онови сторінку.')
      const updated = { ...actual }
      for (const field of fields) { if (value[field] === undefined) delete updated[field]; else updated[field] = value[field] }
      await db.settings.put(updated)
      continue
    }
    if (canonical(actual) !== canonical(expected)) throw new Error('Ці дані вже змінилися в іншому вікні. Онови розклад; зміни не застосовано.')
    if (value) await db.table(change.table).put(value)
    else await db.table(change.table).delete(change.id)
  }
}
export async function commitSchedule(userId: string, label: string, changes: ScheduleChange[]) {
  if (!changes.length) return
  const journal = db.table<ScheduleEdit>('scheduleEdits')
  await db.transaction('rw', [...scheduleTables.map(t => db.table(t)), journal], async () => {
    await apply(userId, changes)
    const history = (await journal.where('userId').equals(userId).toArray()).sort((a, b) => a.createdAt - b.createdAt)
    await journal.bulkDelete(history.filter(e => e.undone).map(e => e.id))
    const applied = history.filter(e => !e.undone)
    await journal.bulkDelete(applied.slice(0, Math.max(0, applied.length - 49)).map(e => e.id))
    await journal.add({ id: crypto.randomUUID(), userId, label, changes, undone: 0, createdAt: Math.max(Date.now(), (history.at(-1)?.createdAt ?? 0) + 1) })
  })
  if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('studelyx:schedule-changed',{detail:{userId}}))
}
export async function replaySchedule(userId: string, redo = false) {
  const journal = db.table<ScheduleEdit>('scheduleEdits')
  await db.transaction('rw', [...scheduleTables.map(t => db.table(t)), journal], async () => {
    const entries = (await journal.where('userId').equals(userId).toArray()).filter(e => Boolean(e.undone) === redo).sort((a, b) => a.createdAt - b.createdAt)
    const entry = redo ? entries[0] : entries.at(-1)
    if (!entry) return
    await apply(userId, entry.changes, !redo)
    await journal.update(entry.id, { undone: redo ? 0 : 1 })
  })
  if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('studelyx:schedule-changed',{detail:{userId}}))
}
