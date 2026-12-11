import { db } from '../database/db'
import { validateSchedulePackage, type TimetablePackage } from '../../shared/schedulePackage'
import { commitSchedule, scheduleDiff, type ScheduleChange } from './scheduleHistory'
import { validateLessons } from './scheduleModel'
import type { BellPeriod, BellSchedule, Book, ScheduleLesson, SchoolCalendarDay, SchoolEvent, Subject } from '../types'

export async function exportTimetable(userId: string, options: { kind: TimetablePackage['kind']; title: string; teachers: boolean; rooms: boolean; links: boolean; calendar: boolean }): Promise<TimetablePackage> {
  const [settings, allLessons, templates, periods, subjects, books, calendar, events] = await Promise.all([
    db.settings.where('userId').equals(userId).first(), db.scheduleLessons.where('userId').equals(userId).toArray(), db.bellSchedules.where('userId').equals(userId).toArray(), db.bellPeriods.where('userId').equals(userId).toArray(), db.subjects.toArray(), db.books.where('userId').equals(userId).toArray(), db.schoolCalendar.where('userId').equals(userId).toArray(), db.schoolEvents.where('userId').equals(userId).toArray(),
  ])
  const lessons = options.kind === 'bells' ? [] : allLessons
  const subjectKeys = new Map(subjects.filter(s => !s.userId || s.userId === userId).map((s, i) => [s.id, `s${i}`]))
  const bellKeys = new Map(templates.map((s, i) => [s.id, `b${i}`]))
  const bookKeys = new Map(books.map((s, i) => [s.id, `k${i}`]))
  const materials = (l: ScheduleLesson) => [...(l.replaceSubjectMaterials ? [] : settings?.subjectMaterials?.[l.subjectId] ?? []), ...(l.materials ?? [])]
  const usedBooks = new Set(lessons.flatMap(l => materials(l).map(m => m.bookId)))
  const usedSubjects = new Set([...lessons.map(l => l.subjectId), ...books.filter(b => usedBooks.has(b.id)).map(b => b.subjectId)])
  const safeColor = (v: string) => /^#[0-9a-f]{6}$/i.test(v) ? v : '#2695d8'
  return validateSchedulePackage({
    format: 'studelyx-schedule', version: 3, kind: options.kind, title: options.title.trim(), createdAt: new Date().toISOString(), appVersion: '1.0.5-RC1',
    activeBell: bellKeys.get(settings?.activeBellScheduleId ?? '') ?? 'b0',
    subjects: subjects.filter(s => usedSubjects.has(s.id) && subjectKeys.has(s.id)).map(s => ({ key: subjectKeys.get(s.id), name: s.nameUk, color: safeColor(s.color) })),
    bells: templates.map(b => ({ key: bellKeys.get(b.id), name: b.nameUk, shift: b.shift ?? 1, periods: periods.filter(p => p.templateId === b.id).map(p => ({ number: p.lessonNumber, start: p.startTime, end: p.endTime })) })),
    lessons: lessons.map(l => ({ day: l.dayOfWeek, number: l.lessonNumber, subject: subjectKeys.get(l.subjectId), teacher: options.teachers ? l.teacher ?? '' : '', room: options.rooms ? l.classroom ?? '' : '', color: safeColor(l.color), url: options.links ? l.onlineUrl ?? '' : '', materials: materials(l).map(m => ({ title: m.title, url: options.links ? m.url ?? '' : '', book: bookKeys.get(m.bookId ?? '') ?? '', page: m.page ?? 0 })) })),
    books: books.filter(b => usedBooks.has(b.id)).map(b => ({ key: bookKeys.get(b.id), title: b.titleUk, author: b.author, grade: b.grade, subject: subjectKeys.get(b.subjectId) })),
    calendar: options.calendar && options.kind !== 'bells' ? calendar.map(c => ({ date: c.date, title: c.title, type: c.type, bell: bellKeys.get(c.bellScheduleId ?? '') ?? '' })) : [],
    events: options.calendar && options.kind !== 'bells' ? events.filter(e => e.type !== 'personal').map(e => ({ title: e.title, start: e.startDate, end: e.endDate, type: e.type, ...(e.startTime?{startTime:e.startTime}:{}), ...(e.endTime?{endTime:e.endTime}:{}) })) : [],
  })
}
export interface TimetableImportOptions {
  calendar?: 'keep' | 'merge' | 'replace'
  exceptions?: 'reject' | 'clear'
  expectedExceptionIds?: string[]
}
export async function importTimetable(userId: string, raw: unknown, mode: 'merge' | 'replace', options: TimetableImportOptions = {}) {
  const p = validateSchedulePackage(raw)
  const [settings, beforeLessons, subjects, books, templates, periods, calendar, events, exceptions] = await Promise.all([
    db.settings.where('userId').equals(userId).first(), db.scheduleLessons.where('userId').equals(userId).toArray(), db.subjects.toArray(), db.books.where('userId').equals(userId).toArray(), db.bellSchedules.where('userId').equals(userId).toArray(), db.bellPeriods.where('userId').equals(userId).toArray(), db.schoolCalendar.where('userId').equals(userId).toArray(), db.schoolEvents.where('userId').equals(userId).toArray(), db.scheduleExceptions.where('userId').equals(userId).toArray(),
  ])
  if (!settings) throw new Error('Профіль не знайдено.')
  const changes: ScheduleChange[] = [], subjectMap = new Map<string, string>(), bookMap = new Map<string, string>(), bellMap = new Map<string, string>()
  const calendarMode=options.calendar??'merge'
  if(p.kind!=='bells'&&mode==='replace'&&exceptions.length) {
    if(options.exceptions!=='clear')throw new Error(`Є ${exceptions.length} разових замін / записів фактичного часу. Перевір їх очищення перед заміною або імпортуй у новий профіль.`)
    const expected=options.expectedExceptionIds
    if(!expected||expected.length!==exceptions.length||exceptions.some(e=>!expected.includes(e.id)))throw new Error('Перелік разових змін оновився. Переглянь імпорт і підтвердь знову.')
    changes.push(...scheduleDiff('scheduleExceptions',exceptions,[]))
  }
  for (const s of p.subjects) {
    const existing = subjects.find(v => (!v.userId || v.userId === userId) && v.nameUk.trim().toLowerCase() === s.name.trim().toLowerCase())
    const id = existing?.id ?? crypto.randomUUID(); subjectMap.set(s.key, id)
    if (!existing) changes.push(...scheduleDiff('subjects', [], [{ id, userId, custom: true, nameUk: s.name, nameRu: s.name, color: s.color, icon: 'BookOpenText', booksCount: 0, answersCount: 0 } satisfies Subject]))
  }
  for (const b of p.books) {
    const existing = books.find(v => v.titleUk === b.title && v.author === b.author && v.grade === b.grade && v.subjectId === subjectMap.get(b.subject))
    const id = existing?.id ?? crypto.randomUUID(); bookMap.set(b.key, id)
    if (!existing) changes.push(...scheduleDiff('books', [], [{ id, userId, subjectId: subjectMap.get(b.subject)!, titleUk: b.title, titleRu: b.title, author: b.author, grade: b.grade, year: new Date().getFullYear(), color: '#2695d8', descriptionUk: 'Метадані з розкладу. Додай файл підручника.', descriptionRu: 'Метаданные из расписания. Добавь файл учебника.', currentPage: 1, progress: 0, pageCount: 0 } satisfies Book]))
  }
  const newTemplates: BellSchedule[] = [], newPeriods: BellPeriod[] = []
  for (const b of p.bells) {
    const id = crypto.randomUUID(); bellMap.set(b.key, id)
    newTemplates.push({ id, userId, nameUk: b.name, nameRu: b.name, shift: b.shift as 1 | 2, active: mode === 'replace' && b.key === p.activeBell })
    newPeriods.push(...b.periods.map(t => ({ id: crypto.randomUUID(), userId, templateId: id, lessonNumber: t.number, startTime: t.start, endTime: t.end })))
  }
  // Keep existing templates: calendars/exceptions may still reference them. Import never deletes books or subjects.
  changes.push(...scheduleDiff('bellSchedules', templates, [...templates.map(t => mode === 'replace' ? { ...t, active: false } : t), ...newTemplates]), ...scheduleDiff('bellPeriods', periods, [...periods, ...newPeriods]))
  const selectedBell = mode === 'replace' ? bellMap.get(p.activeBell)! : settings.activeBellScheduleId
  if (mode === 'replace') changes.push(...scheduleDiff('settings', [settings], [{ ...settings, activeBellScheduleId: selectedBell }]))
  const schedule = (await db.schedules.where('userId').equals(userId).toArray()).find(s => s.active)
  if (p.kind !== 'bells') {
    const imported: ScheduleLesson[] = p.lessons.map(l => ({ id: crypto.randomUUID(), userId, scheduleId: schedule?.id ?? `main-${userId}`, dayOfWeek: l.day, lessonNumber: l.number, subjectId: subjectMap.get(l.subject)!, teacher: l.teacher, classroom: l.room, color: l.color, online: !!l.url, onlineUrl: l.url, note: '', isActive: true, bellPeriodId: [...periods, ...newPeriods].find(t => t.templateId === selectedBell && t.lessonNumber === l.number)?.id ?? '', replaceSubjectMaterials: true, materials: l.materials.map(m => ({ id: crypto.randomUUID(), title: m.title, bookId: bookMap.get(m.book), page: m.page || undefined, url: m.url || undefined })) }))
    const next = mode === 'replace' ? imported : [...beforeLessons, ...imported]
    validateLessons(next) // Merge conflicts are explicit; never silently replace an occupied lesson.
    changes.push(...scheduleDiff('scheduleLessons', beforeLessons, next))
    const newCalendar: SchoolCalendarDay[] = p.calendar.map(c => ({ id: `${userId}-${c.date}`, userId, date: c.date, type: c.type as SchoolCalendarDay['type'], title: c.title, bellScheduleId: bellMap.get(c.bell) }))
    if (calendarMode === 'merge' && newCalendar.some(c => calendar.some(v => v.date === c.date))) throw new Error('Особливі дні перетинаються. Залиши свій календар, явно обери заміну календаря або імпортуй у новий профіль.')
    const newEvents: SchoolEvent[] = p.events.map(e => ({ id: crypto.randomUUID(), userId, title: e.title, startDate: e.start, endDate: e.end, startTime:e.startTime, endTime:e.endTime, type: e.type as SchoolEvent['type'], createdAt: new Date().toISOString() }))
    // Replacing the timetable alone must never silently erase the user's holidays.
    if(calendarMode!=='keep')changes.push(...scheduleDiff('schoolCalendar', calendar, calendarMode === 'replace' ? newCalendar : [...calendar, ...newCalendar]), ...scheduleDiff('schoolEvents', events, calendarMode === 'replace' ? [...events.filter(e => e.type === 'personal'), ...newEvents] : [...events, ...newEvents]))
  }
  await commitSchedule(userId, `Імпорт: ${p.title}`, changes)
}
