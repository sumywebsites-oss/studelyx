import './downloads.css'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlertCircle, Check, Archive, BookOpen, File, FileCode2, FileText, FolderOpen, Link2, ListFilter, PauseCircle, Timer, Download, ExternalLink, FileDown, LibraryBig, LoaderCircle, RefreshCw, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Modal } from '../components/Modal'
import { PageHeader } from '../components/PageHeader'
import { db } from '../database/db'
import { subjectName, useTranslation } from '../i18n'
import { createPdfCoverImage } from '../services/bookCovers'
import { downloadFromUrl, downloadsCanBeRead, listNativeDownloads, nativeDownloadsAvailable, openNativeDownload, readDesktopDownload, removeNativeDownload, type NativeDownload } from '../services/nativeDownloads'
import { useAppStore } from '../store/useAppStore'
import type { Book, FileRecord, Subject } from '../types'

export function DownloadsPage() {
  const { language } = useTranslation()
  const userId = useAppStore((state) => state.userId)!
  const navigate = useNavigate()
  const ru = language === 'ru'
  const native = nativeDownloadsAvailable()
  const desktopImport = downloadsCanBeRead()
  const [items, setItems] = useState<NativeDownload[]>([])
  const [loading, setLoading] = useState(native)
  const [filter, setFilter] = useState<'all'|'books'|'active'|'failed'>('all')
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<NativeDownload | null>(null)
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState('')
  const library = useLiveQuery(async () => ({
    user: await db.users.get(userId),
    settings: await db.settings.where('userId').equals(userId).first(),
    subjects: await db.subjects.toArray(),
    books: await db.books.where('userId').equals(userId).toArray(),
  }), [userId])

  const availableSubjects = useMemo(() => {
    const grade = library?.user?.grade ?? 8
    const hidden = new Set(library?.settings?.hiddenSubjectIds ?? [])
    return (library?.subjects ?? []).filter((subject) => (!subject.userId || subject.userId === userId)
      && grade >= (subject.minGrade ?? 1) && grade <= (subject.maxGrade ?? 11) && !hidden.has(subject.id))
  }, [library, userId])

  const refresh = useCallback(async () => {
    if (!native) return
    try { setItems((await listNativeDownloads()).downloads); setError('') }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { setLoading(false) }
  }, [native])

  useEffect(() => {
    void refresh()
    if (!native) return
    const timer = window.setInterval(() => void refresh(), 1_500)
    return () => window.clearInterval(timer)
  }, [native, refresh])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    try { await downloadFromUrl(url.trim()); setUrl(''); await refresh() }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
  }

  const importBook = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selected || !library?.user) return
    setImporting(true)
    setImportError('')
    try {
      const existing = library.books.find((book) => book.sourceUrl === downloadBookSource(selected.id))
      if (existing) { setSelected(null); navigate(`/books/${existing.id}`); return }
      const form = new FormData(event.currentTarget)
      const payload = await readDesktopDownload(selected.id)
      const blob = new Blob([payload.data], { type: 'application/pdf' })
      if ((await blob.slice(0, 5).text()) !== '%PDF-') throw new Error(ru ? 'Файл не является настоящим PDF.' : 'Файл не є справжнім PDF.')
      const subjectId = String(form.get('subjectId') || '')
      const subject = availableSubjects.find((item) => item.id === subjectId)
      if (!subject) throw new Error(ru ? 'Выберите предмет.' : 'Оберіть предмет.')
      const title = String(form.get('title') || '').trim() || downloadedBookTitle(payload.name)
      const author = String(form.get('author') || '').trim() || (ru ? 'Автор не указан' : 'Автора не вказано')
      const createdAt = new Date().toISOString()
      const fileId = crypto.randomUUID()
      const bookId = crypto.randomUUID()
      const coverImage = await createPdfCoverImage(blob)
      const file: FileRecord = { id: fileId, userId, name: payload.name, type: 'application/pdf', size: blob.size, data: blob, createdAt }
      const book: Book = {
        id: bookId, userId, subjectId, titleUk: title, titleRu: title, author,
        year: new Date().getFullYear(), grade: library.user.grade ?? 8, color: subject.color,
        descriptionUk: '', descriptionRu: '', coverImage, coverCropVersion: coverImage ? 2 : undefined, fileId,
        sourceUrl: downloadBookSource(selected.id), sourceType: 'downloaded',
        pageCount: 1, currentPage: 1, progress: 0, lastOpenedAt: createdAt, createdAt,
      }
      await db.transaction('rw', [db.files, db.books], async () => { await db.files.add(file); await db.books.add(book) })
      setSelected(null)
      navigate(`/books/${bookId}`)
    } catch (reason) {
      setImportError(reason instanceof Error ? reason.message : String(reason))
    } finally { setImporting(false) }
  }

  const selectedSubjectId = selected ? inferSubjectId(selected.title, availableSubjects) : undefined

  const active = (item: NativeDownload) => ['running','paused','pending'].includes(item.status)
  const filters = [
    {id:'all', icon:ListFilter, label:ru?'Все':'Усі', match:(_item: NativeDownload)=>true},
    {id:'books', icon:BookOpen, label:'PDF', match:isPdfDownload},
    {id:'active', icon:Timer, label:ru?'В процессе':'У процесі', match:active},
    {id:'failed', icon:AlertCircle, label:ru?'Ошибки':'Помилки', match:(item: NativeDownload)=>item.status === 'failed'},
  ] as const
  const visible = items.filter(filters.find(f => f.id === filter)!.match)
  return <div className="downloads-page">
    <PageHeader title={ru ? 'Загрузки' : 'Завантаження'} subtitle={ru ? 'Скачивай материалы и добавляй PDF в свою библиотеку' : 'Завантажуй матеріали й додавай PDF до своєї бібліотеки'} actions={native ? <button className="secondary-button" onClick={() => void refresh()}><RefreshCw size={15} />{ru ? 'Обновить' : 'Оновити'}</button> : undefined} />
    {!native ? <section className="card downloads-web-note"><Download size={28} /><div><h2>{ru ? 'Загрузками управляет браузер' : 'Завантаженнями керує браузер'}</h2><p>{ru ? 'Менеджер загрузок доступен в приложении Studelyx для Windows.' : 'Менеджер завантажень доступний у застосунку Studelyx для Windows.'}</p></div></section> : <>
      <div className="download-tools">
        <button className="secondary-button" onClick={()=>navigate('/books?workshop=archive')}><Archive size={18}/>{ru?'Импорт из ZIP или RAR':'Імпорт із ZIP або RAR'}</button>
        <button className="secondary-button" onClick={()=>navigate('/books')}><LibraryBig size={18}/>{ru?'Мои учебники':'Мої підручники'}</button>
        <details className="download-link"><summary className="secondary-button"><Link2 size={17}/>{ru?'Скачать по ссылке':'Завантажити за посиланням'}</summary>
          <form onSubmit={submit}><input aria-label={ru?'Прямая ссылка на файл':'Пряме посилання на файл'} type="url" required value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://…/book.pdf"/><button className="primary-button"><FileDown size={16}/>{ru?'Скачать':'Завантажити'}</button></form>
        </details>
      </div>
      <nav className="download-filters" aria-label={ru?'Фильтр загрузок':'Фільтр завантажень'}>{filters.map(({id,icon:Icon,label,match})=><button type="button" key={id} aria-pressed={filter===id} onClick={()=>setFilter(id)}><Icon size={16}/>{label}<span>{items.filter(match).length}</span></button>)}</nav>
      {error && <div className="form-error downloads-error"><AlertCircle size={15} />{error}</div>}
      <section className="download-list">
        {loading && <div className="loading-screen"><LoaderCircle className="spin" />{ru ? 'Читаем список…' : 'Читаємо список…'}</div>}
        {!loading && items.length === 0 && <div className="card download-empty"><Download size={30} /><h2>{ru ? 'Загрузок пока нет' : 'Завантажень ще немає'}</h2><p>{ru ? 'Открой мастерскую, выбери книгу и нажми ссылку скачивания — файл появится здесь.' : 'Відкрий майстерню, обери книжку та натисни посилання завантаження — файл з’явиться тут.'}</p></div>}
        {!loading && items.length > 0 && !visible.length && <div className="card download-empty"><FolderOpen size={24}/><p>{ru?'В этой группе пока нет файлов':'У цій групі поки немає файлів'}</p></div>}
        {visible.map((item) => {
          const FileIcon = item.status === 'failed' ? AlertCircle : item.status === 'paused' ? PauseCircle : active(item) ? LoaderCircle : isPdfDownload(item) ? FileText : /\.(zip|rar|7z)$/i.test(item.title) ? Archive : /\.json$/i.test(item.title) ? FileCode2 : File
          const imported = library?.books.find((book) => book.sourceUrl === downloadBookSource(item.id))
          const canImport = desktopImport && item.status === 'successful' && isPdfDownload(item)
          return <article className="card download-item" key={item.id}>
            <span className={`download-state ${item.status}`}><FileIcon aria-hidden="true" className={item.status === 'running' ? 'spin' : ''} /></span>
            <div className="download-main"><h2>{item.title || (ru ? 'Файл' : 'Файл')}</h2><p>{statusText(item, ru)}{item.totalBytes > 0 ? ` · ${formatSize(item.receivedBytes)} / ${formatSize(item.totalBytes)}` : ''}</p>{active(item) && <div className="download-progress"><i style={{ width: `${item.status === 'successful' ? 100 : item.progress}%` }} /></div>}</div>
            <div className="download-actions">
              {canImport && (imported
                ? <button className="primary-button download-library-button imported" onClick={() => navigate(`/books/${imported.id}`)}><Check size={15} />{ru ? 'В учебниках' : 'У підручниках'}</button>
                : <button className="primary-button download-library-button" onClick={() => { setSelected(item); setImportError('') }}><LibraryBig size={15} />{ru ? 'Добавить в учебники' : 'Додати до підручників'}</button>)}
              {item.status === 'successful' && <button className="secondary-button" onClick={() => void openNativeDownload(item.id).catch(reason => setError(String(reason?.message ?? reason)))}><ExternalLink size={15} />{ru ? 'Открыть файл' : 'Відкрити файл'}</button>}
              <button className="icon-button danger-soft" disabled={!['successful', 'failed'].includes(item.status)} title={ru ? 'Переместить завершённую загрузку в корзину' : 'Перемістити завершене завантаження в кошик'} onClick={async () => { try { await removeNativeDownload(item.id); await refresh() } catch (reason) { setError((reason as Error).message) } }} aria-label={ru ? 'Удалить' : 'Видалити'}><Trash2 size={16} /></button>
            </div>
          </article>
        })}
      </section>
    </>}
    <Modal open={Boolean(selected)} onClose={() => !importing && setSelected(null)} title={ru ? 'Добавить PDF в учебники' : 'Додати PDF до підручників'} wide>
      {selected && <form key={selected.id} className="form-grid download-import-form" onSubmit={importBook}>
        <div className="download-import-intro span-2"><LibraryBig size={24} /><div><strong>{selected.title}</strong><small>{ru ? 'PDF будет скопирован в библиотеку Studelyx и получит собственную обложку.' : 'PDF буде скопійовано до бібліотеки Studelyx й отримає власну обкладинку.'}</small></div></div>
        <label className="span-2"><span>{ru ? 'Название учебника' : 'Назва підручника'}</span><input name="title" required defaultValue={downloadedBookTitle(selected.title)} /></label>
        <label><span>{ru ? 'Автор' : 'Автор'}</span><input name="author" placeholder={ru ? 'Необязательно' : 'Необов’язково'} /></label>
        <label><span>{ru ? 'Предмет' : 'Предмет'}</span><select name="subjectId" required defaultValue={selectedSubjectId}>{availableSubjects.map((subject) => <option value={subject.id} key={subject.id}>{subjectName(subject, language)}</option>)}</select></label>
        {importError && <p className="form-error span-2"><AlertCircle size={15} />{importError}</p>}
        <div className="form-actions span-2"><button type="button" className="secondary-button" disabled={importing} onClick={() => setSelected(null)}>{ru ? 'Отмена' : 'Скасувати'}</button><button className="primary-button" disabled={importing || availableSubjects.length === 0}>{importing ? <LoaderCircle className="spin" size={16} /> : <LibraryBig size={16} />}{importing ? (ru ? 'Добавляем…' : 'Додаємо…') : (ru ? 'Добавить в учебники' : 'Додати до підручників')}</button></div>
      </form>}
    </Modal>
  </div>
}

function downloadBookSource(id: number) { return `studyflow-download:${id}` }

function isPdfDownload(item: NativeDownload) {
  return item.mimeType.toLocaleLowerCase().includes('pdf') || /\.pdf(?:$|[?#])/i.test(item.title)
}

function downloadedBookTitle(name: string) {
  const decoded = (() => { try { return decodeURIComponent(name) } catch { return name } })()
  const clean = decoded.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
  return clean ? clean.charAt(0).toLocaleUpperCase() + clean.slice(1) : 'PDF'
}

function inferSubjectId(filename: string, subjects: Subject[]) {
  const text = normalize(filename)
  const aliases: Record<string, string[]> = {
    algebra: ['алгебр'], geometry: ['геометр'], physics: ['фізик', 'физик'], chemistry: ['хімі', 'хими'], biology: ['біолог', 'биолог'], geography: ['географ'], informatics: ['інформат', 'информат'], english: ['english', 'англійськ', 'английск'],
    'history-ua': ['історія україни', 'история украины', 'istoria ukr', 'history ukr'], 'world-history': ['всесвітня історія', 'всемирная история'], 'uk-language': ['українська мова', 'украинский язык', 'ukr mova'], 'uk-literature': ['українська література', 'украинская литература'], 'foreign-literature': ['зарубіжна література', 'зарубежная литература'],
    civics: ['громадянськ', 'гражданск'], art: ['мистецтв', 'искусств'], technology: ['технолог'], health: ['здоров', 'безпек', 'безопас'], finance: ['фінансов', 'финансов', 'підприємниц', 'предприним'],
  }
  for (const subject of subjects) {
    const names = [subject.nameUk, subject.nameRu, ...(aliases[subject.id] ?? [])]
    if (names.some((name) => { const candidate = normalize(name); return candidate.length >= 4 && text.includes(candidate) })) return subject.id
  }
  return subjects[0]?.id
}

function normalize(value: string) { return value.toLocaleLowerCase().normalize('NFKD').replace(/[^a-zа-яіїєґ0-9]+/giu, ' ').trim() }

function statusText(item: NativeDownload, ru: boolean) {
  if (item.status === 'successful') return ru ? 'Загружено' : 'Завантажено'
  if (item.status === 'running') return ru ? `${item.progress}% · загружается` : `${item.progress}% · завантажується`
  if (item.status === 'pending') return ru ? 'Ожидает начала' : 'Очікує початку'
  if (item.status === 'paused') return ru ? 'Загрузка приостановлена' : 'Завантаження призупинено'
  return ru ? `Ошибка загрузки (${item.reason})` : `Помилка завантаження (${item.reason})`
}

function formatSize(bytes: number) {
  if (bytes < 1_024) return `${bytes} Б`
  if (bytes < 1_048_576) return `${(bytes / 1_024).toFixed(1)} КБ`
  return `${(bytes / 1_048_576).toFixed(1)} МБ`
}
