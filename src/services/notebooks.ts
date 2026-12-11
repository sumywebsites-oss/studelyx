import { db } from '../database/db'
import { useAppStore } from '../store/useAppStore'
import type { Notebook, FileRecord } from '../types'
import { changeNotebookPages, normalizeCover, normalizePaper, pageMetadata, type PageAction } from './notebookPagesModel'

export type NotebookDraft = Pick<Notebook, 'title' | 'kind' | 'description' | 'pages' | 'paper' | 'pageMeta' | 'deletedPages' | 'cover'>
const message = 'Профиль или запись изменены. Откройте тетрадь заново. / Профіль або запис змінено. Відкрийте зошит знову.'
export async function saveNotebook(userId: string, subjectId: string, draft: NotebookDraft, files: File[], original?: Notebook, retainedIds = original?.fileIds ?? []) {
  const title = draft.title.trim()
  if (!title || title.length > 120 || !['digital', 'photo', 'printed'].includes(draft.kind)) throw new Error('Проверьте название и тип / Перевірте назву й тип')
  if (draft.pages.length > 500 || draft.pages.some(page => page.length > 100000)) throw new Error('Слишком большой текст / Завеликий текст')
  for (const file of files) {
    const image = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)
    const pdf = file.type === 'application/pdf' && new TextDecoder().decode(await file.slice(0, 5).arrayBuffer()) === '%PDF-'
    if (!(image || (draft.kind === 'printed' && pdf)) || !file.size || file.size > 100 * 1024 * 1024) throw new Error('Нужны фото PNG/JPEG/WebP/GIF или PDF до 100 МБ / Потрібні фото PNG/JPEG/WebP/GIF або PDF до 100 МБ')
  }
  return db.transaction('rw', [db.users, db.subjects, db.notebooks, db.files], async () => {
    const subject = await db.subjects.get(subjectId)
    if (useAppStore.getState().userId !== userId || !await db.users.get(userId) || !subject || (subject.userId && subject.userId !== userId)) throw new Error(message)
    const current = original && await db.notebooks.get(original.id)
    if (original && (!current || current.userId !== userId || current.subjectId !== subjectId || JSON.stringify(current) !== JSON.stringify(original))) throw new Error(message)
    if (retainedIds.some(id => !current?.fileIds.includes(id))) throw new Error(message)
    if (draft.kind !== 'digital' && !retainedIds.length && !files.length) throw new Error('Добавьте хотя бы один файл / Додайте хоча б один файл')
    const now = new Date().toISOString(), fileIds = [...retainedIds]
    for (const file of files) {
      const id = crypto.randomUUID()
      await db.files.add({ id, userId, name: file.name, type: file.type, size: file.size, data: file, createdAt: now })
      fileIds.push(id)
    }
    const result: Notebook = { ...current, ...draft, title, description: draft.description?.trim().slice(0, 1000), pages: [...draft.pages], id: current?.id ?? crypto.randomUUID(), userId, subjectId, fileIds, createdAt: current?.createdAt ?? now, updatedAt: now }
    result.paper = normalizePaper(result.paper)
    result.cover = normalizeCover(result.cover)
    result.pageMeta = pageMetadata(result)
    if(current?.pdfAnnotations)result.pdfAnnotations=current.pdfAnnotations
    await db.notebooks.put(result)
    // Detached files remain in full backups rather than being destructively deleted by an edit.
    if (useAppStore.getState().userId !== userId) throw new Error(message)
    return result
  })
}

/** Compare the opening snapshot so an older view cannot overwrite another window. */
export async function updateNotebookPages(original: Notebook, action: PageAction) {
  return db.transaction('rw', [db.users, db.notebooks], async () => {
    const current = await db.notebooks.get(original.id)
    if (useAppStore.getState().userId !== original.userId || !await db.users.get(original.userId) || !current || current.userId !== original.userId || JSON.stringify(current) !== JSON.stringify(original)) throw new Error(message)
    const result: Notebook = { ...current, ...changeNotebookPages(current, action), updatedAt: new Date().toISOString() }
    await db.notebooks.put(result)
    if (useAppStore.getState().userId !== original.userId) throw new Error(message)
    return result
  })
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob), link = document.createElement('a')
  link.href = url; link.download = name; link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export async function exportNotebook(notebook: Notebook) {
  if (useAppStore.getState().userId !== notebook.userId) throw new Error(message)
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  const files = await db.files.bulkGet(notebook.fileIds)
  if (files.some(file => !file || file.userId !== notebook.userId)) throw new Error('Файл недоступен на этом устройстве / Файл недоступний на цьому пристрої')
  zip.file('notebook.txt', [notebook.title, notebook.description ?? '', ...notebook.pages.map((text, index) => `--- ${index + 1} ---\n${text}`)].join('\n\n'))
  const attachments = await Promise.all((files as FileRecord[]).map(async (file, index) => {
    const path = `files/${index + 1}-${file.name.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 120)}`
    zip.file(path, await file.data.arrayBuffer())
    return { id: file.id, name: file.name, type: file.type, path }
  }))
  zip.file('notebook.json', JSON.stringify({ format: 'studelyx-notebook', version: 2, title: notebook.title, kind: notebook.kind, description: notebook.description, pages: notebook.pages, pageMeta: notebook.pageMeta, paper: notebook.paper, cover: notebook.cover, deletedPages: notebook.deletedPages, attachments, pdfAnnotations:notebook.pdfAnnotations }, null, 2))
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
  if (useAppStore.getState().userId !== notebook.userId) throw new Error(message)
  downloadBlob(blob, `${notebook.title.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80)}.zip`)
}
