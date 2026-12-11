import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Bookmark, ChevronLeft, ChevronRight, Download, Minus, PanelLeft, Pencil, Plus } from 'lucide-react'
import { db } from '../database/db'
import type { Language, Notebook } from '../types'
import { downloadBlob, updateNotebookPages } from '../services/notebooks'
import { normalizePaper, pageMetadata, type NotebookPageMeta, type PageAction } from '../services/notebookPagesModel'
import { NotebookPageActions, NotebookPageNavigator } from './NotebookPages'
import { PaperControls, paperClass, paperStyle } from './NotebookAppearance'
import { PdfBookViewer } from './PdfBookViewer'
import { Modal } from './Modal'
import { NotebookCanvas } from './NotebookCanvas'

export function NotebookViewer({ notebook, language }: { notebook: Notebook; language: Language }) {
  const ru = language === 'ru'
  const files = useLiveQuery(() => db.files.bulkGet(notebook.fileIds), [notebook.id, notebook.fileIds.join('|')])
  const meta = pageMetadata(notebook)
  const pages = [...notebook.pages.map((text, i) => ({ key: meta[i].id, text, fileId: '', title: meta[i].title })), ...notebook.fileIds.map(id => ({ key: `file-${id}`, text: '', fileId: id, title: '' }))]
  const [cursor, setCursor] = useState(''), [zoom, setZoom] = useState(100), [resource, setResource] = useState<{ id: string; url: string }>()
  const [navigation, setNavigation] = useState(true), [bookmarks, setBookmarks] = useState(false), [edit, setEdit] = useState<{ notebook: Notebook; index: number }>()
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), lock = useRef(false)
  const lastIndex = useRef(0)
  const canvasFlush = useRef<() => Promise<boolean>>(() => Promise.resolve(true))
  const found = pages.findIndex(p => p.key === cursor)
  const index = found >= 0 ? found : Math.min(lastIndex.current, Math.max(0, pages.length - 1)), page = pages[index]
  lastIndex.current = index
  const select = async (i: number) => { if (pages[i] && (page?.fileId || await canvasFlush.current())) setCursor(pages[i].key) }
  const pdfPages = useRef<Record<string, number>>({})
  const file = files?.find(row => row?.id === page?.fileId && row?.userId === notebook.userId)
  const fileRef = useRef(file); fileRef.current = file
  const loadedId = file?.id, url = resource?.id === loadedId ? resource?.url : undefined
  useEffect(() => {
    const blob = fileRef.current?.data
    if (!(blob instanceof Blob) || !loadedId) { setResource(undefined); return }
    const next = URL.createObjectURL(blob); setResource({ id: loadedId, url: next })
    return () => URL.revokeObjectURL(next)
  }, [loadedId])
  const act = async (action: PageAction, original = notebook) => {
    if (lock.current) return false
    lock.current = true; setBusy(true); setError('')
    try {
      if (!page?.fileId && !await canvasFlush.current()) return false
      const fresh = original === notebook ? await db.notebooks.get(notebook.id) : original
      if (!fresh) throw new Error('Notebook unavailable')
      const next = await updateNotebookPages(fresh, action), nextMeta = pageMetadata(next)
      if (action.type === 'add' || action.type === 'duplicate') {
        const oldIds = new Set(meta.map(p => p.id)); setCursor(nextMeta.find(p => !oldIds.has(p.id))?.id ?? '')
      } else if (action.type === 'delete') setCursor(nextMeta[Math.min(index, nextMeta.length - 1)]?.id ?? '')
      else if ('id' in action) setCursor(action.id)
      return true
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); return false }
    finally { lock.current = false; setBusy(false) }
  }
  return <section className="notebook-viewer" aria-label={ru ? 'Просмотр тетради' : 'Перегляд зошита'} aria-busy={busy}>
    <header><strong>{notebook.title}</strong><div className="notebook-viewer-tools">
      <button type="button" className="icon-button" aria-pressed={navigation} aria-label={ru ? 'Панель страниц' : 'Панель сторінок'} onClick={() => setNavigation(v => !v)}><PanelLeft size={17}/></button>
      <button className="icon-button" disabled={index === 0} onClick={() => select(index - 1)} aria-label={ru ? 'Предыдущая страница тетради' : 'Попередня сторінка зошита'}><ChevronLeft size={17}/></button>
      <select aria-label={ru ? 'Страница тетради' : 'Сторінка зошита'} value={page?.key ?? ''} onChange={e => void select(pages.findIndex(p => p.key === e.target.value))}>{pages.map((p, i) => <option key={p.key} value={p.key}>{i + 1} · {p.fileId ? files?.find(f => f?.id === p.fileId)?.name ?? 'Файл' : p.title || (ru ? 'Страница' : 'Сторінка')}</option>)}</select>
      <span>{pages.length ? index + 1 : 0} / {pages.length}</span>
      <button className="icon-button" disabled={index >= pages.length - 1} onClick={() => select(index + 1)} aria-label={ru ? 'Следующая страница тетради' : 'Наступна сторінка зошита'}><ChevronRight size={17}/></button>
      {file && <button className="icon-button" aria-label={ru ? 'Скачать открытый файл' : 'Завантажити відкритий файл'} onClick={() => downloadBlob(file.data, file.name)}><Download size={17}/></button>}
    </div></header>
    {error && <p className="form-error notebook-viewer-error" role="alert">{error}</p>}
    <div className={`notebook-viewer-layout${navigation ? ' with-pages' : ''}`}>
      {navigation && <aside className="notebook-viewer-sidebar"><button className="secondary-button notebook-bookmark-filter" aria-pressed={bookmarks} onClick={() => setBookmarks(v => !v)}><Bookmark size={15}/>{ru ? 'Закладки' : 'Закладки'}</button><NotebookPageNavigator value={notebook} selected={index} onSelect={select} ru={ru} bookmarks={bookmarks}/>{!bookmarks && notebook.fileIds.map((id, i) => <button type="button" key={id} className="notebook-file-nav" aria-current={index === notebook.pages.length + i ? 'page' : undefined} onClick={() => select(notebook.pages.length + i)}>{files?.find(f => f?.id === id)?.name ?? 'Файл'}</button>)}</aside>}
      <div className="notebook-viewer-main">
        {(!page?.fileId) && <div className="notebook-digital-toolbar"><NotebookPageActions value={notebook} index={index} ru={ru} disabled={busy} onAction={action => void act(action)}/>{page && <button className="secondary-button" disabled={busy} onClick={async () => { if (await canvasFlush.current()) { const fresh=await db.notebooks.get(notebook.id); if(fresh)setEdit({notebook:fresh,index}) } }}><Pencil size={15}/>{ru ? 'Текст и бумага' : 'Текст і папір'}</button>}</div>}
        {page?.fileId && file?.type === 'application/pdf' && url ? <PdfBookViewer annotationTarget={{ userId: notebook.userId, kind: 'notebook', id: notebook.id, fileId: file.id }} key={file.id} url={url} title={file.name} initialPage={pdfPages.current[file.id] ?? 1} pageCountHint={1} language={language} onPageChange={page => { pdfPages.current[file.id] = page }}/>
          : <><div className="notebook-zoom"><button className="icon-button" disabled={zoom <= 50} onClick={() => setZoom(z => Math.max(50, z - 25))} aria-label={ru ? 'Уменьшить тетрадь' : 'Зменшити зошит'}><Minus size={16}/></button><button className="secondary-button" onClick={() => setZoom(100)}>{zoom}%</button><button className="icon-button" disabled={zoom >= 300} onClick={() => setZoom(z => Math.min(300, z + 25))} aria-label={ru ? 'Увеличить тетрадь' : 'Збільшити зошит'}><Plus size={16}/></button></div>
            {page && !page.fileId ? <NotebookCanvas key={notebook.userId+notebook.id+page.key} notebook={notebook} index={index} ru={ru} zoom={zoom} onReady={flush => { canvasFlush.current=flush }}/>:<div className="notebook-paper-viewport">{!page ? <p>{ru ? 'Добавь страницу, чтобы начать записи.' : 'Додай сторінку, щоб почати записи.'}</p> : page.fileId ? file && url ? <img className="notebook-photo" src={url} style={{ width: zoom + '%', maxWidth: 'none' }} alt={file.name}/> : <p role="status">{ru ? 'Файл недоступен на этом устройстве. Восстанови его из резервной копии или синхронизации.' : 'Файл недоступний на цьому пристрої. Віднови його з резервної копії або синхронізації.'}</p> : <article className={paperClass(meta[index]?.paper ?? notebook.paper)} style={{ ...paperStyle(meta[index]?.paper ?? notebook.paper), zoom: zoom / 100 }}><header><span>{page.title || (ru ? 'Заметки' : 'Нотатки')}</span><span>{String(index + 1).padStart(2, '0')}</span></header><div className="notebook-page-text">{page.text || (ru ? 'Пустая страница' : 'Порожня сторінка')}</div></article>}</div>}
          </>}
      </div>
    </div>
    {edit && <PageEditDialog notebook={edit.notebook} index={edit.index} ru={ru} onClose={() => setEdit(undefined)} onSave={action => act(action, edit.notebook)}/>}
  </section>
}

function PageEditDialog({ notebook, index, ru, onClose, onSave }: { notebook: Notebook; index: number; ru: boolean; onClose: () => void; onSave: (action: PageAction) => Promise<boolean> }) {
  const original = pageMetadata(notebook)[index]
  const [text, setText] = useState(notebook.pages[index]), [meta, setMeta] = useState<NotebookPageMeta>(original), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false)
  const dirty = text !== notebook.pages[index] || JSON.stringify(meta) !== JSON.stringify(original)
  const lock = useRef(false)
  const close = () => { if (!lock.current && (!dirty || confirm(ru ? 'Закрыть без сохранения страницы?' : 'Закрити без збереження сторінки?'))) onClose() }
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  return <Modal open wide title={ru ? 'Редактировать страницу' : 'Редагувати сторінку'} onClose={close}><form className="notebook-editor notebook-single-page" onSubmit={async e => { e.preventDefault(); if (lock.current) return; lock.current = true; setBusy(true); const ok = await onSave({ type: 'edit', id: meta.id, text, meta }); lock.current = false; setBusy(false); setFailed(!ok); if (ok) onClose() }}>
    <fieldset disabled={busy}><label><span>{ru ? 'Название страницы' : 'Назва сторінки'}</span><input maxLength={100} value={meta.title} onChange={e => setMeta({ ...meta, title: e.target.value })}/></label><label><span>{ru ? 'Запись' : 'Запис'}</span><textarea rows={9} maxLength={100000} className={paperClass(meta.paper ?? notebook.paper)} style={paperStyle(meta.paper ?? notebook.paper)} value={text} onChange={e => setText(e.target.value)}/></label>
      <label><span>{ru ? 'Оформление страницы' : 'Оформлення сторінки'}</span><select aria-label={ru ? 'Оформление страницы' : 'Оформлення сторінки'} value={meta.paper ? 'own' : 'default'} onChange={e => setMeta({ ...meta, paper: e.target.value === 'own' ? normalizePaper(notebook.paper) : undefined })}><option value="default">{ru ? 'Как у тетради' : 'Як у зошита'}</option><option value="own">{ru ? 'Своя разлиновка' : 'Власне лініювання'}</option></select></label>
      {meta.paper && <PaperControls ru={ru} value={meta.paper} onChange={paper => setMeta({ ...meta, paper })}/>}<small>{ru ? 'Оформление всей тетради меняется в «Редактировать тетрадь → Бумага по умолчанию».' : 'Оформлення всього зошита змінюється в «Редагувати зошит → Папір за замовчуванням».'}</small>
    </fieldset>{failed && <p className="form-error" role="alert">{ru ? 'Не удалось сохранить. Текст оставлен в редакторе; проверь сообщение под заголовком тетради.' : 'Не вдалося зберегти. Текст залишено в редакторі; перевір повідомлення під заголовком зошита.'}</p>}<footer><button type="button" disabled={busy} className="secondary-button" onClick={close}>{ru ? 'Отмена' : 'Скасувати'}</button><button className="primary-button" disabled={busy}>{ru ? 'Сохранить страницу' : 'Зберегти сторінку'}</button></footer>
  </form></Modal>
}
