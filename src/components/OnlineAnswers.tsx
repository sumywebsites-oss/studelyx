import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ArrowRight, BookOpen, Check, Copy, ExternalLink, Link2, Maximize2, Minus, Move, Plus, RotateCcw, Search, Trash2, ZoomIn } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { db } from '../database/db'
import { subjectName } from '../i18n'
import { bookCoverSource } from '../services/bookCovers'
import { answerImageUrl, connectGdzBook, exerciseGroupsForBook, syncDefaultGdzBooksForUser } from '../services/externalSources'
import { gdzDisplayTitle, gdzLibrary } from '../services/gdzLibrary'
import { isGdzCatalogPlaceholder } from '../data/gdzCatalog'
import { gdzHost } from '../data/gdzEditions'
import { useAppStore } from '../store/useAppStore'
import { requireParentalFeature } from '../services/parentalControl'
import type { Book, GdzBook, Language, Subject } from '../types'
import { EmptyState } from './EmptyState'
import { Modal } from './Modal'
import { ParentalGate } from './ParentalControls'
import { moveToTrash } from '../services/trash'
import './GdzLibrary.css'
import {ExternalStudyViewer} from './ExternalStudyViewer'

export function OnlineAnswers({ userId, language, subjects, books }: { userId: string; language: Language; subjects: Subject[]; books: Book[] }) {
  return <ParentalGate userId={userId} feature="onlineAnswers" ru={language === 'ru'}><OnlineAnswersContent key={userId} userId={userId} language={language} subjects={subjects} books={books} /></ParentalGate>
}
function OnlineAnswersContent({ userId, language, subjects, books }: { userId: string; language: Language; subjects: Subject[]; books: Book[] }) {
  const ru=language==='ru',[params,setParams]=useSearchParams(),selectedId=params.get('gdz')??''
  const setSelectedId=(id:string)=>setParams(previous=>{const next=new URLSearchParams(previous);next.set('tab','online');if(id)next.set('gdz',id);else next.delete('gdz');return next},{replace:true})
  const data=useLiveQuery(async()=>({sources:await db.gdzSources.where('userId').equals(userId).toArray(),connected:await db.gdzBooks.where('userId').equals(userId).toArray()}),[userId])
  const [selectedSubjectId,setSelectedSubjectId]=useState('all'),[bookQuery,setBookQuery]=useState(''),[query,setQuery]=useState('')
  const [page,setPage]=useState(1),[open,setOpen]=useState(false),[error,setError]=useState(''),[catalogError,setCatalogError]=useState(''),[busy,setBusy]=useState(false),pending=useRef(false)
  const [imageFailed,setImageFailed]=useState(false),[exercise,setExercise]=useState<{label:string;imageUrl:string}|null>(null)
  const sources=data?.sources??[],enabledSources=sources.filter(source=>source.enabled&&gdzHost(source.baseUrl))
  const library=useMemo(()=>gdzLibrary(userId,data?.connected??[],data?.sources??[],books).filter(group=>subjects.some(s=>s.id===group.subjectId)).sort((a,b)=>subjectName(subjects.find(s=>s.id===a.subjectId),language).localeCompare(subjectName(subjects.find(s=>s.id===b.subjectId),language))||a.kind.localeCompare(b.kind)||a.key.localeCompare(b.key)),[userId,data,books,subjects,language])
  const filtered=library.filter(group=>(selectedSubjectId==='all'||group.subjectId===selectedSubjectId)&&(!bookQuery.trim()||group.variants.some(item=>(item.title+' '+item.author+' '+subjectName(subjects.find(s=>s.id===group.subjectId),language)).toLocaleLowerCase().includes(bookQuery.trim().toLocaleLowerCase()))))
  const selectedGroup=selectedId?filtered.find(group=>group.variants.some(item=>item.id===selectedId)):filtered[0]
  const selected=selectedGroup?.variants.find(item=>item.id===selectedId)??selectedGroup?.variants[0]
  const selectedSource=sources.find(source=>source.id===selected?.sourceId)
  const selectedTitle=selected?gdzDisplayTitle(selected,books,sources,language):''
  const catalogOnly=selected?isGdzCatalogPlaceholder(selected,sources):false
  const groups=useMemo(()=>selected?exerciseGroupsForBook(selected):[],[selected])
  const entries=useMemo(()=>groups.flatMap(group=>group.entries),[groups]),exerciseIndex=entries.findIndex(entry=>entry.imageUrl===(exercise?.imageUrl??entries[0]?.imageUrl))
  const mode=selected?.displayMode??(groups.length?'exercises':selected?.imageBaseUrl?'pages':'external')
  const maxPages=Number.isFinite(selected?.pageCount)?Math.min(2000,Math.max(0,Math.floor(selected!.pageCount!))):0
  const pages=useMemo(()=>Array.from({length:maxPages},(_,i)=>i+1).filter(value=>!query.trim()||String(value).includes(query.trim())),[maxPages,query])
  const filteredGroups=groups.map(group=>({...group,entries:group.entries.filter(entry=>entry.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))})).filter(group=>group.entries.length)
  const imageUrl=mode==='exercises'?exercise?.imageUrl??entries[0]?.imageUrl:selected?answerImageUrl(selected,page):undefined
  const copy={open:ru?'Открыть источник':'Відкрити джерело',connect:ru?'Добавить ссылку':'Додати посилання',failed:ru?'Не удалось загрузить изображение. Можно открыть источник.':'Не вдалося завантажити зображення. Можна відкрити джерело.',page:ru?'Страница':'Сторінка',preview:ru?'Ответ':'Відповідь'}
  const bookStamp=books.map(b=>[b.id,b.subjectId,b.author,b.year,b.grade].join('|')).join(';'),sourceStamp=sources.map(s=>[s.id,s.enabled,s.baseUrl,s.catalogUrl].join('|')).join(';')
  useEffect(()=>{let stopped=false;void syncDefaultGdzBooksForUser(userId).then(()=>{if(!stopped)setCatalogError('')}).catch(reason=>{if(!stopped)setCatalogError(reason instanceof Error?reason.message:String(reason))});return()=>{stopped=true}},[userId,bookStamp,sourceStamp])
  useEffect(()=>{setPage(1);setExercise(null);setImageFailed(false);setQuery('')},[selected?.id])
  useEffect(()=>{setImageFailed(false)},[imageUrl])
  const changeBook=(id:string)=>{setSelectedId(id);setError('')}
  const rememberView=async(detail:string)=>{
    if(!selected||useAppStore.getState().userId!==userId)return
    try{requireParentalFeature(userId,'onlineAnswers');await db.history.add({id:crypto.randomUUID(),userId,type:'answer',entityId:selected.id,title:selectedTitle,detail,createdAt:new Date().toISOString()})}
    catch{setError(ru?'Ответ открыт, но историю просмотра сохранить не удалось.':'Відповідь відкрито, але історію перегляду зберегти не вдалося.')}
  }
  const selectPage=async(next:number)=>{
    if(!selected)return
    const safe=Math.max(1,Math.min(maxPages||1,next));setPage(safe)
    await rememberView(copy.page+' '+safe)
  }
  const selectExercise=async(entry:{label:string;imageUrl:string})=>{
    if(!selected)return
    setExercise(entry)
    await rememberView(entry.label)
  }
  const disconnect=async()=>{
    if(!selected||selected.catalogEntry||pending.current||!confirm(ru?'Перенести эту привязку в корзину?':'Перенести цю прив’язку до кошика?'))return
    pending.current=true;setBusy(true);setError('')
    try{await moveToTrash(userId,'gdzBooks',[selected.id],selected.title,language);await syncDefaultGdzBooksForUser(userId);setSelectedId('')}catch(reason){setError(reason instanceof Error?reason.message:String(reason))}finally{pending.current=false;setBusy(false)}
  }
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();if(pending.current)return
    const formElement=event.currentTarget,form=new FormData(formElement);pending.current=true;setBusy(true);setError('')
    try{
      const kind=String(form.get('resourceKind')),record=await connectGdzBook({userId,sourceId:String(form.get('sourceId'))||undefined,sourceUrl:String(form.get('sourceUrl')),subjectId:String(form.get('subjectId')),bookId:String(form.get('bookId'))||undefined,title:String(form.get('title')),author:String(form.get('author')),pageCount:Number(form.get('pageCount'))||undefined,displayMode:form.get('displayMode')==='external'?'external':undefined,resourceKind:kind==='auto'?undefined:kind as GdzBook['resourceKind']})
      setSelectedSubjectId('all');setBookQuery('');changeBook(record.id);setOpen(false);formElement.reset()
    }catch(reason){setError(reason instanceof Error?reason.message:String(reason))}finally{pending.current=false;setBusy(false)}
  }
  if(!data)return <p role="status">{ru?'Загружаем ГДЗ…':'Завантажуємо ГДЗ…'}</p>
  return <div className="online-answers gdz-library">
    <section className="gdz-library-heading card"><BookOpen size={25}/><div><span className="eyebrow">ГДЗ</span><h2>{ru?'Ваши учебники и рабочие тетради':'Ваші підручники та зошити'}</h2><p>{ru?'Выберите пособие. Доступные источники находятся внутри его карточки.':'Оберіть посібник. Доступні джерела містяться всередині його картки.'}</p></div><div className="gdz-library-actions"><Link className="secondary-button" to="/settings?section=sources">{ru?'Источники':'Джерела'}</Link><button className="primary-button" onClick={()=>{setError('');setOpen(true)}}><Plus size={16}/>{copy.connect}</button></div></section>
    {catalogError&&<p className="hw-error" role="alert">{catalogError}</p>}
    {!open&&error&&<p className="hw-error" role="alert">{error}</p>}
    {!enabledSources.length?<EmptyState title={ru?'Источники выключены':'Джерела вимкнені'} detail={ru?'Включите нужный источник в настройках. Ваши ссылки сохранены.':'Увімкніть потрібне джерело в налаштуваннях. Ваші посилання збережені.'}/>:<div className="online-answer-layout">
      <aside className="online-book-sidebar card">
        <header className="gdz-sidebar-heading"><strong>{ru?'Пособия':'Посібники'}</strong><span>{library.length}</span></header>
        <label className="inline-search online-book-search"><Search size={15}/><input aria-label={ru?'Найти ГДЗ':'Знайти ГДЗ'} value={bookQuery} onChange={e=>{setBookQuery(e.target.value);setSelectedId('')}} placeholder={ru?'Книга или автор':'Книжка або автор'}/></label>
        <label className="online-subject-filter"><span>{ru?'Предмет':'Предмет'}</span><select aria-label={ru?'Предмет ГДЗ':'Предмет ГДЗ'} value={selectedSubjectId} onChange={e=>{setSelectedSubjectId(e.target.value);setSelectedId('')}}><option value="all">{ru?'Все предметы':'Усі предмети'}</option>{subjects.filter(subject=>library.some(group=>group.subjectId===subject.id)).map(subject=><option key={subject.id} value={subject.id}>{subjectName(subject,language)}</option>)}</select></label>
        <div className="online-book-list">{filtered.map(group=>{const primary=group.variants[0],book=books.find(b=>b.id===group.bookId),cover=book&&group.kind==='textbook'?bookCoverSource(book):undefined,exact=group.variants.some(item=>!isGdzCatalogPlaceholder(item,sources));return <button type="button" data-gdz-group={group.key} data-kind={group.kind} key={group.key} className={selectedGroup?.key===group.key?'active':''} aria-pressed={selectedGroup?.key===group.key} onClick={()=>changeBook(primary.id)}><span className={cover?'has-cover':''}>{cover?<img src={cover} alt="" loading="lazy"/>:<BookOpen size={18}/>}</span><div><strong>{gdzDisplayTitle(primary,books,sources,language)}</strong><small>{group.kind==='workbook'?(ru?'Зошит / Workbook':'Зошит / Workbook'):(ru?'Учебник':'Підручник')} · {exact?(ru?'Ссылка на издание':'Посилання на видання'):(ru?'Поиск в каталоге':'Пошук у каталозі')}</small></div></button>})}</div>
        {!filtered.length&&<p className="online-book-empty">{ru?'Пособий по этому запросу нет':'Посібників за цим запитом немає'}</p>}
      </aside>
      {selected?<section className="online-answer-workspace card" data-gdz-selected={selected.id}>
        <header><div><span className="eyebrow">{subjectName(subjects.find(s=>s.id===selected.subjectId),language)}</span><h2>{selectedTitle}</h2><p>{selectedGroup?.kind==='workbook'?'Workbook / Зошит':(ru?'Учебник':'Підручник')}{selected.author?' · '+selected.author:''}</p></div><div className="online-workspace-actions"><a className="secondary-button" href={selected.sourceUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/>{catalogOnly?(ru?'Найти в каталоге':'Знайти в каталозі'):copy.open}</a>{!selected.catalogEntry&&<button className="icon-button danger-soft" disabled={busy} onClick={()=>void disconnect()} aria-label={ru?'Отключить ссылку':'Відключити посилання'}><Trash2 size={16}/></button>}</div></header>
        <div className="gdz-source-choice"><label>{ru?'Источник для этого пособия':'Джерело для цього посібника'}<select aria-label={ru?'Источник ГДЗ':'Джерело ГДЗ'} value={selected.id} onChange={e=>changeBook(e.currentTarget.value)}>{selectedGroup?.variants.map(item=><option key={item.id} value={item.id}>{sources.find(s=>s.id===item.sourceId)?.name??gdzHost(item.sourceUrl)} · {isGdzCatalogPlaceholder(item,sources)?(ru?'каталог':'каталог'):(ru?'точная ссылка':'точне посилання')}</option>)}</select></label><small>{selectedSource?.name} · {gdzHost(selected.sourceUrl)}</small></div>
        {mode==='exercises'&&groups.length?<div className="answer-source-grid exercise-source-grid"><aside><label className="inline-search"><Search size={15}/><input aria-label={ru?'Найти упражнение':'Знайти вправу'} value={query} onChange={e=>setQuery(e.target.value)} placeholder={ru?'Номер упражнения':'Номер вправи'}/></label><div className="exercise-groups">{filteredGroups.map(group=><section key={group.title}><h3>{group.title}</h3>{group.entries.map(entry=><button className={(exercise?.imageUrl??entries[0]?.imageUrl)===entry.imageUrl?'active':''} onClick={()=>void selectExercise(entry)} key={entry.imageUrl}>{entry.label}</button>)}</section>)}</div></aside><AnswerImage imageUrl={imageUrl} imageFailed={imageFailed} setImageFailed={setImageFailed} title={copy.preview+' · '+(exercise?.label??entries[0]?.label??'')} fallback={copy.failed} open={copy.open} sourceUrl={selected.sourceUrl} language={language} onPrevious={exerciseIndex>0?()=>void selectExercise(entries[exerciseIndex-1]):undefined} onNext={exerciseIndex>=0&&exerciseIndex<entries.length-1?()=>void selectExercise(entries[exerciseIndex+1]):undefined}/></div>
        :mode==='pages'&&imageUrl?<div className="answer-source-grid"><aside><label className="inline-search"><Search size={15}/><input aria-label={copy.page} value={query} onChange={e=>setQuery(e.target.value)} inputMode="numeric" placeholder={copy.page}/></label><div className="source-page-grid">{pages.map(value=><button className={value===page?'active':''} onClick={()=>void selectPage(value)} key={value}>{value}</button>)}</div></aside><AnswerImage imageUrl={imageUrl} imageFailed={imageFailed} setImageFailed={setImageFailed} title={copy.page+' '+page} fallback={copy.failed} open={copy.open} sourceUrl={selected.sourceUrl} language={language} onPrevious={page>1?()=>void selectPage(page-1):undefined} onNext={page<maxPages?()=>void selectPage(page+1):undefined}/></div>
        :<ExternalStudyViewer key={selected.id} url={selected.sourceUrl} title={selectedTitle} language={language}/>}
      </section>:<EmptyState title={selectedId?(ru?'Эта привязка недоступна':'Ця прив’язка недоступна'):(ru?'Выберите пособие':'Оберіть посібник')} detail={selectedId?(ru?'Источник может быть выключен, ссылка удалена или принадлежать другому профилю. Другое издание не подставлено.':'Джерело може бути вимкнене, посилання видалене або належати іншому профілю. Інше видання не підставлено.'):''} action={<button className="secondary-button" onClick={()=>{setSelectedSubjectId('all');setBookQuery('');setSelectedId('')}}>{ru?'Показать все':'Показати всі'}</button>}/>}
    </div>}
    <Modal open={open} onClose={()=>{if(!busy){setOpen(false);setError('')}}} title={copy.connect} wide><form className="form-grid" onSubmit={submit}>
      <label><span>{ru?'Источник':'Джерело'}</span><select name="sourceId" disabled={busy}><option value="">{ru?'Определить по адресу':'Визначити за адресою'}</option>{enabledSources.map(source=><option value={source.id} key={source.id}>{source.name}</option>)}</select></label>
      <label><span>{ru?'Тип пособия':'Тип посібника'}</span><select name="resourceKind" disabled={busy}><option value="auto">{ru?'Определить по адресу':'Визначити за адресою'}</option><option value="textbook">{ru?'Учебник':'Підручник'}</option><option value="workbook">Workbook / Зошит</option></select></label>
      <label className="span-2"><span>{ru?'Точная ссылка ГДЗ':'Точне посилання ГДЗ'}</span><input name="sourceUrl" type="url" required disabled={busy} placeholder="https://…"/></label>
      <label><span>{ru?'Название':'Назва'}</span><input name="title" disabled={busy}/></label><label><span>{ru?'Автор':'Автор'}</span><input name="author" disabled={busy}/></label>
      <label><span>{ru?'Предмет':'Предмет'}</span><select name="subjectId" required disabled={busy}>{subjects.map(subject=><option value={subject.id} key={subject.id}>{subjectName(subject,language)}</option>)}</select></label>
      <label><span>{ru?'Связать с учебником':'Пов’язати з підручником'}</span><select name="bookId" disabled={busy}><option value="">{ru?'Не связывать':'Не пов’язувати'}</option>{books.map(book=><option value={book.id} key={book.id}>{ru?book.titleRu:book.titleUk}</option>)}</select></label>
      <label><span>{ru?'Просмотр':'Перегляд'}</span><select name="displayMode" disabled={busy}><option value="auto">{ru?'Определить автоматически':'Визначити автоматично'}</option><option value="external">{ru?'Открывать сайт':'Відкривати сайт'}</option></select></label>
      <label><span>{ru?'Число страниц, если известно':'Кількість сторінок, якщо відома'}</span><input name="pageCount" type="number" min="1" max="2000" disabled={busy}/></label>
      {error&&<p className="form-error span-2" role="alert">{error}</p>}<div className="form-actions span-2"><button type="button" className="secondary-button" disabled={busy} onClick={()=>setOpen(false)}>{ru?'Отменить':'Скасувати'}</button><button className="primary-button" disabled={busy}><Link2 size={16}/>{busy?(ru?'Сохранение…':'Збереження…'):copy.connect}</button></div>
    </form></Modal>
  </div>
}

interface AnswerImageProps {
  imageUrl?: string
  imageFailed: boolean
  setImageFailed: (failed: boolean) => void
  title: string
  imageAlt?: string
  fallback: string
  open: string
  sourceUrl?: string
  language: Language
  availableText?: string
  onPrevious?: () => void
  onNext?: () => void
}

function AnswerImage({ imageUrl, imageFailed, setImageFailed, title, imageAlt = title, fallback, open, sourceUrl, language, availableText, onPrevious, onNext }: AnswerImageProps) {
  const [fullscreen, setFullscreen] = useState(false)
  const [zoom, setZoom] = useState(100)
  const [panning, setPanning] = useState(false)
  const [copied, setCopied] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const panRef = useRef({ active: false, pointerId: -1, x: 0, y: 0, left: 0, top: 0 })
  const copy = language === 'ru'
    ? { previous: 'Предыдущий ответ', next: 'Следующий ответ', zoomOut: 'Уменьшить', zoomIn: 'Увеличить', reset: 'Сбросить масштаб', pan: 'При увеличении перетаскивайте изображение мышью', copy: 'Скопировать текст', copied: 'Скопировано' }
    : { previous: 'Попередня відповідь', next: 'Наступна відповідь', zoomOut: 'Зменшити', zoomIn: 'Збільшити', reset: 'Скинути масштаб', pan: 'Після збільшення перетягуйте зображення мишею', copy: 'Скопіювати текст', copied: 'Скопійовано' }

  const setImageZoom = useCallback((next: number) => setZoom(Math.max(50, Math.min(400, Math.round(next)))), [])
  const close = useCallback(() => {
    setFullscreen(false)
    setImageZoom(100)
    setPanning(false)
    panRef.current.active = false
  }, [setImageZoom])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage || zoom > 100) return
    stage.scrollTo({ left: 0, top: 0, behavior: 'smooth' })
  }, [zoom])
  useEffect(() => {
    const stage = stageRef.current
    if (stage) stage.scrollTo({ left: 0, top: 0 })
    setPanning(false)
    panRef.current.active = false
  }, [imageUrl])
  useEffect(() => {
    if (!fullscreen) return
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.matches('input, textarea, select') || target?.isContentEditable) return
      if (event.key === 'ArrowLeft' && onPrevious) { event.preventDefault(); onPrevious() }
      else if (event.key === 'ArrowRight' && onNext) { event.preventDefault(); onNext() }
      else if (event.key === '+' || event.key === '=') { event.preventDefault(); setImageZoom(zoom + 10) }
      else if (event.key === '-') { event.preventDefault(); setImageZoom(zoom - 10) }
      else if (event.key === '0') { event.preventDefault(); setImageZoom(100) }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [fullscreen, onNext, onPrevious, setImageZoom, zoom])

  const startPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (zoom <= 100 || event.pointerType !== 'mouse' || event.button !== 0) return
    panRef.current = { active: true, pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: event.currentTarget.scrollLeft, top: event.currentTarget.scrollTop }
    event.currentTarget.setPointerCapture(event.pointerId)
    setPanning(true)
    event.preventDefault()
  }
  const movePan = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pan = panRef.current
    if (!pan.active || pan.pointerId !== event.pointerId) return
    event.currentTarget.scrollLeft = pan.left - (event.clientX - pan.x)
    event.currentTarget.scrollTop = pan.top - (event.clientY - pan.y)
  }
  const stopPan = (event?: ReactPointerEvent<HTMLDivElement>) => {
    if (!panRef.current.active) return
    panRef.current.active = false
    if (event?.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    setPanning(false)
  }
  const zoomWithWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey) return
    event.preventDefault()
    setImageZoom(zoom - event.deltaY * 0.18)
  }
  const copyAvailableText = async () => {
    if (!availableText?.trim()) return
    try {
      await navigator.clipboard.writeText(availableText.trim())
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch { setCopied(false) }
  }

  return <>
    <div className="source-answer-preview">
      <div className="source-preview-title exercise-preview-title">
        <button type="button" onClick={onPrevious} disabled={!onPrevious} aria-label={copy.previous}><ArrowLeft size={16} /></button>
        <strong>{title}</strong>
        <div className="answer-preview-actions">
          <button type="button" onClick={onNext} disabled={!onNext} aria-label={copy.next}><ArrowRight size={16} /></button>
          {imageUrl && !imageFailed && <button className="icon-button" type="button" onClick={() => setFullscreen(true)} title={open} aria-label={open}><Maximize2 size={16} /></button>}
        </div>
      </div>
      {imageFailed || !imageUrl
        ? <EmptyState title={fallback} action={<a className="primary-button" href={sourceUrl} target="_blank" rel="noreferrer">{open}<ExternalLink size={15} /></a>} />
        : <button type="button" className="answer-image-open" onClick={() => setFullscreen(true)}><img key={imageUrl} src={imageUrl} alt={imageAlt} loading="lazy" referrerPolicy="no-referrer" onError={() => setImageFailed(true)} /></button>}
    </div>
    <Modal open={fullscreen} onClose={close} title={title} wide className="answer-image-modal">
      <div className="answer-image-toolbar">
        <div className="answer-image-page-actions">
          <button type="button" onClick={onPrevious} disabled={!onPrevious} aria-label={copy.previous}><ArrowLeft size={16} /></button>
          <button type="button" onClick={onNext} disabled={!onNext} aria-label={copy.next}><ArrowRight size={16} /></button>
        </div>
        <button type="button" onClick={() => setImageZoom(zoom - 10)} disabled={zoom <= 50} aria-label={copy.zoomOut}><Minus size={16} /></button>
        <input aria-label={language === 'ru' ? 'Масштаб изображения' : 'Масштаб зображення'} type="range" min="50" max="400" step="1" value={zoom} onChange={(event) => setImageZoom(Number(event.target.value))} />
        <strong>{zoom}%</strong>
        <button type="button" onClick={() => setImageZoom(zoom + 10)} disabled={zoom >= 400} aria-label={copy.zoomIn}><ZoomIn size={16} /></button>
        <button type="button" onClick={() => setImageZoom(100)} disabled={zoom === 100} aria-label={copy.reset}><RotateCcw size={16} /></button>
        {availableText?.trim() && <button type="button" className="answer-copy-text" onClick={() => void copyAvailableText()} aria-label={copy.copy}>{copied ? <Check size={16} /> : <Copy size={16} />}<span>{copied ? copy.copied : copy.copy}</span></button>}
      </div>
      <div className="answer-image-pan-hint"><Move size={14} />{copy.pan}</div>
      <div ref={stageRef} className={`answer-image-zoom-stage${zoom > 100 ? ' is-zoomed' : ''}${panning ? ' is-panning' : ''}`} onWheel={zoomWithWheel} onPointerDown={startPan} onPointerMove={movePan} onPointerUp={stopPan} onPointerCancel={stopPan}>
        {imageUrl && <img src={imageUrl} alt={imageAlt} draggable={false} style={{ width: `${zoom}%` }} />}
      </div>
    </Modal>
  </>
}
