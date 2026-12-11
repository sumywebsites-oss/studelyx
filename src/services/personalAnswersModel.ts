import type { Answer, Book, Subject } from '../types/index.ts'

export const MAX_ANSWER_IMPORT_BYTES = 5 * 1024 * 1024
export const MAX_ANSWER_IMPORT_COUNT = 500
export type AnswerContent = Pick<Answer, 'subjectId' | 'bookId' | 'exercise' | 'page' | 'conditionUk' | 'conditionRu' | 'answer' | 'stepsUk' | 'stepsRu' | 'explanationUk' | 'explanationRu' | 'note' | 'attachmentIds'>
type ImportSubject = Pick<Subject, 'id' | 'nameUk' | 'nameRu'>
type ImportBook = Pick<Book, 'id' | 'subjectId' | 'titleUk' | 'titleRu' | 'author' | 'year' | 'grade'>
export interface AnswerPackage { format: 'studelyx-answers'; version: 1; subjects: ImportSubject[]; books: ImportBook[]; answers: AnswerContent[] }
export interface ParsedAnswers { legacy: boolean; subjects: ImportSubject[]; books: ImportBook[]; answers: AnswerContent[] }
function fail(detail: string): never { throw new Error(`Перевірте файл або поля / Проверьте файл или поля: ${detail}`) }
const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : fail('object')
function text(value: unknown, field: string, max: number, required = false) {
  if (value === undefined && !required) return ''
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) return fail(field)
  return value.trim()
}
function steps(value: unknown, field: string) {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > 100) return fail(field)
  return value.map(item => text(item, field, 10000)).filter(Boolean)
}
export function normalizeAnswerContent(value: unknown): AnswerContent {
  const row = record(value)
  if(row.attachmentIds!==undefined&&(!Array.isArray(row.attachmentIds)||row.attachmentIds.length>10||row.attachmentIds.some(id=>typeof id!=='string'||!id||id.length>200)))fail('attachments')
  if (row.page !== undefined && typeof row.page !== 'number' && typeof row.page !== 'string') fail('page')
  const page = row.page === undefined || row.page === '' ? undefined : Number(row.page)
  if (page !== undefined && (!Number.isInteger(page) || page < 1 || page > 100000)) fail('page: 1–100000')
  return {
    subjectId: text(row.subjectId, 'subject', 200, true), bookId: text(row.bookId, 'book', 200) || undefined,
    exercise: text(row.exercise, 'exercise', 160, true), page,
    conditionUk: text(row.conditionUk, 'conditionUk', 30000), conditionRu: text(row.conditionRu, 'conditionRu', 30000),
    answer: text(row.answer, 'answer', 30000, true),
    stepsUk: steps(row.stepsUk, 'stepsUk'), stepsRu: steps(row.stepsRu, 'stepsRu'),
    explanationUk: text(row.explanationUk, 'explanationUk', 30000), explanationRu: text(row.explanationRu, 'explanationRu', 30000),
    note: text(row.note, 'note', 10000) || undefined,
    ...(Array.isArray(row.attachmentIds)&&row.attachmentIds.length?{attachmentIds:[...new Set(row.attachmentIds)] as string[]}:{})
  }
}
/** Text-only packages must deduplicate against answers that also have local files. */
export const answerFingerprint = (answer: AnswerContent) => JSON.stringify(normalizeAnswerContent({...answer,attachmentIds:undefined}))
/** Editing still detects attachment-only changes, even if timestamps coincide. */
export const answerRevision = (answer: Answer) => JSON.stringify(normalizeAnswerContent(answer)) + (answer.updatedAt ?? answer.createdAt)
export function readAnswerPackage(value: unknown): ParsedAnswers {
  const legacy = Array.isArray(value), pkg = legacy ? undefined : record(value)
  if (!legacy && (pkg?.format !== 'studelyx-answers' || pkg.version !== 1)) fail('format / version')
  const rows = legacy ? value : pkg?.answers
  if (!Array.isArray(rows) || !rows.length || rows.length > MAX_ANSWER_IMPORT_COUNT) fail('answers: 1–500')
  // Portable JSON is text-only; a file ID from another profile is never trusted.
  const answers = rows.map(value=>normalizeAnswerContent({...record(value),attachmentIds:undefined}))
  if (legacy) return { legacy: true, answers, books: [...new Set(answers.flatMap(a => a.bookId ? [a.bookId] : []))].map(id => ({id, subjectId: answers.find(a => a.bookId === id)!.subjectId, titleUk: id, titleRu: id, author: '', year: 0, grade: 0})), subjects: [...new Set(answers.map(a => a.subjectId))].map(id => ({id, nameUk: id, nameRu: id})) }
  if (!Array.isArray(pkg!.subjects) || !Array.isArray(pkg!.books) || pkg!.subjects.length > 500 || pkg!.books.length > 500) fail('subjects / books')
  const subjects: ImportSubject[] = pkg!.subjects.map(value => { const row = record(value); return {id: text(row.id, 'subject key', 200, true), nameUk: text(row.nameUk, 'nameUk', 160, true), nameRu: text(row.nameRu, 'nameRu', 160, true)} })
  const books: ImportBook[] = pkg!.books.map(value => { const row = record(value); if (!Number.isInteger(row.year) || Number(row.year) < 0 || Number(row.year) > 3000 || !Number.isInteger(row.grade) || Number(row.grade) < 0 || Number(row.grade) > 12) fail('book year / grade'); return {id: text(row.id, 'book key', 200, true), subjectId: text(row.subjectId, 'book subject', 200, true), titleUk: text(row.titleUk, 'titleUk', 500, true), titleRu: text(row.titleRu, 'titleRu', 500, true), author: text(row.author, 'author', 500), year: Number(row.year), grade: Number(row.grade)} })
  if (new Set(subjects.map(s => s.id)).size !== subjects.length || new Set(books.map(b => b.id)).size !== books.length) fail('duplicate keys')
  if (books.some(b => !subjects.some(s => s.id === b.subjectId)) || answers.some(a => !subjects.some(s => s.id === a.subjectId) || (a.bookId && !books.some(b => b.id === a.bookId && b.subjectId === a.subjectId)))) fail('unresolved subject / book')
  return {legacy, subjects, books, answers}
}
export function createAnswerPackage(answers: Answer[], subjects: Subject[], books: Book[]): AnswerPackage {
  if (!answers.length || answers.length > MAX_ANSWER_IMPORT_COUNT) fail('answers: 1–500')
  const subjectIds = [...new Set(answers.map(a => a.subjectId))], bookIds = [...new Set(answers.flatMap(a => a.bookId ? [a.bookId] : []))]
  const subjectKeys = new Map(subjectIds.map((id, i) => [id, `s${i + 1}`])), bookKeys = new Map(bookIds.map((id, i) => [id, `b${i + 1}`]))
  const pkg: AnswerPackage = {format: 'studelyx-answers', version: 1,
    subjects: subjectIds.map(id => { const s = subjects.find(s => s.id === id); return {id: subjectKeys.get(id)!, nameUk: s?.nameUk || id, nameRu: s?.nameRu || id} }),
    books: bookIds.map(id => { const b = books.find(b => b.id === id), subjectId = answers.find(a => a.bookId === id)!.subjectId; return {id: bookKeys.get(id)!, subjectId: subjectKeys.get(subjectId)!, titleUk: b?.titleUk || id, titleRu: b?.titleRu || id, author: b?.author || '', year: b?.year || 0, grade: b?.grade || 0} }),
    answers: answers.map(a => ({...normalizeAnswerContent({...a,attachmentIds:undefined}), subjectId: subjectKeys.get(a.subjectId)!, bookId: a.bookId ? bookKeys.get(a.bookId) : undefined})),
  }
  const json = JSON.stringify(pkg)
  if (new TextEncoder().encode(json).length > MAX_ANSWER_IMPORT_BYTES) fail('file > 5 MB')
  readAnswerPackage(pkg)
  return pkg
}
export function localAnswerText(answer: Answer, ru: boolean) {
  return {condition: (ru ? answer.conditionRu : answer.conditionUk) || answer.conditionUk || answer.conditionRu,
    steps: (ru ? answer.stepsRu : answer.stepsUk)?.length ? (ru ? answer.stepsRu : answer.stepsUk) : answer.stepsUk?.length ? answer.stepsUk : answer.stepsRu ?? [],
    explanation: (ru ? answer.explanationRu : answer.explanationUk) || answer.explanationUk || answer.explanationRu}
}
export function copyAnswerText(answer: Answer, ru: boolean) {
  const {condition, steps, explanation} = localAnswerText(answer, ru)
  return [ `${ru ? 'Упражнение' : 'Вправа'} ${answer.exercise}`, answer.page ? `${ru ? 'Страница' : 'Сторінка'} ${answer.page}` : '', condition, `${ru ? 'Ответ' : 'Відповідь'}: ${answer.answer}`, steps.map((step, i) => `${i + 1}. ${step}`).join('\n'), explanation, answer.note ? `${ru ? 'Заметка' : 'Нотатка'}: ${answer.note}` : '' ].filter(Boolean).join('\n\n')
}
