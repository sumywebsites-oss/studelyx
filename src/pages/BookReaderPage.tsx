import { moveToTrash } from '../services/trash'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Bookmark, CheckCircle2, ChevronDown, ExternalLink, FileQuestion, Heart, LibraryBig, Save, Sparkles, Pencil, BookOpen, NotebookPen, Printer, Info } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'
import { BookmarkToast } from '../components/BookmarkToast'
import { PdfBookViewer } from '../components/PdfBookViewer'
import { BookEditorModal } from '../components/BookEditorModal'
import { BookDetailsDialog } from '../components/BookDetailsDialog'
import { NotebookSection } from '../components/NotebookSection'
import { db } from '../database/db'
import { subjectName, useTranslation } from '../i18n'
import { useAppStore } from '../store/useAppStore'
import { deleteBookWithUndo } from '../services/bookDeletion'

export function BookReaderPage() {
  const { bookId = '' } = useParams()
  const navigate = useNavigate()
  const [searchParams,setSearchParams] = useSearchParams()
  const { t, language } = useTranslation()
  const userId = useAppStore((state) => state.userId)!
  const data = useLiveQuery(async () => {
    const candidate = await db.books.get(bookId)
    const book = candidate?.userId === userId ? candidate : undefined
    return {
      book,
      file: book?.fileId ? await db.files.get(book.fileId) : undefined,
      subject: book ? await db.subjects.get(book.subjectId) : undefined,
      allSubjects: await db.subjects.toArray(),
      settings: await db.settings.where('userId').equals(userId).first(),
      bookmarks: await db.bookmarks.where('bookId').equals(bookId).toArray(),
      favorite: await db.favorites.where('userId').equals(userId).filter((item) => item.entityType === 'book' && item.entityId === bookId).first(),
      notes: await db.notes.where('userId').equals(userId).filter((item) => item.entityType === 'book' && (item.entityId === bookId || item.entityId.startsWith(`${bookId}:page:`))).toArray(),
    }
  }, [bookId, userId])
  const [editOpen, setEditOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [material, setMaterial] = useState<'book' | 'regular' | 'printed'>('book')
  const [visited, setVisited] = useState({regular:false,printed:false})
  useEffect(() => { setMaterial('book'); setVisited({regular:false,printed:false}) }, [bookId,userId])
  const contentsRequested = searchParams.get('contents') === '1'
  useEffect(() => { if (contentsRequested) setMaterial('book') }, [contentsRequested])
  const [page, setPage] = useState(1)
  const [note, setNote] = useState('')
  const [noteSaveState, setNoteSaveState] = useState<'idle' | 'dirty' | 'saving' | 'saved'>('idle')
  const [blobUrl, setBlobUrl] = useState('')
  const [feedback, setFeedback] = useState('')
  const [bookmarkToast, setBookmarkToast] = useState('')
  const [bookmarkToastType, setBookmarkToastType] = useState<'add' | 'remove'>('add')
  const [bookmarkToastKey, setBookmarkToastKey] = useState(0)
  const [bookmarksCollapsed, setBookmarksCollapsed] = useState(false)
  const requestedPageRef = useRef(Number(searchParams.get('page')))
  const storedFileId = data?.file?.id
  const storedFileRef = useRef(data?.file)
  storedFileRef.current = data?.file

  useEffect(() => {
    if (!data?.book) return
    const requested = requestedPageRef.current
    setPage(Number.isFinite(requested) && requested > 0 ? Math.min(requested, data.book.pageCount || requested) : data.book.currentPage || 1)
    requestedPageRef.current = 0
  }, [data?.book])
  const pageNoteId = `${bookId}:page:${page}`
  const pageNote = data?.notes.find((item) => item.entityId === pageNoteId)
    ?? (page === 1 ? data?.notes.find((item) => item.entityId === bookId) : undefined)
  useEffect(() => {
    setNote(pageNote?.text ?? '')
    setNoteSaveState(pageNote?.text ? 'saved' : 'idle')
  }, [pageNote?.id, pageNote?.text, page])
  useEffect(() => {
    const blob = storedFileRef.current?.data
    if (!blob) { setBlobUrl(''); return }
    // Book progress and notes update the live query too. The Blob returned by
    // IndexedDB may then have a new object identity even though the file did
    // not change. Keying this URL by the stable file id prevents an endless
    // PDF reload loop after every page change.
    const url = URL.createObjectURL(blob)
    setBlobUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [storedFileId])

  const sourceUrl = data?.book?.sourceUrl
  const isPackagedPdf = Boolean(sourceUrl?.includes('/textbooks/'))
  const resolvedSource = useMemo(() => sourceUrl ? resolvePdfUrl(sourceUrl, isPackagedPdf) : '', [isPackagedPdf, sourceUrl])
  const pdfUrl = blobUrl || resolvedSource
  const googlePdfUrl = sourceUrl && /^https?:\/\//i.test(sourceUrl) ? sourceUrl : undefined
  const isPdfBook = Boolean(data?.file?.data || isPackagedPdf || ['local', 'downloaded', 'pdf-url', 'bundled'].includes(data?.book?.sourceType ?? ''))

  if (!data) return <div className="loading-screen">{t('common.loading')}</div>
  if (!data.book) return <EmptyState title={t('notFound.title')} />

  const pageCount = Math.max(1, data.book.pageCount || 1)
  const title = language === 'ru' ? data.book.titleRu : data.book.titleUk
  const updatePage = async (next: number) => {
    const safe = Math.max(1, Math.min(data.book!.pageCount || pageCount, next || 1))
    if (safe === page) return
    setPage(safe)
    await db.books.update(bookId, { currentPage: safe, progress: Math.round((safe / Math.max(1, data.book!.pageCount)) * 100), lastOpenedAt: new Date().toISOString() })
    await db.history.add({ id: crypto.randomUUID(), userId, type: 'page', entityId: bookId, title, detail: `${t('books.page')} ${safe}`, createdAt: new Date().toISOString() })
  }
  const addBookmark = async () => {
    const existing = data.bookmarks.find((item) => item.page === page)
    if (existing) {
      await moveToTrash(userId, 'bookmarks', [existing.id], existing.title, language)
      setBookmarkToastType('remove')
      setBookmarkToast(language === 'ru' ? 'Закладка удалена' : 'Закладку видалено')
    } else {
      await db.bookmarks.add({ id: crypto.randomUUID(), userId, bookId, page, title: `${t('books.page')} ${page}`, createdAt: new Date().toISOString() })
      setBookmarkToastType('add')
      setBookmarkToast(language === 'ru' ? 'Закладка добавлена' : 'Закладку додано')
    }
    setBookmarkToastKey((k) => k + 1)
  }
  const toggleFavorite = async () => {
    const existing = await db.favorites.where('userId').equals(userId).filter((item) => item.entityType === 'book' && item.entityId === bookId).first()
    if (existing) await moveToTrash(userId, 'favorites', [existing.id], existing.title, language)
    else await db.favorites.add({ id: crypto.randomUUID(), userId, entityType: 'book', entityId: bookId, title, subtitle: `${t('books.page')} ${page}`, createdAt: new Date().toISOString() })
    setFeedback(existing ? (language === 'ru' ? 'Удалено из избранного' : 'Видалено з обраного') : (language === 'ru' ? 'Добавлено в избранное' : 'Додано до обраного'))
    window.setTimeout(() => setFeedback(''), 1800)
  }
  const saveNote = async () => {
    setNoteSaveState('saving')
    const now = new Date().toISOString()
    const value = note.trim()
    if (pageNote) {
      if (value) await db.notes.update(pageNote.id, { text: value, entityId: pageNoteId, updatedAt: now })
      else await moveToTrash(userId, 'notes', [pageNote.id], pageNote.text.slice(0, 70), language)
    } else if (value) {
      await db.notes.add({ id: crypto.randomUUID(), userId, entityType: 'book', entityId: pageNoteId, text: value, createdAt: now, updatedAt: now })
    }
    setNoteSaveState(value ? 'saved' : 'idle')
  }

  const isBookmarked = data.bookmarks.some((item) => item.page === page)
  const copy = language === 'ru' ? {
    interactive: 'Интерактивная книга', open: 'Открыть отдельно', noFile: 'У книги нет доступного PDF-файла', noFileHint: 'Переустановите учебник в мастерской или выберите PDF с устройства.',
  } : {
    interactive: 'Інтерактивна книга', open: 'Відкрити окремо', noFile: 'Книга не має доступного PDF-файлу', noFileHint: 'Перевстановіть підручник у майстерні або оберіть PDF із пристрою.',
  }
  const ru = language === 'ru'

  return <div className="reader-page custom-reader-page">
    {feedback && <div className="toast-message favorite-feedback"><Heart size={16} fill="currentColor" />{feedback}</div>}
    <BookmarkToast key={bookmarkToastKey} message={bookmarkToast} visible={bookmarkToast !== ''} type={bookmarkToastType} />
    <header className="reader-header">
      <Link className="icon-button" to="/books" aria-label={t('common.back')}><ArrowLeft size={19} /></Link>
      <div>
        <span>{subjectName(data.subject, language)}{pdfUrl && <i className="online-reader-badge"><Sparkles size={11} />{copy.interactive}</i>}</span>
        <h1>{title}</h1>
      </div>
      <div className="reader-actions">
        <button className="icon-button" onClick={() => setDetailsOpen(true)} aria-label={ru ? 'Карточка учебника' : 'Картка підручника'}><Info size={17}/></button>
        <button className="icon-button" onClick={() => setEditOpen(true)} title={ru ? 'Редактировать' : 'Редагувати'} aria-label={ru ? 'Редактировать' : 'Редагувати'}><Pencil size={17} /></button>
        {pdfUrl && <a className="icon-button" href={pdfUrl} target="_blank" rel="noreferrer" title={copy.open} aria-label={copy.open}><ExternalLink size={18} /></a>}
        <button className={`icon-button bookmark-toggle ${isBookmarked ? 'active' : ''}`} onClick={addBookmark} aria-pressed={isBookmarked} title={t('reader.bookmark')} aria-label={t('reader.bookmark')}><Bookmark size={18} fill={isBookmarked ? 'currentColor' : 'none'} /></button>
        <button className={`icon-button favorite-toggle ${data.favorite ? 'active' : ''}`} onClick={toggleFavorite} aria-pressed={Boolean(data.favorite)} title={data.favorite ? t('favorites.remove') : t('nav.favorites')} aria-label={data.favorite ? t('favorites.remove') : t('nav.favorites')}><Heart size={18} fill={data.favorite ? 'currentColor' : 'none'} /></button>
      </div>
    </header>
    <nav className="reader-material-switch" aria-label={ru ? 'Материалы предмета' : 'Матеріали предмета'}>
      <button aria-pressed={material === 'book'} onClick={() => setMaterial('book')}><BookOpen size={17}/>{ru ? 'Учебник' : 'Підручник'}</button>
      <button aria-pressed={material === 'regular'} onClick={() => { setMaterial('regular'); setVisited(v => ({...v,regular:true})) }}><NotebookPen size={17}/>{ru ? 'Обычная тетрадь' : 'Звичайний зошит'}</button>
      <button aria-pressed={material === 'printed'} onClick={() => { setMaterial('printed'); setVisited(v => ({...v,printed:true})) }}><Printer size={17}/>{ru ? 'Печатная тетрадь' : 'Друкований зошит'}</button>
    </nav>
    <div className="reader-material-panel" hidden={material !== 'regular'}>{visited.regular && <NotebookSection key={userId+data.book.subjectId+'regular'} subjectId={data.book.subjectId} userId={userId} language={language} group="regular" autoOpen/>}</div>
    <div className="reader-material-panel" hidden={material !== 'printed'}>{visited.printed && <NotebookSection key={userId+data.book.subjectId+'printed'} subjectId={data.book.subjectId} userId={userId} language={language} group="printed" autoOpen/>}</div>
    <div className="reader-layout" hidden={material !== 'book'}>
      <section className="pdf-stage custom-pdf-stage">
        {pdfUrl && isPdfBook ? <PdfBookViewer requestContents={searchParams.get('contents')==='1'} onContentsOpened={()=>setSearchParams(previous=>{const next=new URLSearchParams(previous);next.delete('contents');return next},{replace:true})} annotationTarget={{userId,kind:'book',id:bookId,fileId:data.book.fileId,sourceUrl:data.book.sourceUrl}} url={pdfUrl} title={title} initialPage={page} isBookmarked={isBookmarked} pageCountHint={pageCount} language={language} googlePdfUrl={googlePdfUrl} reducedMotion={data.settings?.reducedMotion} onPageChange={updatePage} onDocumentReady={async (pages) => { if (pages !== data.book!.pageCount) await db.books.update(bookId, { pageCount: pages, currentPage: Math.min(page, pages), progress: Math.round((Math.min(page, pages) / pages) * 100) }); await db.books.update(bookId, { lastOpenedAt: new Date().toISOString() }) }} /> : <EmptyState title={copy.noFile} detail={copy.noFileHint} action={<Link className="secondary-button" to="/books"><LibraryBig size={15} />{t('nav.books')}</Link>} />}
      </section>
      <aside className="reader-notes">
        <div className="section-kicker"><FileQuestion size={15} />{t('reader.note')} · {t('books.page')} {page}</div>
        <textarea value={note} onChange={(event) => { setNote(event.target.value); setNoteSaveState('dirty') }} onBlur={saveNote} placeholder={ru ? `Заметка только для страницы ${page}` : `Нотатка лише для сторінки ${page}`} />
        <button className={noteSaveState === 'saved' ? 'primary-button reader-note-save saved' : 'primary-button reader-note-save'} onClick={saveNote} disabled={noteSaveState === 'saving'}>{noteSaveState === 'saved' ? <CheckCircle2 size={16} /> : <Save size={16} />}{noteSaveState === 'saving' ? (ru ? 'Сохранение…' : 'Збереження…') : noteSaveState === 'saved' ? (ru ? 'Сохранено' : 'Збережено') : t('reader.saveNote')}</button>
        <div className={noteSaveState === 'saved' ? 'reader-note-status saved' : 'reader-note-status'}><CheckCircle2 size={14} />{noteSaveState === 'saved' ? (ru ? `Заметка сохранена для страницы ${page}` : `Нотатку збережено для сторінки ${page}`) : noteSaveState === 'dirty' ? (ru ? 'Есть несохранённые изменения' : 'Є незбережені зміни') : (ru ? `Для страницы ${page} заметки пока нет` : `Для сторінки ${page} нотатки поки немає`)}</div>
        <div className={`bookmark-list${bookmarksCollapsed ? ' collapsed' : ''}`}>
          <header><h3>{t('reader.bookmark')} <span>{data.bookmarks.length}</span></h3><div><button className="icon-button" aria-expanded={!bookmarksCollapsed} onClick={() => setBookmarksCollapsed((value) => !value)} title={bookmarksCollapsed ? (language === 'ru' ? 'Развернуть список' : 'Розгорнути список') : (language === 'ru' ? 'Свернуть список' : 'Згорнути список')}><ChevronDown size={15} /></button></div></header>
          {!bookmarksCollapsed && <div className="bookmark-list-items">{[...data.bookmarks].sort((a, b) => a.page - b.page).map((item) => <button key={item.id} onClick={() => updatePage(item.page)}><Bookmark size={14} />{item.title}</button>)}</div>}
        </div>
      </aside>
    </div>
    {detailsOpen && <BookDetailsDialog book={data.book} subject={subjectName(data.subject,language)} language={language} onClose={() => setDetailsOpen(false)} onRead={() => {setDetailsOpen(false);setMaterial('book')}} onEdit={() => {setDetailsOpen(false);setEditOpen(true)}}/>}
    <BookEditorModal
      book={editOpen ? data.book : null}
      subjects={data.allSubjects ?? []}
      language={language}
      onClose={() => setEditOpen(false)}
      onDelete={async (book) => {
        if (await deleteBookWithUndo(book, userId, language)) navigate('/books')
      }}
    />
  </div>
}

function resolvePdfUrl(url: string, packaged: boolean) {
  const resolved = /^https?:\/\//i.test(url) ? new URL(url) : new URL(url.replace(/^\.?\//, ''), document.baseURI)
  if (packaged) resolved.searchParams.set('study8-asset', '4')
  return resolved.href
}
