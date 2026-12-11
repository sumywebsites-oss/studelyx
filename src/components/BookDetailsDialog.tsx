import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpen, Download, ExternalLink, Pencil, CheckCircle2 } from 'lucide-react'
import { Modal } from './Modal'
import { bookCoverSource } from '../services/bookCovers'
import { downloadLessonBook } from '../services/scheduleMaterials'
import { catalogSourceForUrl } from '../data/bookCatalogSources'
import { downloadBlob } from '../services/notebooks'
import { db } from '../database/db'
import { Link } from 'react-router-dom'
import type { Book, Language, BookCoverStyle } from '../types'
import { BookCover } from './BookCover'
import './BookDetailsDialog.css'

export function BookDetailsDialog({ book, subject, language, coverStyle='flat', onClose, onRead, onEdit }: { book: Book; subject: string; language: Language; coverStyle?:BookCoverStyle; onClose: () => void; onRead: () => void; onEdit: () => void }) {
  const ru = language === 'ru', title = ru ? book.titleRu : book.titleUk, cover = bookCoverSource(book)
  const [busy,setBusy] = useState(false), [progress,setProgress] = useState(0), [error,setError] = useState('')
  const request = useRef<AbortController | null>(null), pending = useRef(false)
  const file = useLiveQuery(async () => book.fileId ? await db.files.get(book.fileId) : undefined, [book.fileId])
  const offline = file?.userId === book.userId && file.data instanceof Blob
  useEffect(() => () => request.current?.abort(), [])
  let source = ''
  try { const url = new URL(book.sourceUrl || ''); if (['http:','https:'].includes(url.protocol) && !url.username && !url.password) source = url.href } catch { /* App-relative packaged files are not external sources. */ }
  const bundled = book.sourceUrl?.startsWith('/textbooks/') || book.sourceType === 'bundled'
  const policy = source ? catalogSourceForUrl(source) : undefined
  const downloadable = (Boolean(source) || bundled) && ['bundled','pdf-url','downloaded'].includes(book.sourceType ?? '') && (!policy || policy.allowOffline)
  const download = async () => {
    if (pending.current) return
    pending.current = true; setBusy(true); setError('')
    const controller = new AbortController(); request.current = controller
    try {
      if (!offline) await downloadLessonBook(book, controller.signal, setProgress)
      const current = await db.books.get(book.id), stored = current?.fileId ? await db.files.get(current.fileId) : undefined
      if (!stored || stored.userId !== book.userId) throw new Error(ru ? 'PDF недоступен. Добавьте файл в редакторе.' : 'PDF недоступний. Додайте файл у редакторі.')
      controller.signal.throwIfAborted()
      downloadBlob(stored.data, title.replace(/[\\/:*?"<>|]+/g, '-').slice(0,100) + '.pdf')
    } catch (reason) { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { pending.current = false; if (!controller.signal.aborted) setBusy(false) }
  }
  const unknown = ru ? 'Не указано' : 'Не вказано'
  const canRead = offline || Boolean(source) || bundled
  const percent = Math.max(0, Math.min(100, Math.round(book.progress || 0)))
  return <Modal open title={ru ? 'Карточка учебника' : 'Картка підручника'} onClose={onClose} wide className="book-details-dialog">
    <div className="book-details-body"><div className="book-details-overview"><div><BookCover size="detail" style={coverStyle} src={cover} color={book.color} grade={book.grade} subject={subject} title={title} author={book.author} pageCount={book.pageCount} interactive language={language}/>{coverStyle==='3d'&&<small className="book-rotation-hint">{ru?'Потяни обложку, чтобы вращать. Клавиши ← → — поворот, Home или двойное нажатие — сброс.':'Потягни обкладинку, щоб обертати. Клавіші ← → — поворот, Home або подвійне натискання — скидання.'}</small>}</div><div><small>{subject}</small><h2>{title}</h2><p>{book.author || unknown}</p><dl>{[[ru?'Класс':'Клас',book.grade||unknown],[ru?'Год издания':'Рік видання',book.year||unknown],[ru?'Издательство':'Видавництво',book.publisher||unknown],[ru?'Язык':'Мова',book.bookLanguage||unknown],[ru?'Страниц':'Сторінок',book.pageCount||unknown]].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></div></div>
      <div className="book-details-reading"><span><CheckCircle2 size={16}/>{offline || bundled ? (ru?'Доступно на устройстве':'Доступно на пристрої') : (ru?'Нужен интернет или локальный PDF':'Потрібен інтернет або локальний PDF')}</span><span>{ru?'Лист PDF':'Аркуш PDF'} {book.currentPage || 1} · {percent}%</span><progress max={100} value={percent}/></div>
      <p className="book-details-description">{(ru?book.descriptionRu:book.descriptionUk) || (ru?'Описание ещё не добавлено. Заполните его в данных книги.':'Опис ще не додано. Заповніть його в даних книжки.')}</p>
      <p className="book-details-source">{ru?'Источник':'Джерело'}: {source || (bundled ? (ru?'Встроенная коллекция Studelyx':'Вбудована колекція Studelyx') : offline ? file?.name : unknown)}</p>
      <div className="book-details-links"><Link to={'/subjects?subject='+encodeURIComponent(book.subjectId)} onClick={onClose}>{ru?'Предмет и тетради':'Предмет і зошити'}</Link><Link to={'/homework?subject='+encodeURIComponent(book.subjectId)} onClick={onClose}>{ru?'Задания по предмету':'Завдання з предмета'}</Link><Link to={'/answers?subject='+encodeURIComponent(book.subjectId)+'&book='+encodeURIComponent(book.id)} onClick={onClose}>{ru?'Мои ответы к учебнику':'Мої відповіді до підручника'}</Link></div>
      {error && <p role="alert" className="form-error">{error}</p>}
      <footer>{canRead&&<Link className="secondary-button" to={'/books/'+encodeURIComponent(book.id)+'?contents=1'} onClick={onClose}><BookOpen size={16}/>{ru?'Параграфы':'Параграфи'}</Link>}<button className="secondary-button" onClick={onEdit}><Pencil size={16}/>{ru?'Данные книги / PDF':'Дані книжки / PDF'}</button>{source && <a className="secondary-button" href={source} target="_blank" rel="noreferrer"><ExternalLink size={16}/>{ru?'Источник':'Джерело'}</a>}{(downloadable || offline) && <button className="secondary-button" disabled={busy} onClick={() => void download()}><Download size={16}/>{busy ? (progress ? progress+'%' : (ru?'Загрузка…':'Завантаження…')) : (ru?'Скачать PDF':'Завантажити PDF')}</button>}<button className="primary-button" disabled={!canRead} onClick={onRead}><BookOpen size={16}/>{ru?'Читать':'Читати'}</button></footer>
    </div>
  </Modal>
}
