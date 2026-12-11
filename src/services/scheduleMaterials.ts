import { db } from '../database/db'
import { catalogSourceForUrl } from '../data/bookCatalogSources'
import { apiUrl } from './api'
import type { Book, LessonMaterial, ScheduleLesson, UserSettings } from '../types'

export function lessonMaterials(lesson: ScheduleLesson, settings?: UserSettings): LessonMaterial[] {
  return [...(lesson.replaceSubjectMaterials ? [] : settings?.subjectMaterials?.[lesson.subjectId] ?? []), ...(lesson.materials ?? [])]
}
export async function downloadLessonBook(book: Book, signal: AbortSignal, progress: (percent: number) => void) {
  if (book.fileId && await db.files.get(book.fileId)) return
  if (!book.sourceUrl || !['bundled', 'pdf-url', 'downloaded'].includes(book.sourceType ?? '')) throw new Error('Додай пряму PDF-адресу або файл у бібліотеці.')
  const source = new URL(book.sourceUrl, document.baseURI)
  if (!['https:', 'http:', 'file:'].includes(source.protocol) || source.username || source.password) throw new Error('Невірна адреса PDF.')
  const policy = catalogSourceForUrl(source.href)
  if (policy && !policy.allowOffline) throw new Error('Джерело дозволяє лише перегляд. Завантаження не виконується.')
  const url = policy?.allowOffline ? apiUrl(`/api/catalog/file?url=${encodeURIComponent(source.href)}`) : source.href
  const response = await fetch(url, { signal, credentials: 'omit' })
  if (!response.ok || !response.body) throw new Error('Не вдалося отримати PDF. Перевір інтернет і дозвіл джерела.')
  const reader = response.body.getReader(), limit = 128 * 1024 * 1024, size = Number(response.headers.get('content-length')) || 0
  if (size > limit) { await reader.cancel(); throw new Error('Файл більший за 128 МБ.') }
  const chunks: Uint8Array<ArrayBuffer>[] = []; let loaded = 0
  for (;;) { const { value, done } = await reader.read(); if(done)break; loaded += value.byteLength; if(loaded > limit){await reader.cancel();throw new Error('Файл більший за 128 МБ.')}; chunks.push(value as Uint8Array<ArrayBuffer>); progress(size ? Math.min(99,Math.round(loaded/size*100)) : 0) }
  const blob = new Blob(chunks, { type: 'application/pdf' })
  if ((await blob.slice(0,5).text()) !== '%PDF-') throw new Error('Отримано не PDF. Відкрий джерело в бібліотеці.')
  signal.throwIfAborted()
  await db.transaction('rw',db.books,db.files,async()=>{
    const current=await db.books.get(book.id)
    if(!current||current.userId!==book.userId||current.sourceUrl!==book.sourceUrl)throw new Error('Книжку змінено. Завантажений файл не записано.')
    if(current.fileId&&await db.files.get(current.fileId))return
    const fileId=crypto.randomUUID()
    await db.files.add({id:fileId,userId:book.userId,name:book.titleUk+'.pdf',type:'application/pdf',size:blob.size,data:blob,createdAt:new Date().toISOString()})
    await db.books.update(book.id,{fileId,sourceType:'downloaded'})
  })
  progress(100)
}
