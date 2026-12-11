import type { BellPeriod, ScheduleLesson, SchedulePreferences } from '../types/index.ts'

export const scheduleViews = ['day', 'cards', 'table', 'week', 'timeline', 'compact'] as const
export const defaultSchedulePreferences: SchedulePreferences = {
  days: [1, 2, 3, 4, 5], firstDay: 1, maxLessons: 12, lessonMinutes: 45, breakMinutes: 10,
  showTeacher: true, showRoom: true, showNumber: true, showMaterials: true,
  showHomework: true, showOnline: true, showColor: true, showEmpty: true, showMeals: true,
  density: 'normal', views: {}, bellView: 'table', meals: [],
}
export const minute = (value: string) => {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new Error('Невірний час. Використай ГГ:ХХ.')
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3))
}
export function clock(value: number) {
  if (!Number.isInteger(value) || value < 0 || value > 1439) throw new Error('Розклад виходить за межі дня.')
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
}
export function validatePeriods(periods: BellPeriod[]) {
  const groups = new Map<string, BellPeriod[]>()
  for (const p of periods) groups.set(p.templateId, [...(groups.get(p.templateId) ?? []), p])
  for (const group of groups.values()) {
    let end = -1; const numbers = new Set<number>()
    for (const p of group.toSorted((a, b) => a.lessonNumber - b.lessonNumber)) {
      if (!Number.isInteger(p.lessonNumber) || p.lessonNumber < 1 || p.lessonNumber > 30 || numbers.has(p.lessonNumber)) throw new Error('Номери дзвінків мають бути унікальними (1–30).')
      const start = minute(p.startTime), finish = minute(p.endTime)
      if (finish <= start || start < end) throw new Error('Уроки перетинаються або кінець раніше початку.')
      numbers.add(p.lessonNumber); end = finish
    }
  }
}
export function validateLessons(lessons: ScheduleLesson[], maximum = 30) {
  const positions = new Set<string>()
  for (const l of lessons) {
    if (!Number.isInteger(l.dayOfWeek) || l.dayOfWeek < 1 || l.dayOfWeek > 7 || !Number.isInteger(l.lessonNumber) || l.lessonNumber < 1 || l.lessonNumber > maximum) throw new Error(`День: 1–7; номер уроку: 1–${maximum}.`)
    const key = `${l.scheduleId}:${l.dayOfWeek}:${l.lessonNumber}`
    if (positions.has(key)) throw new Error('На цьому місці вже є урок. Обери інший номер або перенеси урок.')
    positions.add(key)
    if (!l.subjectId) throw new Error('Обери предмет.')
    if (l.onlineUrl && !safeScheduleUrl(l.onlineUrl)) throw new Error('Посилання має починатися з https:// або http://.')
  }
}
export function safeScheduleUrl(value: string) {
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : undefined } catch { return undefined }
}
export function generatePeriods(userId: string, templateId: string, start: string, count: number, duration: number, breaks: number[]) {
  if (!Number.isInteger(count) || count < 1 || count > 30 || !Number.isInteger(duration) || duration < 1 || duration > 240 || breaks.some(b => !Number.isInteger(b) || b < 0 || b > 180)) throw new Error('Перевір тривалість уроків і перерв.')
  let cursor = minute(start)
  return Array.from({ length: count }, (_, index): BellPeriod => {
    const p = { id: crypto.randomUUID(), userId, templateId, lessonNumber: index + 1, startTime: clock(cursor), endTime: clock(cursor + duration) }
    cursor += duration + (breaks[index] ?? 0); return p
  })
}
export function changeBreak(periods: BellPeriod[], id: string, duration: number) {
  if (!Number.isInteger(duration) || duration < 0 || duration > 180) throw new Error('Перерва: від 0 до 180 хвилин.')
  const sorted = periods.toSorted((a, b) => a.lessonNumber - b.lessonNumber), index = sorted.findIndex(p => p.id === id)
  if (index < 0 || !sorted[index + 1]) return sorted
  const delta = duration - (minute(sorted[index + 1].startTime) - minute(sorted[index].endTime))
  const next = sorted.map((p, i) => i > index ? { ...p, startTime: clock(minute(p.startTime) + delta), endTime: clock(minute(p.endTime) + delta) } : p)
  validatePeriods(next); return next
}
/** Insertion opens a slot; swap preserves the occupied positions. No record is dropped. */
export function moveLesson(lessons: ScheduleLesson[], id: string, day: number, position: number, periods: BellPeriod[], mode: 'insert' | 'swap' = 'insert', copy = false) {
  const source = lessons.find(l => l.id === id)
  if (!source) throw new Error('Урок не знайдено. Онови розклад.')
  if (!copy && source.dayOfWeek === day && source.lessonNumber === position) return lessons
  const target = lessons.find(l => l.scheduleId === source.scheduleId && l.dayOfWeek === day && l.lessonNumber === position && l.id !== id)
  const binding = (n: number) => periods.find(p => p.lessonNumber === n)?.id ?? ''
  let next: ScheduleLesson[]
  if (mode === 'swap' && target && !copy) {
    next = lessons.map(l => l.id === id ? { ...l, dayOfWeek: day, lessonNumber: position, bellPeriodId: binding(position) } : l.id === target.id ? { ...l, dayOfWeek: source.dayOfWeek, lessonNumber: source.lessonNumber, bellPeriodId: binding(source.lessonNumber) } : l)
  } else {
    next = lessons.filter(l => copy || l.id !== id).map(l => {
      let number = l.lessonNumber
      if (!copy && l.scheduleId === source.scheduleId && l.dayOfWeek === source.dayOfWeek && number > source.lessonNumber) number--
      if (l.scheduleId === source.scheduleId && l.dayOfWeek === day && number >= position) number++
      return number === l.lessonNumber ? l : { ...l, lessonNumber: number, bellPeriodId: binding(number) }
    })
    next.push({ ...source, id: copy ? crypto.randomUUID() : source.id, dayOfWeek: day, lessonNumber: position, bellPeriodId: binding(position) })
  }
  validateLessons(next); return next
}

/** Remove all sources first, then insert one ordered block. Input rows are never mutated. */
export function transferLessonBlock(lessons: ScheduleLesson[], sources: ScheduleLesson[], day: number, position: number | 'end', periods: BellPeriod[], copy = false) {
  if (!sources.length) return lessons
  const ordered = sources.toSorted((a,b)=>a.dayOfWeek-b.dayOfWeek||a.lessonNumber-b.lessonNumber)
  const ids = new Set(ordered.map(l=>l.id)), scheduleId = ordered[0].scheduleId
  if (ids.size!==ordered.length || ordered.some(l=>l.scheduleId!==scheduleId)) throw new Error('Обери уроки одного розкладу без повторів.')
  if (!copy && ordered.some(l=>JSON.stringify(lessons.find(v=>v.id===l.id))!==JSON.stringify(l))) throw new Error('Вирізаний урок уже змінився. Виділи його ще раз.')
  const binding = (n:number) => periods.find(p=>p.lessonNumber===n)?.id??''
  const remaining = lessons.filter(l=>copy||!ids.has(l.id)).map(l=>{
    const number=l.lessonNumber-(copy||l.scheduleId!==scheduleId?0:ordered.filter(s=>s.dayOfWeek===l.dayOfWeek&&s.lessonNumber<l.lessonNumber).length)
    return number===l.lessonNumber?l:{...l,lessonNumber:number,bellPeriodId:binding(number)}
  })
  const start=position==='end'?Math.max(0,...remaining.filter(l=>l.scheduleId===scheduleId&&l.dayOfWeek===day).map(l=>l.lessonNumber))+1:position
  const next=remaining.map(l=>l.scheduleId===scheduleId&&l.dayOfWeek===day&&l.lessonNumber>=start?{...l,lessonNumber:l.lessonNumber+ordered.length,bellPeriodId:binding(l.lessonNumber+ordered.length)}:l)
  next.push(...ordered.map((l,i)=>({...l,id:copy?crypto.randomUUID():l.id,dayOfWeek:day,lessonNumber:start+i,bellPeriodId:binding(start+i)})))
  validateLessons(next);return next
}
