import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, Copy, Download, Eye, EyeOff, Heart, MoreHorizontal, Pencil, Plus, Search, Trash2, Upload, ZoomIn, ZoomOut } from 'lucide-react'
import { db } from '../database/db'
import { subjectName } from '../i18n'
import type { Answer, Language } from '../types'
import { useAppStore } from '../store/useAppStore'
import { answerRevision, copyAnswerText, createAnswerPackage, localAnswerText, MAX_ANSWER_IMPORT_BYTES, readAnswerPackage, type ParsedAnswers } from '../services/personalAnswersModel'
import { markPersonalAnswerRead, setPersonalAnswerFavorite } from '../services/personalAnswers'
import { downloadBlob } from '../services/notebooks'
import { moveToTrash } from '../services/trash'
import { EmptyState } from './EmptyState'
import { MathText } from './MathText'
import { PersonalAnswerEditor } from './PersonalAnswerEditor'
import { PersonalAnswersImport } from './PersonalAnswersImport'
import { TransientNotice, useTransientNotice } from './TransientNotice'
import './PersonalAnswers.css'
import { AnswerFolders } from './AnswerFolders'
import { normalizeFolders } from '../services/libraryOrganizationModel'
import { changeAnswerFolders } from '../services/libraryOrganization'
import {AnswerAttachments} from './AnswerAttachments'
import {recoverAnswerDrafts,discardAnswerDraft,type AnswerDraftRecord} from '../services/answerDrafts'

type AnswerSort = 'updated' | 'exercise' | 'page'
export function PersonalAnswers({userId, language}: {userId: string; language: Language}) {
  const ru = language === 'ru', text = (a: string, b: string) => ru ? a : b
  const [params, setParams] = useSearchParams(), [query, setQuery] = useState(''), [sort, setSort] = useState<AnswerSort>('updated')
  const folderFilter = params.get('folder') || 'all'
  const subjectFilter = params.get('subject') || 'all', bookFilter = params.get('book') || 'all', favoritesOnly = params.get('saved') === '1'
  const [editing, setEditing] = useState<Answer | 'new' | null>(null), [parsed, setParsed] = useState<ParsedAnswers>(), [revealedId, setRevealedId] = useState(''), [zoom, setZoom] = useState(100)
  const [resuming,setResuming]=useState<AnswerDraftRecord>()
  const drafts=useLiveQuery(()=>db.answerDrafts.where('userId').equals(userId).filter(d=>!d.completed).reverse().sortBy('updatedAt'),[userId])??[]
  useEffect(()=>{void recoverAnswerDrafts(userId).catch(reason=>setError(String(reason)))},[userId])
  const edit=(answer:Answer|'new')=>{setResuming(undefined);setEditing(answer)}
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [notice, showNotice] = useTransientNotice()
  const pending = useRef(false), importInput = useRef<HTMLInputElement>(null)
  const data = useLiveQuery(async () => ({settings: await db.settings.where('userId').equals(userId).first(), answers: await db.answers.where('userId').equals(userId).toArray(), subjects: (await db.subjects.toArray()).filter(s => !s.userId || s.userId === userId), books: await db.books.where('userId').equals(userId).toArray(), favorites: await db.favorites.where('userId').equals(userId).filter(f => f.entityType === 'answer').toArray()}), [userId])
  const folders = useMemo(() => normalizeFolders(data?.settings?.answerFolders), [data?.settings?.answerFolders])
  const favorites = useMemo(() => new Set(data?.favorites.map(f => f.entityId)), [data?.favorites])
  const visible = useMemo(() => (data?.answers ?? []).filter(answer => {
    const subject = data?.subjects.find(s => s.id === answer.subjectId), book = data?.books.find(b => b.id === answer.bookId)
    const matches = [answer.exercise, answer.page, answer.conditionUk, answer.conditionRu, answer.answer, answer.explanationUk, answer.explanationRu, ...(answer.stepsUk ?? []), ...(answer.stepsRu ?? []), answer.note, subject?.nameUk, subject?.nameRu, book?.titleUk, book?.titleRu, book?.author].filter(Boolean).join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
    return matches && (folderFilter === 'all' || (folderFilter === 'none' ? !folders.some(f => f.answerIds.includes(answer.id)) : !!folders.find(f => f.id === folderFilter)?.answerIds.includes(answer.id))) && (subjectFilter === 'all' || answer.subjectId === subjectFilter) && (bookFilter === 'all' || (bookFilter === 'none' ? !answer.bookId : answer.bookId === bookFilter)) && (!favoritesOnly || favorites.has(answer.id))
  }).sort((a, b) => {
    if (sort === 'page' && a.page !== b.page) return (a.page ?? Infinity) - (b.page ?? Infinity)
    if (sort === 'updated') {const date = (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');if (date) return date}
    return a.exercise.localeCompare(b.exercise, ru ? 'ru' : 'uk', {numeric: true}) || a.id.localeCompare(b.id)
  }), [data, folders, folderFilter, query, subjectFilter, bookFilter, favoritesOnly, favorites, sort, ru])
  const selected = visible.find(a => a.id === params.get('answer')), selectedIndex = selected ? visible.indexOf(selected) : -1
  const selectionScope = useRef({version: 0}).current
  useLayoutEffect(() => {
    selectionScope.version++;setRevealedId('')
    return () => {selectionScope.version++}
  }, [userId, selected?.id, selectionScope])
  const revealSelected = () => {
    if (!selected) return
    if (revealedId === selected.id) {setRevealedId('');return}
    const epoch = selectionScope.version, id = selected.id
    void run(async () => {
      await markPersonalAnswerRead(userId, id)
      if (selectionScope.version === epoch && useAppStore.getState().userId === userId) setRevealedId(id)
    })
  }
  const select = useCallback((id: string) => {setRevealedId('');setParams(current => {const next = new URLSearchParams(current);next.set('answer', id);return next})}, [setParams])
  useEffect(() => {if (!params.has('answer') && visible.length) setParams(current => {if (current.has('answer')) return current;const next = new URLSearchParams(current);next.set('answer', visible[0].id);return next}, {replace: true})}, [visible, params, setParams])
  useEffect(() => {
    if (editing || parsed || selectedIndex < 0) return
    const keys = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || document.querySelector('[role=dialog]') || target.closest('input,textarea,select,[contenteditable=true],summary')) return
      const index = event.key === 'ArrowLeft' ? selectedIndex - 1 : event.key === 'ArrowRight' ? selectedIndex + 1 : -1
      if (visible[index]) {event.preventDefault();select(visible[index].id)}
    }
    document.addEventListener('keydown', keys);return () => document.removeEventListener('keydown', keys)
  }, [visible, selectedIndex, editing, parsed, select])
  const run = async (action: () => Promise<void> | void) => {
    if (pending.current) return
    pending.current = true;setBusy(true);setError('')
    try {if (useAppStore.getState().userId !== userId) throw Error(text('Профиль изменился', 'Профіль змінився'));await action()}
    catch (reason) {setError(reason instanceof Error ? reason.message : String(reason))}
    finally {pending.current = false;setBusy(false)}
  }
  const filter = (patch: Record<string, string | undefined>) => {setRevealedId('');setParams(current => {const next = new URLSearchParams(current);next.delete('answer');Object.entries(patch).forEach(([key,value]) => value && value !== 'all' ? next.set(key, value) : next.delete(key));return next}, {replace: true})}
  const clearFilters = () => {setQuery('');filter({subject: undefined, book: undefined, saved: undefined, folder: undefined})}
  const chooseFile = (file?: File) => {if (!file) return;void run(async () => {
    if (!file.size || file.size > MAX_ANSWER_IMPORT_BYTES) throw Error(text('Нужен JSON-файл до 5 МБ.', 'Потрібен JSON-файл до 5 МБ.'))
    let json: unknown
    try {json = JSON.parse(await file.text())} catch {throw Error(text('Не удалось прочитать JSON. Выберите экспорт ответов.', 'Не вдалося прочитати JSON. Оберіть експорт відповідей.'))}
    const preview = readAnswerPackage(json)
    if (useAppStore.getState().userId === userId) setParsed(preview)
  })}
  const copy = () => selected && run(async () => {
    const value = copyAnswerText(selected, ru)
    try {await navigator.clipboard.writeText(value)} catch {
      const input = document.createElement('textarea');input.value = value;input.style.position = 'fixed';input.style.opacity = '0';document.body.append(input)
      try {input.select();if (!document.execCommand('copy')) throw Error(text('Не удалось скопировать. Выделите текст вручную.', 'Не вдалося скопіювати. Виділіть текст вручну.'))} finally {input.remove()}
    }
    showNotice(text('Ответ скопирован', 'Відповідь скопійовано'))
  })
  const remove = () => selected && run(async () => {
    if (!confirm(text('Переместить ответ в корзину? Его можно будет восстановить.', 'Перемістити відповідь до кошика? Її можна буде відновити.'))) return
    const current = await db.answers.get(selected.id)
    if (useAppStore.getState().userId !== userId || !current || current.userId !== userId || answerRevision(current) !== answerRevision(selected)) throw Error(text('Запись изменена. Откройте её заново.', 'Запис змінено. Відкрийте його знову.'))
    await moveToTrash(userId, 'answers', [selected.id], `№ ${selected.exercise}`, language)
    const next = visible[selectedIndex + 1] || visible[selectedIndex - 1]
    setParams(current => {const params = new URLSearchParams(current);if (next) params.set('answer', next.id);else params.delete('answer');return params}, {replace: true})
    showNotice(text('Ответ перемещён в корзину', 'Відповідь переміщено до кошика'))
  })
  const selectedText = selected && localAnswerText(selected, ru), book = data?.books.find(b => b.id === selected?.bookId), revealed = !!selected && revealedId === selected.id
  if (!data) return <p role="status">{text('Загрузка ответов…', 'Завантаження відповідей…')}</p>
  return <section className="personal-answers" aria-label={text('Мои ответы', 'Мої відповіді')}>
    <header className="personal-answers-toolbar"><div><h2>{text('Моя коллекция решений', 'Моя колекція розв’язань')}</h2><p>{text('Собственные записи, связанные с предметами и учебниками.', 'Власні записи, пов’язані з предметами та підручниками.')}</p></div><div className="personal-answers-actions">
      <details className="personal-answers-transfer"><summary><MoreHorizontal size={18}/>{text('Перенос', 'Перенесення')}</summary><div><button type="button" disabled={busy} onClick={() => importInput.current?.click()}><Upload size={16}/>{text('Импорт ответов', 'Імпорт відповідей')}</button><button type="button" disabled={busy || !visible.length} onClick={() => void run(() => {const pkg = createAnswerPackage(visible, data.subjects, data.books);downloadBlob(new Blob([JSON.stringify(pkg, null, 2)], {type: 'application/json'}), 'Studelyx-my-answers.json');showNotice(text('Экспортированы ответы по текущим фильтрам', 'Експортовано відповіді за поточними фільтрами'))})}><Download size={16}/>{text('Экспорт по фильтрам', 'Експорт за фільтрами')} · {visible.length}</button><small>{text('JSON до 5 МБ, до 500 записей. Заметки включаются.', 'JSON до 5 МБ, до 500 записів. Нотатки включено.')}</small></div></details>
      <button type="button" className="primary-button" disabled={!data.subjects.length || busy} onClick={() => edit('new')}><Plus size={17}/>{text('Добавить ответ', 'Додати відповідь')}</button>
    </div></header>
    <input ref={importInput} type="file" accept="application/json,.json" hidden data-testid="personal-answers-file" onChange={e => {const file = e.target.files?.[0];e.target.value = '';chooseFile(file)}}/>
    <AnswerFolders userId={userId} ru={ru} folders={folders} answerIds={data.answers.map(a=>a.id)} value={folderFilter} onSelect={id=>filter({folder:id})}/>
    <div className="personal-answers-filters">
      <label className="personal-answers-search"><span>{text('Найти решение', 'Знайти розв’язання')}</span><div><Search size={17}/><input aria-label={text('Поиск моих ответов', 'Пошук моїх відповідей')} value={query} placeholder={text('Упражнение, текст, страница…', 'Вправа, текст, сторінка…')} onChange={e => {setQuery(e.target.value);filter({})}}/></div></label>
      <label>{text('Предмет', 'Предмет')}<select aria-label={text('Фильтр по предмету', 'Фільтр за предметом')} value={subjectFilter} onChange={e => filter({subject: e.target.value, book: undefined})}><option value="all">{text('Все предметы', 'Усі предмети')} · {data.answers.length}</option>{data.subjects.map(s => <option key={s.id} value={s.id}>{subjectName(s, language)} · {data.answers.filter(a => a.subjectId === s.id).length}</option>)}</select></label>
      <label>{text('Учебник', 'Підручник')}<select aria-label={text('Фильтр по учебнику', 'Фільтр за підручником')} value={bookFilter} onChange={e => filter({book: e.target.value})}><option value="all">{text('Все учебники', 'Усі підручники')}</option><option value="none">{text('Без учебника', 'Без підручника')}</option>{data.books.filter(b => subjectFilter === 'all' || b.subjectId === subjectFilter).map(b => <option value={b.id} key={b.id}>{ru ? b.titleRu : b.titleUk}{b.year ? ` · ${b.year}` : ''}</option>)}</select></label>
      <label>{text('Порядок', 'Порядок')}<select aria-label={text('Сортировка ответов', 'Сортування відповідей')} value={sort} onChange={e => setSort(e.target.value as AnswerSort)}><option value="updated">{text('Недавно изменённые', 'Нещодавно змінені')}</option><option value="exercise">{text('По номеру упражнения', 'За номером вправи')}</option><option value="page">{text('По странице', 'За сторінкою')}</option></select></label>
    </div>
    <div className="personal-answers-summary"><span>{text('Показано', 'Показано')}: {visible.length} / {data.answers.length}</span><button type="button" className="secondary-button" aria-pressed={favoritesOnly} onClick={() => filter({saved: favoritesOnly ? undefined : '1'})}><Heart size={15} fill={favoritesOnly ? 'currentColor' : 'none'}/>{text('Избранные', 'Обрані')} · {data.answers.filter(a => favorites.has(a.id)).length}</button>{(query || subjectFilter !== 'all' || bookFilter !== 'all' || favoritesOnly) && <button className="text-link" type="button" onClick={clearFilters}>{text('Сбросить фильтры', 'Скинути фільтри')}</button>}</div>
    {error && <p role="alert" className="form-error">{error}</p>}
    <p className="personal-answer-hint">{text('JSON переносит только текст и заметки. Для переноса фото/PDF используй полную резервную копию в настройках данных.','JSON переносить лише текст і нотатки. Для перенесення фото/PDF скористайся повною резервною копією в налаштуваннях даних.')}</p>
    {!!drafts.length&&<section className="personal-answer-drafts" aria-label={text('Черновики ответов','Чернетки відповідей')}><h3>{text('Продолжить незаконченные','Продовжити незавершені')} · {drafts.length}</h3><p>{text('Черновики остаются на этом устройстве. Уход из раздела не удаляет текст и вложения.','Чернетки залишаються на цьому пристрої. Вихід із розділу не видаляє текст і вкладення.')}</p>{drafts.map(d=><div key={d.id}><button type="button" className="secondary-button" onClick={()=>{setResuming(d);setEditing(d.original??'new')}}>{d.fields.exercise||text('Без названия','Без назви')} · {new Date(d.updatedAt).toLocaleString(ru?'ru-RU':'uk-UA')}</button><button type="button" className="icon-button danger-soft" aria-label={text('Удалить черновик: ','Видалити чернетку: ')+(d.fields.exercise||text('Без названия','Без назви'))} onClick={()=>void run(async()=>{if(confirm(text('Удалить этот черновик? Сохранённый ответ не изменится.','Видалити цю чернетку? Збережена відповідь не зміниться.')))await discardAnswerDraft(userId,d.id,d.revision)})}><Trash2 size={16}/></button></div>)}</section>}
    {!data.answers.length ? <EmptyState title={text('Первое решение — с тебя', 'Перше розв’язання — від тебе')} detail={text('Добавь упражнение и ответ. Условие, шаги, пояснение и учебник — по желанию.', 'Додай вправу й відповідь. Умова, кроки, пояснення та підручник — за бажанням.')}/> : !visible.length ? <EmptyState title={text('По этим фильтрам ничего нет', 'За цими фільтрами нічого немає')} action={<button className="secondary-button" onClick={clearFilters}>{text('Сбросить фильтры', 'Скинути фільтри')}</button>}/> : <div className="personal-answers-workspace">
      <aside className="personal-answer-list" aria-label={text('Список ответов', 'Список відповідей')}>{visible.map(a => <button type="button" key={a.id} aria-current={selected?.id === a.id ? 'true' : undefined} onClick={() => select(a.id)} style={{'--answer-color': data.subjects.find(s => s.id === a.subjectId)?.color || 'var(--accent)'} as CSSProperties}><span>№ {a.exercise}</span><strong>{subjectName(data.subjects.find(s => s.id === a.subjectId), language)}</strong><small>{a.page ? `${text('Стр.', 'Стор.')} ${a.page} · ` : ''}{a.bookId ? text('Связан с учебником', 'Пов’язано з підручником') : text('Своя запись', 'Власний запис')}{favorites.has(a.id) && <Heart size={12} fill="currentColor"/>}</small></button>)}</aside>
      <article className="personal-answer-reader">{selected && selectedText ? <>
        <header><div><small>{subjectName(data.subjects.find(s => s.id === selected.subjectId), language)}</small><h2>{text('Упражнение', 'Вправа')} {selected.exercise}</h2>{selected.page && <p>{text('Страница', 'Сторінка')} {selected.page}</p>}</div><div className="personal-answer-actions">
          <button className="icon-button" aria-label={text('Редактировать ответ', 'Редагувати відповідь')} onClick={() => edit(selected)}><Pencil size={17}/></button><button className="icon-button" disabled={busy} aria-label={text('Скопировать ответ', 'Скопіювати відповідь')} onClick={() => void copy()}><Copy size={17}/></button>
          <button className="icon-button" disabled={busy} aria-label={text('В избранное', 'До обраного')} aria-pressed={favorites.has(selected.id)} onClick={() => void run(async () => {const added = await setPersonalAnswerFavorite(userId, selected.id);showNotice(added ? text('Добавлено в избранное', 'Додано до обраного') : text('Убрано из избранного', 'Прибрано з обраного'))})}><Heart size={17} fill={favorites.has(selected.id) ? 'currentColor' : 'none'}/></button><button className="icon-button danger-soft" disabled={busy} aria-label={text('Удалить ответ', 'Видалити відповідь')} onClick={() => void remove()}><Trash2 size={17}/></button>
        </div></header>
        <label className="answer-folder-assignment">{text('Переместить в папку','Перемістити до теки')}<select aria-label={text('Папка текущего ответа','Тека поточної відповіді')} disabled={busy} value={folders.find(f=>f.answerIds.includes(selected.id))?.id??'none'} onChange={e=>{const folderId=e.target.value;void run(async()=>{await changeAnswerFolders(userId,(items,ids)=>{if(!ids.has(selected.id))throw Error(text('Ответ больше недоступен','Відповідь більше недоступна'));if(folderId!=='none'&&!items.some(f=>f.id===folderId))throw Error(text('Папка больше недоступна','Тека більше недоступна'));return items.map(f=>({...f,answerIds:f.id===folderId?[...f.answerIds.filter(id=>id!==selected.id),selected.id]:f.answerIds.filter(id=>id!==selected.id)}))});if(folderFilter!=='all')filter({folder:folderId});showNotice(text('Ответ перемещён','Відповідь переміщено'))})}}><option value="none">{text('Без папки','Без теки')}</option>{folders.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
        {book && <Link className="personal-answer-book" to={`/books/${encodeURIComponent(book.id)}${selected.page ? '?page=' + selected.page : ''}`}><BookOpen size={18}/><span>{ru ? book.titleRu : book.titleUk}<small>{book.author} · {book.year || '—'}</small></span><ArrowRight size={16}/></Link>}
        {selected.bookId && !book && <p className="personal-answer-hint">{text('Связанный учебник недоступен. Его можно заменить в редакторе.', 'Пов’язаний підручник недоступний. Його можна замінити в редакторі.')}</p>}
        <div className="personal-answer-navigation"><button className="icon-button" disabled={selectedIndex <= 0} aria-label={text('Предыдущий ответ', 'Попередня відповідь')} onClick={() => select(visible[selectedIndex - 1].id)}><ArrowLeft size={17}/></button><label>{text('Ответ', 'Відповідь')}<select aria-label={text('Перейти к ответу', 'Перейти до відповіді')} value={selected.id} onChange={e => select(e.target.value)}>{visible.map((a, i) => <option key={a.id} value={a.id}>{i + 1} / {visible.length} · № {a.exercise}</option>)}</select></label><button className="icon-button" disabled={selectedIndex === visible.length - 1} aria-label={text('Следующий ответ', 'Наступна відповідь')} onClick={() => select(visible[selectedIndex + 1].id)}><ArrowRight size={17}/></button><div className="personal-answer-zoom"><button className="icon-button" disabled={zoom <= 80} aria-label={text('Уменьшить текст', 'Зменшити текст')} onClick={() => setZoom(v => Math.max(80, v - 10))}><ZoomOut size={16}/></button><button className="text-link" title={text('Сбросить масштаб текста', 'Скинути масштаб тексту')} onClick={() => setZoom(100)}>{zoom}%</button><button className="icon-button" disabled={zoom >= 180} aria-label={text('Увеличить текст', 'Збільшити текст')} onClick={() => setZoom(v => Math.min(180, v + 10))}><ZoomIn size={16}/></button></div></div>
        <small className="personal-answer-hint">{text('← → — соседние ответы. Текст и формулы можно выделять.', '← → — сусідні відповіді. Текст і формули можна виділяти.')}</small>
        <div className="personal-answer-content" style={{fontSize: `${zoom / 100}em`}}>{selectedText.condition && <section><h3>{text('Условие', 'Умова')}</h3><p><MathText>{selectedText.condition}</MathText></p></section>}<button type="button" className="secondary-button personal-answer-reveal" disabled={busy} aria-expanded={revealed} onClick={revealSelected}>{revealed ? <EyeOff size={18}/> : <Eye size={18}/>} {revealed ? text('Скрыть решение', 'Приховати розв’язання') : text('Показать решение', 'Показати розв’язання')}</button>
        {revealed && <div className="personal-answer-revealed"><section className="personal-answer-final"><h3>{text('Ответ', 'Відповідь')}</h3><p><MathText>{selected.answer}</MathText></p></section>{selectedText.steps.length > 0 && <section><h3>{text('Шаги решения', 'Кроки розв’язання')}</h3><ol>{selectedText.steps.map((step, i) => <li key={i}><MathText>{step}</MathText></li>)}</ol></section>}{selectedText.explanation && <section><h3>{text('Пояснение', 'Пояснення')}</h3><p><MathText>{selectedText.explanation}</MathText></p></section>}{selected.note && <section className="personal-answer-note"><h3>{text('Личная заметка', 'Особиста нотатка')}</h3><p>{selected.note}</p></section>}</div>}</div>
        {revealed&&<AnswerAttachments userId={userId} ids={selected.attachmentIds??[]} language={language}/>}
      </> : <EmptyState title={text('Выбери ответ из списка', 'Обери відповідь зі списку')} detail={text('Ссылка может вести к удалённой записи или ответу вне выбранных фильтров.', 'Посилання може вести до видаленого запису або відповіді поза обраними фільтрами.')}/>}</article>
    </div>}
    {editing && <PersonalAnswerEditor key={userId+':'+(resuming?.id??(editing==='new'?'new':editing.id))} resume={resuming} userId={userId} language={resuming?.language??language} subjects={data.subjects} books={data.books} original={editing === 'new' ? undefined : editing} defaultSubject={subjectFilter === 'all' ? undefined : subjectFilter} defaultBook={bookFilter === 'all' || bookFilter === 'none' ? undefined : bookFilter} onClose={() => setEditing(null)} onSaved={answer => {setEditing(null);setQuery('');setParams(current => {const next = new URLSearchParams(current);next.set('answer', answer.id);next.set('subject', answer.subjectId);next.delete('book');next.delete('saved');next.delete('folder');return next});showNotice(text('Ответ сохранён', 'Відповідь збережено'))}}/>}
    {parsed && <PersonalAnswersImport userId={userId} parsed={parsed} subjects={data.subjects} books={data.books} language={language} onClose={() => setParsed(undefined)} onImported={result => {setParsed(undefined);showNotice(`${text('Добавлено', 'Додано')}: ${result.created} · ${text('Дублей пропущено', 'Дублікатів пропущено')}: ${result.duplicates}`);if (result.firstId) {setQuery('');setParams({answer: result.firstId})}}}/>} 
    <TransientNotice value={notice} language={language} onDismiss={() => showNotice('')}/>
  </section>
}
