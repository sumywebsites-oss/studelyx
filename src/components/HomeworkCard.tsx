import { SoftValue } from './SoftValue'
import { Link } from 'react-router-dom'
import { BookOpen, CalendarClock, Check, Circle, Clock3, ExternalLink, Paperclip, Pencil, Play } from 'lucide-react'
import { subjectName, useTranslation } from '../i18n'
import { homeworkCompleted, homeworkDeadline, homeworkOverdue, homeworkRemaining } from '../services/homeworkOverview'
import { HomeworkUrgencyPill } from './HomeworkUrgencyPill'
import { homeworkExcerpt, homeworkPages, homeworkSafeUrl, homeworkStatusText, homeworkTimeLabel, homeworkTitle } from '../services/homeworkModel'
import type { Book, Homework, HomeworkView, Subject } from '../types'
import './HomeworkWorkspace.css'
import './HomeworkPresentation.css'

export function HomeworkCard({item,subject,book,now,view,busy,onOpen,onEdit,onToggle,onStart,justSaved=false}:{justSaved?:boolean;item:Homework;subject?:Subject;book?:Book;now:Date;view:HomeworkView;busy:boolean;onOpen:()=>void;onEdit:()=>void;onToggle:()=>void;onStart:()=>void}) {
  const {language,t}=useTranslation(),ru=language==='ru',compact=view==='compact',expanded=view==='expanded'
  const completed=homeworkCompleted(item),overdue=homeworkOverdue(item,now),deadline=homeworkDeadline(item),excerpt=homeworkExcerpt(item,language),pages=homeworkPages(item)
  const links=(item.links??[]).filter(link=>homeworkSafeUrl(link.url))
  return <article data-homework-id={item.id} data-overdue={overdue} className={'hw-list-card '+(completed?'completed':'')+(justSaved?' hw-just-saved':'')}>
    <button className={'status-check status-'+(completed?'done':item.status)} disabled={busy} aria-label={completed?t('homework.pending'):t('homework.done')} title={homeworkTitle(item,language)} onClick={onToggle}>{completed?<Check size={15}/>:item.status==='progress'?<Clock3 size={15}/>:<Circle size={15}/>}</button>
    <button type="button" className="hw-open" onClick={onOpen}>
      <div className="hw-card-tags">
        <span className="subject-pill" style={{'--pill':subject?.color} as React.CSSProperties}>{subjectName(subject,language)}</span>
        {item.kind==='classwork'&&<span className="homework-kind-pill">{ru?'Классная работа':'Класна робота'}</span>}
        {item.origin==='microsoft-teams'&&<span className="teams-homework-pill">Teams</span>}
        <HomeworkUrgencyPill item={item} now={now} language={language}/>
        {!compact&&<span className="hw-status">{homeworkStatusText(item,language)}</span>}
      </div>
      <h3>{homeworkTitle(item,language)}</h3>
      {!compact&&excerpt&&<p className="hw-excerpt">{excerpt}</p>}
      <div className="hw-card-meta">
        {compact&&<span className="hw-status">{homeworkStatusText(item,language)}</span>}
        {!compact&&item.dueRule&&<span>{ru?'К следующему уроку':'До наступного уроку'}</span>}
        <span><CalendarClock size={14}/>{Number.isFinite(deadline)?new Date(deadline).toLocaleString(ru?'ru-RU':'uk-UA',{day:'numeric',month:'short',...(item.dueTime||item.externalDueDateTime?{hour:'2-digit',minute:'2-digit'}:{})}):(ru?'Без срока':'Без терміну')}</span>
        {!compact&&homeworkTimeLabel(item,now,language)&&<span><SoftValue value={homeworkTimeLabel(item,now,language)}/></span>}
        {!compact&&item.paragraphs&&<span>§ {item.paragraphs}</span>}
        {!compact&&pages&&<span>{ru?'Стр.':'Стор.'} {pages}</span>}
        {!compact&&item.exercise&&<span>{ru?'Упр.':'Впр.'} {item.exercise}</span>}
        {!compact&&item.attachments?.length>0&&<span><Paperclip size={13}/>{item.attachments.length}</span>}
        {item.debtDisposition==='hidden'&&<span>{ru?'Скрыто из долгов':'Приховано з боргів'}</span>}
      </div>
    </button>
    <button className="icon-button hw-edit" aria-label={ru?'Редактировать задание':'Редагувати завдання'} disabled={busy} onClick={onEdit}><Pencil size={15}/></button>
    {expanded&&<div className="hw-expanded-content">
      {(book||links.length>0||!!item.attachments?.length)&&<div className="hw-expanded-resources">
        {book&&<Link to={'/books/'+encodeURIComponent(book.id)+(item.page?'?page='+item.page:'')}><BookOpen size={16}/><span>{ru?book.titleRu:book.titleUk}</span></Link>}
        {links.slice(0,2).map(link=><a key={link.id} href={homeworkSafeUrl(link.url)} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/><span>{link.title||new URL(link.url).hostname}</span></a>)}
        {(links.length>2||!!item.attachments?.length)&&<button className="text-link" onClick={onOpen}>{ru?'Все материалы':'Усі матеріали'} · {links.length+(item.attachments?.length??0)}</button>}
      </div>}
      {item.personalNote&&<div className="hw-expanded-note"><small>{ru?'Моя заметка':'Моя нотатка'}</small><p>{item.personalNote}</p></div>}
      <footer><button className="secondary-button" onClick={onOpen}>{ru?'Полные подробности':'Повні подробиці'}</button>{homeworkRemaining(item)&&<button className="primary-button" disabled={busy} onClick={onStart}><Play size={14}/>{ru?'Начать выполнение':'Почати виконання'}</button>}</footer>
    </div>}
  </article>
}
