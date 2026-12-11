import type { Homework, Language } from '../types/index.ts'
import { homeworkDeadline, homeworkRemaining, homeworkOverdue } from './homeworkOverview.ts'

export function homeworkTitle(item: Homework, language: Language = 'uk') {
  return item.title?.trim() || (language === 'ru' ? item.descriptionRu || item.description : item.description).trim().split('\n')[0].slice(0, 120) || (item.exercise?.trim() ? (language === 'ru' ? 'Упражнение ' : 'Вправа ') + item.exercise.trim() : item.pages?.trim() ? (language === 'ru' ? 'Страницы ' : 'Сторінки ') + item.pages.trim() : (language === 'ru' ? 'Задание без названия' : 'Завдання без назви'))
}
/** Only trim a repeated heading in the list. Never rewrite stored instructions. */
export function homeworkExcerpt(item: Homework, language: Language = 'uk') {
  const description = (language === 'ru' ? item.descriptionRu || item.description : item.description).trim()
  const title = homeworkTitle(item, language).trim()
  const normalized = (value: string) => value.replace(/\s+/g, ' ').trim().toLocaleLowerCase()
  if (normalized(description) === normalized(title)) return ''
  if (!item.title?.trim()) {
    const lines = description.split('\n')
    return lines[0].length <= 120 ? lines.slice(1).join('\n').trim() : description.slice(title.length).trim()
  }
  if (description.toLocaleLowerCase().startsWith(title.toLocaleLowerCase()) && /[\s:—–.]/.test(description.charAt(title.length))) return description.slice(title.length).replace(/^[\s:—–.]+/, '')
  return description
}
export function homeworkReferences(value: string, paragraphs = false) {
  if (value.length > 300) throw new Error('Забагато сторінок або параграфів / Слишком длинный список')
  const text = value.trim().replace(/[–—]/g, '-').replace(paragraphs ? /§\s*/g : /$^/g, '')
  if (!text) return ''
  return text.split(/[,;\n]/).map(part => {
    const match = part.trim().match(/^(\d{1,5})(?:\s*-\s*(\d{1,5}))?$/)
    if (!match) throw new Error('Формат: 12–15, 18 / Формат: 12–15, 18')
    const first = Number(match[1]), last = Number(match[2] || match[1])
    if (first < 1 || last < first || last > 10000) throw new Error('Перевір порядок і номери / Проверь порядок и номера')
    return first === last ? String(first) : first + '–' + last
  }).join(', ')
}
export const homeworkPages = (item: Homework) => item.pages ?? (item.page ? String(item.page) : '')
export function homeworkSafeUrl(value: string) {
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : undefined } catch { return undefined }
}
export function homeworkTimeLabel(item: Homework, now: Date, language: Language = 'uk') {
  const ru = language === 'ru'
  if (!homeworkRemaining(item)) return ''
  const deadline = homeworkDeadline(item)
  if (!Number.isFinite(deadline)) return ru ? 'Без срока' : 'Без терміну'
  const seconds = Math.max(0, Math.ceil((deadline - now.getTime()) / 1000))
  if (deadline < now.getTime()) return ru ? 'Срок истёк' : 'Термін минув'
  const days = Math.floor(seconds / 86400), hours = Math.floor(seconds / 3600) % 24, minutes = Math.floor(seconds / 60) % 60
  if (days) return `${days} ${ru ? 'д' : 'дн'} ${hours} ${ru ? 'ч' : 'год'}`
  if (hours) return `${hours} ${ru ? 'ч' : 'год'} ${minutes} ${ru ? 'мин' : 'хв'}`
  if (seconds >= 60) return `${Math.floor(seconds / 60)} ${ru ? 'мин' : 'хв'}`
  return `${seconds} с`
}
export function homeworkDebtAge(item: Homework, now: Date) {
  return homeworkOverdue(item, now) ? Math.floor((now.getTime() - homeworkDeadline(item)) / 86400000) : 0
}
export function homeworkStatusText(item: Homework, language: Language) {
  const labels: Record<string, [string, string]> = { pending:['До виконання','К выполнению'],todo:['До виконання','К выполнению'],progress:['В процесі','В процессе'],done:['Виконано','Выполнено'],archived:['В архіві','В архиве'],none:['Не задано','Не задано'],cancelled:['Скасовано вчителем','Отменено учителем'],'not-required':['Не потрібно виконувати','Не нужно выполнять'],submitted:['Уже здано','Уже сдано'] }
  return labels[item.debtDisposition === 'hidden' ? item.status : item.debtDisposition || item.status]?.[language === 'ru' ? 1 : 0] || item.status
}

export interface HomeworkDraft {
  subjectId: string; bookId: string; title: string; description: string; pages: string; paragraphs: string; exercise: string;
  assignedDate: string; dueDate: string; dueTime: string; kind: 'homework' | 'classwork'; status: Homework['status']; personalNote: string;
  links: NonNullable<Homework['links']>;
  deadlineMode?: 'fixed' | 'next-lesson';
  nextLesson?: NonNullable<Homework['dueRule']>;
}
export function homeworkPatch(draft: HomeworkDraft, original?: Homework): Partial<Homework> {
  const pages = homeworkReferences(draft.pages), paragraphs = homeworkReferences(draft.paragraphs, true)
  if (!draft.subjectId) throw new Error('Обери предмет / Выбери предмет')
  for (const value of original?.origin === 'microsoft-teams' ? [] : draft.deadlineMode === 'next-lesson' ? [draft.assignedDate] : [draft.assignedDate, draft.dueDate]) {
    const date = new Date(value + 'T12:00:00')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || date.getFullYear() !== Number(value.slice(0,4)) || date.getMonth()+1 !== Number(value.slice(5,7)) || date.getDate() !== Number(value.slice(8,10))) throw new Error('Некоректна дата / Некорректная дата')
  }
  if (original?.origin !== 'microsoft-teams' && draft.deadlineMode !== 'next-lesson' && draft.dueDate < draft.assignedDate) throw new Error('Термін раніше видачі / Срок раньше выдачи')
  if (draft.dueTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.dueTime)) throw new Error('Некоректний час / Некорректное время')
  if (!['pending','progress','done','none','archived'].includes(draft.status)) throw new Error('Некоректний статус / Некорректный статус')
  if (draft.title.length > 200 || draft.description.length > 30000 || draft.personalNote.length > 30000 || draft.links.length > 12) throw new Error('Перевищено ліміт тексту або посилань / Превышен лимит текста или ссылок')
  const links = draft.links.filter(link => link.title.trim() || link.url.trim()).map(link => {
    const url = homeworkSafeUrl(link.url.trim())
    if (!url || url.length > 2048 || link.title.length > 160) throw new Error('Посилання: лише http/https без пароля / Ссылка: только http/https без пароля')
    return { id:link.id, title:link.title.trim() || new URL(url).hostname, url }
  })
  const patch: Partial<Homework> = { subjectId:draft.subjectId, bookId:draft.bookId || undefined, title:draft.title.trim(), description:draft.description.trim(),descriptionRu:draft.description.trim(),pages,paragraphs,page:pages?Number(pages.match(/^\d+/)?.[0]):undefined,exercise:draft.exercise.trim(),assignedDate:draft.assignedDate,dueDate:draft.dueDate,dueTime:draft.dueTime || undefined,kind:draft.kind,status:draft.status,personalNote:draft.personalNote,links }
  if (original?.status !== draft.status) patch.debtDisposition = undefined
  if (draft.deadlineMode === 'fixed') patch.dueRule = undefined
  if (draft.deadlineMode === 'next-lesson') { delete patch.dueDate; delete patch.dueTime }
  // Imported source fields are owned by Teams. Local additions are retained independently.
  if (original?.origin === 'microsoft-teams') for (const key of ['subjectId','description','descriptionRu','assignedDate','dueDate','dueTime','dueRule'] as const) delete patch[key]
  return patch
}
