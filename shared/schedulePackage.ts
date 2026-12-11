/** Wire format shared by the browser and Worker. Never accept database rows verbatim. */
export interface TimetablePackage {
  format: 'studelyx-schedule'; version: 3; kind: 'schedule' | 'bells' | 'class';
  createdAt: string; appVersion: string; title: string;
  subjects: { key: string; name: string; color: string }[];
  bells: { key: string; name: string; shift: number; periods: { number: number; start: string; end: string }[] }[];
  activeBell: string;
  lessons: { day: number; number: number; subject: string; teacher: string; room: string; color: string; url: string; materials: { title: string; url: string; book: string; page: number }[] }[];
  books: { key: string; title: string; author: string; grade: number; subject: string }[];
  calendar: { date: string; type: string; title: string; bell: string }[];
  events: { title: string; start: string; end: string; type: string; startTime?: string; endTime?: string }[];
}
export const MAX_PACKAGE_BYTES = 262144
export function validateSchedulePackage(input: unknown): TimetablePackage {
  const fail = (): never => { throw new Error('Непідтримуваний або пошкоджений пакет розкладу. Дані не змінено.') }
  const object = (v: unknown, keys: string[]): Record<string, any> => {
    if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).some(k => !keys.includes(k))) return fail()
    return v as Record<string, any>
  }
  const text = (v: unknown, max = 200): string => typeof v === 'string' && v.length <= max && ![...v].some(c => c.charCodeAt(0) < 32 && !['\t', '\n', '\r'].includes(c)) ? v : fail()
  const number = (v: unknown, min: number, max: number): number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : fail()
  const list = <T>(v: unknown, max: number, fn: (x: unknown) => T): T[] => Array.isArray(v) && v.length <= max ? v.map(fn) : fail()
  const choice = <T extends string>(v: unknown, values: T[]): T => values.includes(v as T) ? v as T : fail()
  const key = (v: unknown) => { const s = text(v, 80); return /^[A-Za-z0-9_-]+$/.test(s) ? s : fail() }
  const color = (v: unknown) => /^#[0-9a-f]{6}$/i.test(text(v, 7)) ? v as string : fail()
  const time = (v: unknown) => /^([01]\d|2[0-3]):[0-5]\d$/.test(text(v, 5)) ? v as string : fail()
  const date = (v: unknown) => { const s = text(v, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s ? s : fail() }
  const url = (v: unknown) => { const s = text(v, 2000); if (!s) return ''; try { const u = new URL(s); if (['https:', 'http:'].includes(u.protocol) && !u.username && !u.password) return s } catch { /* reject */ } return fail() }
  if (new TextEncoder().encode(JSON.stringify(input)).length > MAX_PACKAGE_BYTES) fail()
  const p = object(input, ['format', 'version', 'kind', 'createdAt', 'appVersion', 'title', 'subjects', 'bells', 'activeBell', 'lessons', 'books', 'calendar', 'events'])
  if (p.format !== 'studelyx-schedule' || p.version !== 3) fail()
  const result: TimetablePackage = {
    format: 'studelyx-schedule', version: 3, kind: choice(p.kind, ['schedule', 'bells', 'class']), createdAt: text(p.createdAt, 40), appVersion: text(p.appVersion, 40), title: text(p.title),
    subjects: list(p.subjects, 100, v => { const x = object(v, ['key', 'name', 'color']); return { key: key(x.key), name: text(x.name), color: color(x.color) } }),
    bells: list(p.bells, 20, v => { const x = object(v, ['key', 'name', 'shift', 'periods']); return { key: key(x.key), name: text(x.name), shift: number(x.shift, 1, 2), periods: list(x.periods, 30, v => { const y = object(v, ['number', 'start', 'end']); return { number: number(y.number, 1, 30), start: time(y.start), end: time(y.end) } }) } }),
    activeBell: key(p.activeBell),
    lessons: list(p.lessons, 210, v => { const x = object(v, ['day', 'number', 'subject', 'teacher', 'room', 'color', 'url', 'materials']); return { day: number(x.day, 1, 7), number: number(x.number, 1, 30), subject: key(x.subject), teacher: text(x.teacher), room: text(x.room), color: color(x.color), url: url(x.url), materials: list(x.materials, 20, v => { const m = object(v, ['title', 'url', 'book', 'page']); return { title: text(m.title), url: url(m.url), book: m.book ? key(m.book) : '', page: number(m.page, 0, 100000) } }) } }),
    books: list(p.books, 200, v => { const x = object(v, ['key', 'title', 'author', 'grade', 'subject']); return { key: key(x.key), title: text(x.title), author: text(x.author), grade: number(x.grade, 1, 12), subject: key(x.subject) } }),
    calendar: list(p.calendar, 366, v => { const x = object(v, ['date', 'type', 'title', 'bell']); return { date: date(x.date), type: choice(x.type, ['holiday', 'vacation', 'weekend', 'remote', 'shortened', 'no-lessons']), title: text(x.title), bell: x.bell ? key(x.bell) : '' } }),
    events: list(p.events, 100, v => { const x = object(v, ['title', 'start', 'end', 'type', 'startTime', 'endTime']); return { title: text(x.title), start: date(x.start), end: date(x.end), type: choice(x.type, ['holiday', 'vacation', 'exam', 'school']), ...(x.startTime===undefined?{}:{startTime:time(x.startTime)}), ...(x.endTime===undefined?{}:{endTime:time(x.endTime)}) } }),
  }
  const unique = (values: string[]) => { if (new Set(values).size !== values.length) fail() }
  unique(result.subjects.map(x => x.key)); unique(result.bells.map(x => x.key)); unique(result.books.map(x => x.key)); unique(result.calendar.map(x => x.date))
  unique(result.lessons.map(x => `${x.day}:${x.number}`))
  if (!result.bells.some(b => b.key === result.activeBell)) fail()
  for (const b of result.bells) {
    unique(b.periods.map(x => String(x.number))); let end = ''
    for (const t of b.periods.toSorted((a, b) => a.number - b.number)) { if (t.start >= t.end || t.start < end) fail(); end = t.end }
  }
  for (const l of result.lessons) { if (!result.subjects.some(s => s.key === l.subject)) fail(); for (const m of l.materials) if (m.book && !result.books.some(b => b.key === m.book)) fail() }
  for (const b of result.books) if (!result.subjects.some(s => s.key === b.subject)) fail()
  for (const c of result.calendar) if (c.bell && !result.bells.some(b => b.key === c.bell)) fail()
  for (const e of result.events) if (`${e.start}T${e.startTime??'00:00'}` > `${e.end}T${e.endTime??'23:59'}`) fail()
  if (result.kind === 'bells' && (result.lessons.length || result.books.length || result.subjects.length || result.events.length || result.calendar.length)) fail()
  return result
}
