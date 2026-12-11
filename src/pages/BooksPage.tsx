import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDownAZ, GripVertical, BookOpen, FilePlus2, Filter, Globe2, Grid2X2, List, Plus, Search, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ScrollCatalog } from '../components/ScrollCatalog'
import { BookWorkshop } from '../components/BookWorkshop'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { BookEditorModal } from '../components/BookEditorModal'
import { NotebookSection } from '../components/NotebookSection'
import { BookDetailsDialog } from '../components/BookDetailsDialog'
import { db } from '../database/db'
import { subjectName, useTranslation } from '../i18n'
import { bookCoverSource, createPdfCoverImage } from '../services/bookCovers'
import { BookCover } from '../components/BookCover'
import { normalizeCardAppearance } from '../services/dashboardCardAppearance'
import { deleteBookWithUndo } from '../services/bookDeletion'
import { useAppStore } from '../store/useAppStore'
import { subjectAvailableForGrade } from '../data/seed'
import type { Book } from '../types'
import './BooksFilters.css'
import { moveBook } from '../services/libraryOrganization'
import { useBookReorder } from '../components/useBookReorder'
import '../components/BookReorder.css'

type BookSort = 'manual' | 'recent' | 'added' | 'title' | 'progress' | 'pages-desc' | 'pages-asc' | 'year-desc' | 'year-asc'

export function BooksPage() {
  const { t, language } = useTranslation()
  const userId = useAppStore((state) => state.userId)!
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const archiveRequested = params.get('workshop') === 'archive'
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [sortOverride, setSortOverride] = useState<BookSort>()
  const [orderError, setOrderError] = useState('')
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [editBook, setEditBook] = useState<Book | null>(null)
  const [detailsId, setDetailsId] = useState<string>()
  const [libraryMode, setLibraryMode] = useState<'books' | 'regular' | 'printed'>('books')
  const deleteBook = async (book: Book) => {
    if (await deleteBookWithUndo(book, userId, language)) setEditBook(null)
  }
  const data = useLiveQuery(async () => ({ books: await db.books.where('userId').equals(userId).toArray(), notebooks: await db.notebooks.where('userId').equals(userId).toArray(), subjects: await db.subjects.toArray(), user: await db.users.get(userId), settings: await db.settings.where('userId').equals(userId).first() }), [userId])
  const sort = sortOverride ?? data?.settings?.librarySort ?? 'recent'
  const setSort = (value: BookSort) => { setSortOverride(value); if (data?.settings) void db.settings.update(data.settings.id, { librarySort: value }).catch(e => setOrderError(String(e))) }
  const reorder = (from: string, to: string) => { void moveBook(userId, visible.map(b => b.id), from, to).then(() => { setSortOverride('manual'); setOrderError('') }).catch(e => setOrderError(String(e))) }
  const drag = useBookReorder(reorder, userId)
  useEffect(() => { setSortOverride(undefined); setOrderError('') }, [userId])
  const coverStyle=normalizeCardAppearance(data?.settings?.dashboardCanvas?.cards).books
  const availableSubjects = useMemo(() => {
    const hidden = new Set(data?.settings?.hiddenSubjectIds ?? [])
    const grade = data?.user?.grade ?? 8
    return data?.subjects.filter((subject) => (!subject.userId || subject.userId === userId) && ((subjectAvailableForGrade(subject, grade) && !hidden.has(subject.id)) || data.books.some(book => book.subjectId === subject.id) || data.notebooks.some(notebook => notebook.subjectId === subject.id))) ?? []
  }, [data?.settings?.hiddenSubjectIds, data?.subjects, data?.user?.grade, data?.books, data?.notebooks, userId])
  useEffect(() => {
    const book = data?.books.find((item) => item.fileId && (!item.coverImage || (item.coverCropVersion ?? 0) < 2))
    if (!book?.fileId) return
    let cancelled = false
    db.files.get(book.fileId).then(async (file) => {
      if (!file || cancelled) return
      const coverImage = await createPdfCoverImage(file.data)
      if (coverImage && !cancelled) await db.books.update(book.id, { coverImage, coverCropVersion: 2 })
    }).catch(() => undefined)
    return () => { cancelled = true }
  }, [data?.books])
  const selectedSubject = params.get('subject') ?? 'all'
  const selectedCategory = params.get('category') ?? 'all'
  const categories = useMemo(() => [...new Set((data?.books ?? [])
    .filter((book) => selectedSubject !== 'all' && book.subjectId === selectedSubject && book.category?.trim())
    .map((book) => book.category!.trim()))].sort((a, b) => a.localeCompare(b)), [data?.books, selectedSubject])
  const visible = useMemo(() => [...(data?.books ?? [])].filter((book) => {
    const title = language === 'ru' ? book.titleRu : book.titleUk
    const categoryMatches = selectedCategory === 'all'
      || (selectedCategory === 'uncategorized' ? !book.category?.trim() : book.category?.trim() === selectedCategory)
    return (selectedSubject === 'all' || book.subjectId === selectedSubject)
      && categoryMatches
      && `${title} ${book.author} ${book.category ?? ''}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  }).sort((a, b) => {
    if (sort === 'manual') { const ids = [...new Set([...(data?.settings?.bookOrder ?? []), ...(data?.books ?? []).map(b => b.id)])]; return ids.indexOf(a.id) - ids.indexOf(b.id) }
    if (sort === 'title') return (language === 'ru' ? a.titleRu : a.titleUk).localeCompare(language === 'ru' ? b.titleRu : b.titleUk)
    if (sort === 'progress') return b.progress - a.progress
    if (sort === 'pages-desc') return b.pageCount - a.pageCount
    if (sort === 'pages-asc') return a.pageCount - b.pageCount
    if (sort === 'year-desc') return b.year - a.year
    if (sort === 'year-asc') return a.year - b.year
    if (sort === 'added') return (b.createdAt ?? b.lastOpenedAt ?? '').localeCompare(a.createdAt ?? a.lastOpenedAt ?? '')
    return (b.lastOpenedAt ?? '').localeCompare(a.lastOpenedAt ?? '')
  }), [data?.books, data?.settings?.bookOrder, language, query, selectedCategory, selectedSubject, sort])
  return <div className="books-page"><PageHeader title={t('books.title')} subtitle={t('books.subtitle')} actions={<button className="primary-button workshop-open-button" onClick={() => setOpen(true)}><Plus size={17} />{language === 'ru' ? 'Мастерская' : 'Майстерня'}</button>} />
    <div className="library-toolbar card" style={selectedSubject !== 'all' && libraryMode !== 'books' ? {display:'none'} : undefined}>
      <label className="library-search"><Search size={17} /><span className="sr-only">{t('common.search')}</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={language === 'ru' ? 'Название или автор' : 'Назва або автор'} /></label>
      <div className="library-controls"><label className="sort-control"><ArrowDownAZ size={16} /><span className="sr-only">{language === 'ru' ? 'Сортировка' : 'Сортування'}</span><select value={sort} onChange={(event) => setSort(event.target.value as BookSort)}><option value="manual">{language === 'ru' ? 'Мой порядок' : 'Мій порядок'}</option><option value="recent">{language === 'ru' ? 'Недавно открытые' : 'Нещодавно відкриті'}</option><option value="added">{language === 'ru' ? 'Недавно добавленные' : 'Нещодавно додані'}</option><option value="title">{language === 'ru' ? 'Название: А–Я' : 'Назва: А–Я'}</option><option value="progress">{language === 'ru' ? 'Больше прогресса' : 'Більший прогрес'}</option><option value="pages-desc">{language === 'ru' ? 'Больше страниц' : 'Більше сторінок'}</option><option value="pages-asc">{language === 'ru' ? 'Меньше страниц' : 'Менше сторінок'}</option><option value="year-desc">{language === 'ru' ? 'Сначала новые издания' : 'Спочатку нові видання'}</option><option value="year-asc">{language === 'ru' ? 'Сначала старые издания' : 'Спочатку старі видання'}</option></select></label><div className="view-toggle" aria-label={language === 'ru' ? 'Вид библиотеки' : 'Вигляд бібліотеки'}><button className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')} aria-label={language === 'ru' ? 'Сетка' : 'Сітка'}><Grid2X2 size={17} /></button><button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} aria-label={language === 'ru' ? 'Список' : 'Список'}><List size={18} /></button></div></div>
    </div>
    <p className="book-reorder-hint" role="status">{orderError || (drag.dragging ? (language === 'ru' ? 'Перенеси на другую книгу. Esc — отмена.' : 'Перенеси на іншу книжку. Esc — скасування.') : (language === 'ru' ? 'Зажми карточку или ручку ⋮⋮, чтобы переместить. На ручке также работают стрелки ← →.' : 'Затисни картку або ручку ⋮⋮, щоб перемістити. На ручці також працюють стрілки ← →.'))}</p>
    <div className="library-subject-filter"><label><span><Filter size={16}/>Предмет</span><select value={selectedSubject} onChange={event=>setParams(event.target.value==='all'?{}:{subject:event.target.value})}><option value="all">{t('common.all')} · {data?.books.length??0}</option>{availableSubjects.map(subject=><option key={subject.id} value={subject.id}>{subjectName(subject,language)}</option>)}</select></label>{(selectedSubject === 'all' || libraryMode === 'books') && <span>{language==='ru'?'Найдено учебников':'Знайдено підручників'}: {visible.length}</span>}</div>
    {selectedSubject !== 'all' && libraryMode === 'books' && <div className="book-category-bar"><strong>{language === 'ru' ? 'Категории' : 'Категорії'}</strong><button className={selectedCategory === 'all' ? 'active' : ''} onClick={() => setParams({ subject: selectedSubject })}>{language === 'ru' ? 'Все книги' : 'Усі книжки'}</button><button className={selectedCategory === 'uncategorized' ? 'active' : ''} onClick={() => setParams({ subject: selectedSubject, category: 'uncategorized' })}>{language === 'ru' ? 'Без категории' : 'Без категорії'}</button>{categories.map((category) => <button className={selectedCategory === category ? 'active' : ''} key={category} onClick={() => setParams({ subject: selectedSubject, category })}>{category}</button>)}</div>}
    {selectedSubject !== 'all' && <nav className="reader-material-switch" aria-label={language === 'ru' ? 'Материалы предмета' : 'Матеріали предмета'}>{(['books','regular','printed'] as const).map(mode => <button key={mode} aria-pressed={libraryMode === mode} onClick={() => setLibraryMode(mode)}>{mode === 'books' ? (language === 'ru' ? 'Учебники' : 'Підручники') : mode === 'regular' ? (language === 'ru' ? 'Обычные тетради' : 'Звичайні зошити') : (language === 'ru' ? 'Печатные тетради' : 'Друковані зошити')}</button>)}</nav>}
    {selectedSubject !== 'all' && libraryMode !== 'books' ? <NotebookSection key={userId+selectedSubject+libraryMode} subjectId={selectedSubject} userId={userId} language={language} group={libraryMode} autoOpen/> : visible.length ? <ScrollCatalog className={`books-grid view-${view}`} effect={data?.settings?.reducedMotion ? undefined : data?.settings?.dashboardCanvas?.cards?.scrollEffect} label={t('books.title')}>{visible.map((book) => { const subject = data?.subjects.find((item) => item.id === book.subjectId); const cover = bookCoverSource(book); return <div className={'book-card-wrapper'+(drag.dragging===book.id?' is-reordering':'')+(drag.over===book.id?' is-drop-target':'')} data-book-id={book.id} onPointerDown={e=>drag.start(book.id,e)} onClickCapture={e=>{if(drag.blockClick()){e.preventDefault();e.stopPropagation()}}} onContextMenu={e=>{if(drag.dragging)e.preventDefault()}} style={{ position: 'relative' }} key={book.id}><button type="button" className="book-reorder-handle icon-button" aria-label={(language==='ru'?'Переместить: ':'Перемістити: ')+(language==='ru'?book.titleRu:book.titleUk)} title={language==='ru'?'Зажми и перетащи · ← →':'Затисни й перетягни · ← →'} onKeyDown={e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const index=visible.indexOf(book),next=visible[index+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)];if(next)reorder(book.id,next.id)}}><GripVertical size={16}/></button><button className="book-card" onClick={() => setDetailsId(book.id)}>
      <BookCover style={coverStyle} src={cover} color={book.color} grade={book.grade} subject={subjectName(subject,language)} title={language==='ru'?book.titleRu:book.titleUk} author={book.author} pageCount={book.pageCount} language={language}/>
      <div className="book-info"><span>{subjectName(subject, language)}{book.category && <em>{book.category}</em>}</span><h2>{language === 'ru' ? book.titleRu : book.titleUk}</h2><p>{book.author}{book.year ? ' · ' + book.year : ''} · {book.pageCount} {language === 'ru' ? 'стр.' : 'стор.'}</p><div className="progress-track"><span style={{ width: `${book.progress}%` }} /></div><small>{book.fileId ? <><BookOpen size={12} />{book.sourceType === 'downloaded' ? (language === 'ru' ? 'Скачано офлайн' : 'Завантажено офлайн') : `${t('books.page')} ${book.currentPage} · ${book.progress}%`}</> : book.sourceType === 'bundled' ? <><BookOpen size={12} />{language === 'ru' ? 'Встроенный PDF' : 'Вбудований PDF'}</> : book.sourceUrl ? <><Globe2 size={12} />{language === 'ru' ? 'Источник из интернета' : 'Джерело з інтернету'}</> : t('books.noFile')}</small></div>
    </button><div className="book-card-actions"><button type="button" className="icon-button book-card-edit" onClick={() => setEditBook(book)} aria-label={language === 'ru' ? 'Редактировать учебник' : 'Редагувати підручник'} title={language === 'ru' ? 'Редактировать учебник' : 'Редагувати підручник'}><Pencil size={15} /></button><button type="button" className="icon-button book-card-delete" onClick={() => void deleteBook(book)} aria-label={language === 'ru' ? 'Удалить учебник' : 'Видалити підручник'} title={language === 'ru' ? 'Удалить учебник' : 'Видалити підручник'}><Trash2 size={15} /></button></div></div>})}</ScrollCatalog> : <EmptyState title={t('common.noData')} detail={language === 'ru' ? 'Откройте мастерскую и добавьте только нужные учебники.' : 'Відкрийте майстерню й додайте лише потрібні підручники.'} action={<button className="primary-button" onClick={() => setOpen(true)}><FilePlus2 size={17} />{language === 'ru' ? 'Открыть мастерскую' : 'Відкрити майстерню'}</button>} />}
    <BookWorkshop open={open || archiveRequested} initialMode={archiveRequested ? 'archive' : undefined} onClose={() => {setOpen(false); if (archiveRequested) setParams(previous => {const next = new URLSearchParams(previous); next.delete('workshop'); return next}, {replace:true})}} userId={userId} grade={data?.user?.grade ?? 8} language={language} subjects={availableSubjects} books={data?.books ?? []} />
    {detailsId && data?.books.filter(book=>book.id===detailsId).map(book=><BookDetailsDialog key={book.id} book={book} coverStyle={coverStyle} subject={subjectName(data.subjects.find(subject=>subject.id===book.subjectId),language)} language={language} onClose={()=>setDetailsId(undefined)} onRead={()=>navigate(`/books/${book.id}`)} onEdit={()=>{setDetailsId(undefined);setEditBook(book)}}/>)}
    <BookEditorModal book={editBook} subjects={availableSubjects} language={language} onClose={() => setEditBook(null)} onDelete={deleteBook} />
  </div>
}
