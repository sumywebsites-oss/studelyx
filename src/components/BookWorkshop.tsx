import { BookOpen, Check, ExternalLink, FileArchive, FilePlus2, Globe2, LibraryBig, Link2, LoaderCircle, Plus, Search, Upload } from 'lucide-react'
import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { BUNDLED_BOOKS_AVAILABLE, bundledBooksForUser } from '../data/bundledBooks'
import { BOOK_CATALOG_SOURCES, catalogSourceForUrl, type BookCatalogSource } from '../data/bookCatalogSources'
import { db } from '../database/db'
import { subjectName } from '../i18n'
import { bookCoverSource, createPdfCoverImage } from '../services/bookCovers'
import { importCatalogPdf } from '../services/catalogPdfImport'
import { ArchiveImportError, extractPdfsFromArchive } from '../services/archiveImport'
import { connectGdzBook, normalizeHttpUrl, syncDefaultGdzBooksForUser } from '../services/externalSources'
import type { Book, FileRecord, Language, Subject } from '../types'
import { CatalogBrowser } from './CatalogBrowser'
import { apiUrl } from '../services/api'
import { HOSTED_WEB } from '../services/hostedWeb'
import { Modal } from './Modal'

type WorkshopMode = 'catalog' | 'sources' | 'url' | 'file' | 'archive'

export function BookWorkshop({ open, initialMode, onClose, userId, grade, language, subjects, books }: { open: boolean; initialMode?: WorkshopMode; onClose: () => void; userId: string; grade: number; language: Language; subjects: Subject[]; books: Book[] }) {
  const navigate = useNavigate()
  const [mode, setModeState] = useState<WorkshopMode>(() => (localStorage.getItem('studyflow-workshop-mode') as WorkshopMode) || (BUNDLED_BOOKS_AVAILABLE ? 'catalog' : 'sources'))
  useEffect(() => { if (open && initialMode) setModeState(initialMode) }, [open, initialMode])
  const setMode = (next: WorkshopMode) => { setModeState(next); localStorage.setItem('studyflow-workshop-mode', next) }
  const [query, setQuery] = useState('')
  const [sourceQuery, setSourceQuery] = useState('')
  const [error, setError] = useState('')
  const [downloading, setDownloading] = useState<{ id: string; progress: number | null } | null>(null)
  const [archiveProgress, setArchiveProgress] = useState<{ done: number; total: number; current: string } | null>(null)
  const [archiveResult, setArchiveResult] = useState('')
  const [browserSource, setBrowserSource] = useState<BookCatalogSource>()
  const [prefillUrl, setPrefillUrl] = useState('')
  const [downloadPolicy, setDownloadPolicy] = useState({ allowed: true, checked: true })
  const [developmentNotice, setDevelopmentNotice] = useState(false)
  const catalog = useMemo(() => bundledBooksForUser(userId).filter((book) => book.grade === grade && `${book.titleUk} ${book.titleRu} ${book.author}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())), [grade, query, userId])
  const sourceCatalog = useMemo(() => BOOK_CATALOG_SOURCES.filter((source) => `${source.name} ${source.focusRu} ${source.focusUk} ${source.descriptionRu} ${source.descriptionUk}`.toLocaleLowerCase().includes(sourceQuery.trim().toLocaleLowerCase())), [sourceQuery])
  useEffect(() => { if (open) setError('') }, [open])
  const ru = language === 'ru'
  const copy = ru ? {
    title: 'Мастерская учебников', catalog: 'Каталог', sources: 'Каталоги в интернете', import: 'Добавить книгу', link: 'По ссылке', device: 'PDF с устройства', archive: 'Архив PDF', search: 'Найти учебник или автора', collection: 'Коллекция Studelyx', collectionHint: 'Нажмите + — PDF скачается и появится в вашей библиотеке.', sourceTitle: 'Проверенные каталоги учебников', sourceHint: 'Открываются внутри Studelyx в защищённом reader-mode без всплывающих окон и сторонних скриптов.', sourceOpen: 'Открыть внутри', licenseOnly: 'Только просмотр по лицензии источника', installed: 'Открыть', install: 'Скачать', downloading: 'Скачивание', titleField: 'Название учебника', author: 'Автор', subject: 'Предмет', pdfLink: 'Прямая PDF-ссылка или страница книги', offline: 'Скачать PDF на устройство', offlineHint: 'Работает с прямыми PDF-ссылками, если сайт разрешает загрузку. Для обычной страницы отключите эту галочку.', licenseHint: 'Этот издатель разрешает просмотр, но возможность скачивания определяется его лицензией.', gdz: 'Ссылка на ГДЗ (необязательно)', file: 'Выберите PDF с устройства', cancel: 'Отменить', save: 'Добавить книгу', invalid: 'Проверьте ссылку и обязательные поля.', cors: 'Не получилось скачать PDF. Возможно, сайт запрещает загрузку из других приложений. Отключите офлайн-загрузку, чтобы сохранить обычную ссылку.', notPdf: 'По ссылке получен не PDF-файл. Отключите офлайн-загрузку или используйте прямую ссылку на PDF.', archiveTitle: 'Импортировать ZIP или RAR', archiveLead: 'Studelyx сначала определит предмет каждой книги по папке и названию файла. Выбранный ниже предмет применяется только к PDF, которые распознать не удалось.', archiveFile: 'Выберите архив ZIP или RAR (до 650 МБ)', archiveFallback: 'Запасной предмет для нераспознанных PDF', archiveButton: 'Импортировать все PDF', archiveSuccess: 'Готово: добавлено книг — {count}.', archiveEmpty: 'В архиве не найдено PDF-файлов.', archiveLarge: 'Архив слишком большой или содержит больше 250 PDF.', archiveEncrypted: 'Архив защищён паролем. Сначала распакуйте его или снимите пароль.', archiveMultivolume: 'Многотомные RAR-архивы пока не поддерживаются.', archiveDamaged: 'Не удалось прочитать архив. Проверьте файл и попробуйте снова.',
  } : {
    title: 'Майстерня підручників', catalog: 'Каталог', sources: 'Каталоги в інтернеті', import: 'Додати книжку', link: 'За посиланням', device: 'PDF із пристрою', archive: 'Архів PDF', search: 'Знайти підручник або автора', collection: 'Колекція Studelyx', collectionHint: 'Натисніть + — PDF завантажиться й з’явиться у вашій бібліотеці.', sourceTitle: 'Перевірені каталоги підручників', sourceHint: 'Відкриваються всередині Studelyx у захищеному reader-mode без спливних вікон і сторонніх скриптів.', sourceOpen: 'Відкрити всередині', licenseOnly: 'Лише перегляд за ліцензією джерела', installed: 'Відкрити', install: 'Завантажити', downloading: 'Завантаження', titleField: 'Назва підручника', author: 'Автор', subject: 'Предмет', pdfLink: 'Пряме PDF-посилання або сторінка книги', offline: 'Завантажити PDF на пристрій', offlineHint: 'Працює з прямими PDF-посиланнями, якщо сайт дозволяє завантаження. Для звичайної сторінки вимкніть цю опцію.', licenseHint: 'Цей видавець дозволяє перегляд, але можливість завантаження визначається його ліцензією.', gdz: 'Посилання на ГДЗ (необов’язково)', file: 'Оберіть PDF із пристрою', cancel: 'Скасувати', save: 'Додати книжку', invalid: 'Перевірте посилання та обов’язкові поля.', cors: 'Не вдалося завантажити PDF. Можливо, сайт забороняє завантаження з інших застосунків. Вимкніть офлайн-завантаження, щоб зберегти звичайне посилання.', notPdf: 'За посиланням отримано не PDF-файл. Вимкніть офлайн-завантаження або використайте пряме посилання на PDF.', archiveTitle: 'Імпортувати ZIP або RAR', archiveLead: 'Studelyx спочатку визначить предмет кожної книжки за папкою та назвою файла. Обраний нижче предмет застосовується лише до PDF, які не вдалося розпізнати.', archiveFile: 'Оберіть архів ZIP або RAR (до 650 МБ)', archiveFallback: 'Запасний предмет для нерозпізнаних PDF', archiveButton: 'Імпортувати всі PDF', archiveSuccess: 'Готово: додано книжок — {count}.', archiveEmpty: 'В архіві не знайдено PDF-файлів.', archiveLarge: 'Архів завеликий або містить більше 250 PDF.', archiveEncrypted: 'Архів захищений паролем. Спочатку розпакуйте його або приберіть пароль.', archiveMultivolume: 'Багатотомні RAR-архіви поки не підтримуються.', archiveDamaged: 'Не вдалося прочитати архів. Перевірте файл і спробуйте ще раз.',
  }
  const close = () => { if (!downloading && !archiveProgress) { setError(''); setArchiveResult(''); setBrowserSource(undefined); onClose() } }
  const installCatalogBook = async (book: Book) => {
    if (!book.sourceUrl || downloading) return
    setError(''); setDownloading({ id: book.id, progress: 0 })
    try {
      const blob = await downloadPdf(resolveDownloadUrl(book.sourceUrl), (progress) => setDownloading({ id: book.id, progress }))
      const fileId = crypto.randomUUID()
      await db.transaction('rw', [db.files, db.books], async () => {
        await db.files.add({ id: fileId, userId, name: book.sourceUrl!.split('/').pop() ?? `${book.id}.pdf`, type: 'application/pdf', size: blob.size, data: blob, createdAt: new Date().toISOString() })
        await db.books.put({ ...book, fileId, sourceType: 'downloaded', createdAt: book.createdAt ?? new Date().toISOString() })
      })
      await syncDefaultGdzBooksForUser(userId, { books: [book] })
    } catch { setError(copy.cors) }
    finally { setDownloading(null) }
  }
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (downloading) return
    const form = new FormData(event.currentTarget)
    const file = form.get('file') as File
    const title = String(form.get('title')).trim()
    const author = String(form.get('author')).trim()
    const subjectId = String(form.get('subjectId'))
    const category = String(form.get('category') ?? '').trim() || undefined
    const id = crypto.randomUUID()
    let sourceUrl: string | undefined
    let fileId: string | undefined
    let coverImage: string | undefined
    let sourceType: Book['sourceType']
    setError('')
    try {
      if (mode === 'file') {
        if (!file?.size) throw new Error('invalid')
        fileId = crypto.randomUUID()
        coverImage = await createPdfCoverImage(file)
        const record: FileRecord = { id: fileId, userId, name: file.name, type: file.type || 'application/pdf', size: file.size, data: file, createdAt: new Date().toISOString() }
        await db.files.add(record)
        sourceType = 'local'
      } else {
        sourceUrl = normalizeHttpUrl(String(form.get('sourceUrl')))
        const saveOffline = form.get('downloadOffline') === 'on'
        if (saveOffline) {
          setDownloading({ id, progress: 0 })
          let blob: Blob
          try { blob = await downloadPdf(sourceUrl, (progress) => setDownloading({ id, progress })) }
          catch (reason) { if (reason instanceof Error && reason.message === 'not-pdf') setError(copy.notPdf); else setError(copy.cors); setDownloading(null); return }
          fileId = crypto.randomUUID()
          coverImage = await createPdfCoverImage(blob)
          await db.files.add({ id: fileId, userId, name: new URL(sourceUrl).pathname.split('/').pop() || `${id}.pdf`, type: 'application/pdf', size: blob.size, data: blob, createdAt: new Date().toISOString() })
          sourceType = 'downloaded'
        } else sourceType = sourceUrl.toLowerCase().includes('.pdf') ? 'pdf-url' : 'web'
      }
      const createdAt = new Date().toISOString()
      const book: Book = { id, userId, subjectId, category, titleUk: title, titleRu: title, author, year: 0, grade, color: subjects.find((item) => item.id === subjectId)?.color ?? '#7669f3', descriptionUk: '', descriptionRu: '', coverImage, coverCropVersion: coverImage ? 2 : undefined, fileId, sourceUrl, sourceType, pageCount: 1, currentPage: 1, progress: 0, lastOpenedAt: createdAt, createdAt }
      await db.books.add(book)
      await syncDefaultGdzBooksForUser(userId, { books: [book] })
      const gdzUrl = String(form.get('gdzUrl') ?? '').trim()
      if (gdzUrl) { try { await connectGdzBook({ userId, sourceUrl: gdzUrl, subjectId, bookId: id, title, author }) } catch { /* The book remains available if a GDZ link is invalid. */ } }
      setDownloading(null); close(); navigate(`/books/${id}`)
    } catch { setDownloading(null); setError(copy.invalid) }
  }
  const submitArchive = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (archiveProgress || downloading) return
    const form = new FormData(event.currentTarget)
    const archive = form.get('archive') as File
    const fallbackSubjectId = String(form.get('subjectId'))
    const fallbackCategory = String(form.get('category') ?? '').trim() || undefined
    if (!archive?.size || !fallbackSubjectId) { setError(copy.invalid); return }
    const imported: Book[] = []
    setError(''); setArchiveResult(''); setArchiveProgress({ done: 0, total: 0, current: archive.name })
    try {
      await extractPdfsFromArchive(archive, (total) => setArchiveProgress({ done: 0, total, current: archive.name }), async (pdf, index, total) => {
        const bytes = new Uint8Array(pdf.data.byteLength)
        bytes.set(pdf.data)
        const blob = new Blob([bytes.buffer], { type: 'application/pdf' })
        const edition = await importCatalogPdf(userId, pdf.name, blob, fallbackCategory)
        if (edition) {
          imported.push(edition)
          setArchiveProgress({ done: index + 1, total, current: pdf.name })
          return
        }
        const id = crypto.randomUUID()
        const fileId = crypto.randomUUID()
        const subjectId = inferSubjectId(pdf.name, subjects, fallbackSubjectId)
        const subject = subjects.find((item) => item.id === subjectId)
        const title = archiveBookTitle(pdf.name)
        const createdAt = new Date().toISOString()
        setArchiveProgress({ done: index, total, current: pdf.name })
        const coverImage = await createPdfCoverImage(blob)
        const baseName = pdf.name.split('/').pop() || pdf.name
        const record: FileRecord = { id: fileId, userId, name: baseName, type: 'application/pdf', size: blob.size, data: blob, createdAt }
        const book: Book = { id, userId, subjectId, category: fallbackCategory, titleUk: title, titleRu: title, author: ru ? 'Импорт из архива' : 'Імпорт з архіву', year: 0, grade, color: subject?.color ?? '#7669f3', descriptionUk: '', descriptionRu: '', coverImage, coverCropVersion: coverImage ? 2 : undefined, fileId, sourceType: 'local', pageCount: 1, currentPage: 1, progress: 0, lastOpenedAt: createdAt, createdAt }
        await db.transaction('rw', [db.files, db.books], async () => { await db.files.add(record); await db.books.add(book) })
        imported.push(book)
        setArchiveProgress({ done: index + 1, total, current: pdf.name })
      })
      if (!imported.length) throw new ArchiveImportError('empty')
      await syncDefaultGdzBooksForUser(userId, { books: imported })
      setArchiveProgress(null)
      setArchiveResult(copy.archiveSuccess.replace('{count}', String(imported.length)))
    } catch (reason) {
      setArchiveProgress(null)
      setError(archiveErrorMessage(reason, copy))
    }
  }
  const openManualUrl = () => { setPrefillUrl(''); setDownloadPolicy({ allowed: true, checked: true }); setMode('url') }
  const useCatalogLink = (url: string, allowOffline: boolean) => {
    setPrefillUrl(url)
    setDownloadPolicy({ allowed: allowOffline, checked: allowOffline && /\.pdf(?:$|[?#])/i.test(url) })
    setBrowserSource(undefined)
    setMode('url')
  }

  useEffect(() => { if (open) setDevelopmentNotice(true) }, [open])

  return <Modal open={open} onClose={close} title={copy.title} wide className="workshop-modal">
    {browserSource ? <CatalogBrowser source={browserSource} language={language} onClose={() => setBrowserSource(undefined)} onUseLink={useCatalogLink} /> : <div className="book-workshop">
      {developmentNotice && <div className="feature-development-banner"><Globe2 size={20} /><div><strong>{ru ? 'Мастерская ещё развивается' : 'Майстерня ще розвивається'}</strong><p>{ru ? 'Загрузка зависит от сайтов-источников, поэтому отдельные каталоги или ссылки пока могут не работать.' : 'Завантаження залежить від сайтів-джерел, тому окремі каталоги або посилання поки можуть не працювати.'}</p></div><button type="button" className="secondary-button" onClick={() => setDevelopmentNotice(false)}>OK</button></div>}
      <div className="workshop-tabs">
        {BUNDLED_BOOKS_AVAILABLE && <button className={mode === 'catalog' ? 'active' : ''} onClick={() => setMode('catalog')}><LibraryBig size={16} />{copy.catalog}</button>}
        <button className={mode === 'sources' ? 'active' : ''} onClick={() => setMode('sources')}><Globe2 size={16} />{copy.sources}</button>
        <button className={['url', 'file', 'archive'].includes(mode) ? 'active' : ''} onClick={() => setMode('url')}><FilePlus2 size={16} />{copy.import}</button>
      </div>
      {['url', 'file', 'archive'].includes(mode) && <div className="workshop-import-methods" role="tablist" aria-label={copy.import}>
        <button className={mode === 'url' ? 'active' : ''} onClick={openManualUrl}><Link2 size={15} />{copy.link}</button>
        <button className={mode === 'file' ? 'active' : ''} onClick={() => setMode('file')}><Upload size={15} />{copy.device}</button>
        <button className={mode === 'archive' ? 'active' : ''} onClick={() => { setError(''); setArchiveResult(''); setMode('archive') }}><FileArchive size={15} />{copy.archive}</button>
      </div>}
      {mode === 'catalog' ? <section className="workshop-catalog"><header><div><span className="eyebrow">{copy.collection}</span><p>{copy.collectionHint}</p></div><label><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={copy.search} /></label></header><div className="workshop-grid">{catalog.map((book) => { const installed = books.find((item) => item.id === book.id); const progress = downloading?.id === book.id ? downloading.progress : null; const cover = bookCoverSource(book); return <article key={book.id}><div className={`workshop-cover ${cover ? 'has-image' : ''}`} style={cover ? undefined : { background: `linear-gradient(155deg, ${book.color}, color-mix(in srgb, ${book.color} 28%, #12101d))` }}>{cover ? <img className="book-cover-image" src={cover} alt="" loading="lazy" /> : <><span>{book.grade}</span><BookOpen /></>}</div><div><span>{subjectName(subjects.find((item) => item.id === book.subjectId), language)}</span><h3>{language === 'ru' ? book.titleRu : book.titleUk}</h3><p>{book.author} · {book.pageCount} {language === 'ru' ? 'стр.' : 'стор.'}</p></div>{installed ? <button className="workshop-installed" onClick={() => { close(); navigate(`/books/${installed.id}`) }}><Check size={15} />{copy.installed}</button> : <button className="workshop-install" disabled={Boolean(downloading)} onClick={() => installCatalogBook(book)}>{downloading?.id === book.id ? <><LoaderCircle className="spin" size={15} />{progress === null ? copy.downloading : `${progress}%`}</> : <><Plus size={16} />{copy.install}</>}</button>}{downloading?.id === book.id && <i className="workshop-progress"><span style={{ width: `${progress ?? 8}%` }} /></i>}</article> })}</div></section>
        : mode === 'sources' ? <section className="catalog-sources"><header><div><span className="eyebrow">{copy.sourceTitle}</span><p>{copy.sourceHint}</p></div><label className="inline-search"><Search size={16} /><input value={sourceQuery} onChange={(event) => setSourceQuery(event.target.value)} placeholder={ru ? 'Найти каталог или издательство' : 'Знайти каталог або видавництво'} /></label></header><div className="catalog-source-grid">{sourceCatalog.map((source) => <article key={source.id} style={{ '--catalog-accent': source.accent } as CSSProperties}><span className="catalog-source-icon"><Globe2 size={21} /></span><div><small>{language === 'ru' ? source.focusRu : source.focusUk}</small><h3>{source.name}</h3><p>{language === 'ru' ? source.descriptionRu : source.descriptionUk}</p>{!source.allowOffline && <em>{copy.licenseOnly}</em>}</div><button className="secondary-button" onClick={() => setBrowserSource(catalogSourceForGrade(source, grade))}>{copy.sourceOpen}<ExternalLink size={14} /></button></article>)}</div></section>
          : mode === 'archive' ? <form className="form-grid workshop-form archive-import-form" onSubmit={submitArchive}><div className="archive-import-intro span-2"><span><FileArchive size={22} /></span><div><h3>{copy.archiveTitle}</h3><p>{copy.archiveLead}</p></div></div><label className="file-drop span-2"><FileArchive size={22} /><span>{copy.archiveFile}</span><input name="archive" type="file" accept=".zip,.rar,application/zip,application/x-rar-compressed,application/vnd.rar" required /></label><label><span>{copy.archiveFallback}</span><select name="subjectId" required defaultValue=""><option value="" disabled>{language === 'ru' ? 'Выберите предмет...' : 'Оберіть предмет...'}</option>{subjects.map((subject) => <option value={subject.id} key={subject.id}>{subjectName(subject, language)}</option>)}</select></label><label><span>{ru ? 'Категория для импортированных книг' : 'Категорія для імпортованих книжок'}</span><input name="category" placeholder={ru ? 'Можно оставить пустой' : 'Можна залишити порожньою'} /></label>{archiveProgress && <div className="download-status span-2" aria-live="polite"><LoaderCircle className="spin" size={17} /><span>{archiveProgress.total ? `${archiveProgress.done} / ${archiveProgress.total} · ${archiveProgress.current}` : archiveProgress.current}</span><i><b style={{ width: `${archiveProgress.total ? Math.max(4, Math.round((archiveProgress.done / archiveProgress.total) * 100)) : 4}%` }} /></i></div>}{archiveResult && <p className="archive-success span-2"><Check size={16} />{archiveResult}</p>}{error && <p className="form-error span-2">{error}</p>}<div className="form-actions span-2"><button type="button" className="secondary-button" onClick={close} disabled={Boolean(archiveProgress)}>{archiveResult ? (ru ? 'Закрыть' : 'Закрити') : copy.cancel}</button><button className="primary-button" disabled={Boolean(archiveProgress)}><FileArchive size={16} />{copy.archiveButton}</button></div></form>
            : <form key={`${mode}-${prefillUrl}-${downloadPolicy.allowed}`} className="form-grid workshop-form" onSubmit={submit}><label className="span-2"><span>{copy.titleField}</span><input name="title" required /></label><label><span>{copy.author}</span><input name="author" required /></label><label><span>{copy.subject}</span><select name="subjectId" required defaultValue=""><option value="" disabled>{language === 'ru' ? 'Выберите предмет...' : 'Оберіть предмет...'}</option>{subjects.map((subject) => <option value={subject.id} key={subject.id}>{subjectName(subject, language)}</option>)}</select></label><label className="span-2"><span>{ru ? 'Категория внутри предмета (необязательно)' : 'Категорія всередині предмета (необов’язково)'}</span><input name="category" placeholder={ru ? 'Например: Основной учебник' : 'Наприклад: Основний підручник'} /></label>{mode === 'file' ? <label className="file-drop span-2"><Upload size={22} /><span>{copy.file}</span><input name="file" type="file" accept="application/pdf" required /></label> : <><label className="span-2"><span>{copy.pdfLink}</span><div className="url-input"><Link2 size={16} /><input name="sourceUrl" type="url" required defaultValue={prefillUrl} placeholder="https://…/book.pdf" /></div></label><label className={`download-option span-2 ${downloadPolicy.allowed ? '' : 'disabled'}`}><input name="downloadOffline" type="checkbox" defaultChecked={downloadPolicy.checked} disabled={!downloadPolicy.allowed} /><span><strong>{copy.offline}</strong><small>{downloadPolicy.allowed ? copy.offlineHint : copy.licenseHint}</small></span></label></>}<label className="span-2"><span>{copy.gdz}</span><div className="url-input"><ExternalLink size={16} /><input name="gdzUrl" type="url" placeholder="https://gdzonline.net/…" /></div></label>{downloading && <div className="download-status span-2" aria-live="polite"><LoaderCircle className="spin" size={17} /><span>{copy.downloading}{downloading.progress === null ? '…' : ` · ${downloading.progress}%`}</span><i><b style={{ width: `${downloading.progress ?? 8}%` }} /></i></div>}{error && <p className="form-error span-2">{error}</p>}<div className="form-actions span-2"><button type="button" className="secondary-button" onClick={close} disabled={Boolean(downloading)}>{copy.cancel}</button><button className="primary-button" disabled={Boolean(downloading)}>{copy.save}</button></div></form>}
      {mode === 'catalog' && error && <p className="workshop-error">{error}</p>}
    </div>}
  </Modal>
}

async function downloadPdf(url: string, onProgress: (progress: number | null) => void) {
  const source = catalogSourceForUrl(url)
  const downloadUrl = !HOSTED_WEB && source?.allowOffline ? apiUrl(`/api/catalog/file?url=${encodeURIComponent(url)}`) : url
  const response = await fetch(downloadUrl)
  if (!response.ok) {
    if (response.status === 415) throw new Error('not-pdf')
    throw new Error(`HTTP ${response.status}`)
  }
  const total = Number(response.headers.get('content-length')) || 0
  if (!response.body) {
    const blob = await response.blob()
    if ((await blob.slice(0, 5).text()) !== '%PDF-') throw new Error('not-pdf')
    onProgress(100)
    return blob
  }
  const reader = response.body.getReader()
  const chunks: BlobPart[] = []
  let loaded = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    loaded += value.byteLength
    onProgress(total ? Math.min(99, Math.round((loaded / total) * 100)) : null)
  }
  const blob = new Blob(chunks, { type: 'application/pdf' })
  if ((await blob.slice(0, 5).text()) !== '%PDF-') throw new Error('not-pdf')
  onProgress(100)
  return blob
}

function resolveDownloadUrl(url: string) {
  const resolved = /^https?:\/\//i.test(url) ? new URL(url) : new URL(url.replace(/^\.?\//, ''), document.baseURI)
  if (resolved.pathname.includes('/textbooks/') && resolved.pathname.endsWith('.pdf')) resolved.searchParams.set('studyflow-asset', '2')
  return resolved.href
}

function archiveBookTitle(name: string) {
  const base = name.split('/').pop() || name
  return base.replace(/\.pdf$/i, '').replaceAll('_', ' ').replace(/\s+/g, ' ').trim() || 'PDF'
}

function catalogSourceForGrade(source: BookCatalogSource, grade: number): BookCatalogSource {
  if (source.id === 'pidruchnyk') return { ...source, url: `https://pidruchnyk.com.ua/${grade}klas/` }
  if (source.id === 'shkola-in-ua') return { ...source, url: `https://shkola.in.ua/pidruchnyky/${grade}-klas/` }
  return source
}

function inferSubjectId(filename: string, subjects: Subject[], fallback: string) {
  const text = normalizeSubjectText(filename)
  const segments = filename.replaceAll('\\', '/').split('/')
  if (segments.length > 1) {
    const folder = normalizeSubjectText(segments[segments.length - 2])
    const exactFolder = subjects.find((s) => normalizeSubjectText(s.id) === folder || normalizeSubjectText(s.nameUk) === folder || normalizeSubjectText(s.nameRu) === folder)
    if (exactFolder) return exactFolder.id
  }

  const direct = subjects
    .slice()
    .sort((a, b) => Math.max(b.nameUk.length, b.nameRu.length) - Math.max(a.nameUk.length, a.nameRu.length))
    .find((subject) => [subject.id, subject.nameUk, subject.nameRu].some((name) => {
    const normalized = normalizeSubjectText(name)
    return (name === subject.id || normalized.length >= 4) && text.includes(normalized)
  }))
  if (direct) return direct.id

  const aliases: Record<string, string[]> = {
    english: ['english', 'anhliiska', 'angliiska', 'англійськ', 'английск'], biology: ['biology', 'biolohiia', 'biologiya', 'біолог', 'биолог'], physics: ['physics', 'fizyka', 'фізик', 'физик'], geography: ['geography', 'heohrafiia', 'geografiya', 'географ'], geometry: ['geometry', 'heometriia', 'geometriya', 'геометр'], chemistry: ['chemistry', 'khimiia', 'himiya', 'хімі', 'хими'], informatics: ['informatics', 'informatyka', 'інформат', 'информат'],
    'history-ua': ['istoriia ukrainy', 'istoriya ukrainy', 'історія україни', 'история украины'], 'world-history': ['world history', 'vsesvitnia istoriia', 'vsemirnaya istoriya', 'всесвітня історія', 'всемирная история'], 'uk-literature': ['ukrainska literatura', 'українська література', 'украинская литература'], 'uk-language': ['ukrainska mova', 'українська мова', 'украинский язык'], 'foreign-literature': ['zarubizhna literatura', 'зарубіжна література', 'зарубежная литература'],
    algebra: ['algebra', 'алгебр'], civics: ['civics', 'hromadianska osvita', 'громадянськ', 'гражданск'], art: ['mystetstvo', 'мистецтв', 'искусств'], technology: ['technology', 'tekhnolohii', 'технолог'], health: ['zdorovia', 'bezpeka', 'здоров', 'безпек', 'безопас'], finance: ['finansova hramotnist', 'pidpryiemnytstvo', 'фінансов', 'финансов', 'підприємниц', 'предприним'],
  }
  for (const [subjectId, words] of Object.entries(aliases)) {
    for (const word of words) {
      const norm = normalizeSubjectText(word)
      if (!norm) continue
      // require whole-word or clear token match to avoid accidental substrings
      const re = new RegExp(`(^|\\s)${norm}($|\\s)`, 'iu')
      if (re.test(text)) return subjectId
    }
  }
  
  return fallback
}

function normalizeSubjectText(value: string) {
  return value.toLocaleLowerCase().normalize('NFKD').replace(/[^a-zа-яіїєґ0-9]+/giu, ' ').trim()
}

function archiveErrorMessage(reason: unknown, copy: { archiveEmpty: string; archiveLarge: string; archiveEncrypted: string; archiveMultivolume: string; archiveDamaged: string }) {
  if (!(reason instanceof ArchiveImportError)) return copy.archiveDamaged
  if (reason.code === 'empty') return copy.archiveEmpty
  if (reason.code === 'large') return copy.archiveLarge
  if (reason.code === 'encrypted') return copy.archiveEncrypted
  if (reason.code === 'multivolume') return copy.archiveMultivolume
  return copy.archiveDamaged
}
