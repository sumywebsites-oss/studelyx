import { catalogEditionForFilename } from '../data/bundledBooks'
import { db } from '../database/db'
import type { Book } from '../types'

/** Recognize an actual textbook PDF even in editions that omit the bundled files. */
export async function importCatalogPdf(userId: string, name: string, blob: Blob, category?: string) {
  const edition = catalogEditionForFilename(name)
  if (!edition) return
  if (await blob.slice(0, 5).text() !== '%PDF-') throw new Error('Invalid PDF')
  const basename = edition.sourceUrl!.split('/').pop()!
  const source = edition.sourceUrl!
  const createdAt = new Date().toISOString()
  const catalogId = 'bundled-' + edition.key + '-' + userId
  return db.transaction('rw', db.books, db.files, async () => {
    const books = await db.books.where('userId').equals(userId).toArray()
    const files = await db.files.bulkGet(books.map(book => book.fileId ?? ''))
    const index = books.findIndex((book, i) => book.id === catalogId || book.sourceUrl === source ||
      files[i]?.name?.toLowerCase() === basename)
    const existing = index < 0 ? undefined : books[index]
    const originalFile = files[index]
    const validFile = originalFile?.userId === userId && originalFile.data instanceof Blob && originalFile.data.size === blob.size
    const fileId = validFile ? originalFile!.id : crypto.randomUUID()
    if (!validFile) await db.files.add({id: fileId, userId, name: basename, type: 'application/pdf', size: blob.size, data: blob, createdAt})
    const generatedTitle = !existing || [basename, basename.slice(0,-4)].includes(existing.titleUk.toLowerCase())
    const generated = !existing || /^(?:імпорт з архіву|импорт из архива)$/i.test(existing.author) ||
      [basename, basename.slice(0,-4)].includes(existing.titleUk.toLowerCase())
    const coverUrl = source.replace('/textbooks/', '/covers/').replace(/\.pdf$/, '.jpg')
    const book: Book = {
      id: existing?.id ?? catalogId, userId, currentPage: 1, progress: 0, createdAt, category,
      titleUk: edition.titleUk, titleRu: edition.titleRu, grade: 8, subjectId: edition.subjectId,
      color: edition.color, descriptionUk: edition.descriptionUk, descriptionRu: edition.descriptionRu,
      author: edition.author, year: edition.year, ...existing,
      ...(generatedTitle ? {titleUk: edition.titleUk, titleRu: edition.titleRu} : {}),
      ...(generated ? {author: edition.author,
        subjectId: edition.subjectId, color: edition.color, year: edition.year, grade: 8} : {}),
      fileId, sourceType: 'local', pageCount: Math.max(existing?.pageCount ?? 0, edition.pageCount ?? 1),
      coverUrl: existing?.coverUrl || coverUrl,
    }
    await db.books.put(book)
    return book
  })
}
