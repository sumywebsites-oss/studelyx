import { useLiveQuery } from 'dexie-react-hooks'
import { Award, MessageSquareText } from 'lucide-react'
import { useEffect, useState } from 'react'
import { db } from '../database/db'
import { reviewSummary, type LessonReview } from '../services/lessonReviewModel'
import { restoreLessonReview } from '../services/lessonReviews'
import { localDateKey } from '../services/schedule'
import { LessonReviewEditor, reviewLabel } from './LessonReviewPanel'
import { useNow } from '../hooks/useNow'
import type { Language } from '../types'
import './LessonReviews.css'

export function LessonReviewStatistics({ userId, language }: { userId: string; language: Language }) {
  const t=(ru:string,uk:string,en:string)=>reviewLabel(language,ru,uk,en)
  const [period,setPeriod]=useState(30),[subject,setSubject]=useState(''),[page,setPage]=useState(1),[removed,setRemoved]=useState(false)
  const [editing,setEditing]=useState<LessonReview>(),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const rows=useLiveQuery(()=>db.lessonReviews.where('userId').equals(userId).toArray(),[userId])
  const now=useNow(), today=localDateKey(now), since=new Date(today+'T12:00:00');since.setDate(since.getDate()-period+1)
  const start=period?localDateKey(since):'0000-01-01', data=reviewSummary(rows??[],start,today,subject)
  const allSubjects=[...new Map((rows??[]).map(r=>[r.subjectId,r.subjectName])).entries()]
  const visible=removed?(rows??[]).filter(r=>r.deletedAt&&r.date>=start&&r.date<=today&&(!subject||r.subjectId===subject)).toSorted((a,b)=>b.date.localeCompare(a.date)):data.rows
  const pages=Math.max(1,Math.ceil(visible.length/10))
  const pageRows=visible.slice((page-1)*10,page*10)
  // Another window may remove/reorder the row. Keep its unsaved draft on screen.
  const displayed=editing&&!pageRows.some(row=>row.id===editing.id)?[editing,...pageRows]:pageRows
  useEffect(()=>{setPage(1);setEditing(undefined)},[userId,period,subject,removed])
  useEffect(()=>{setPage(p=>Math.min(p,pages))},[pages])
  const restore=async(row:LessonReview)=>{
    if(busy)return
    setBusy(true);setError('')
    try{await restoreLessonReview(userId,row.id,row.revision)}catch(reason){setError(reason instanceof Error?reason.message:String(reason))}finally{setBusy(false)}
  }
  return <section className="card lesson-review-statistics">
    <header><div><h2>{t('Итоги уроков','Підсумки уроків','Lesson reviews')}</h2><p>{t('Участие на уроках — твои записи, а не оценки учителя.','Участь на уроках — твої записи, не оцінки вчителя.','Your participation records, not teacher grades.')}</p></div>
      <div className="lesson-review-filters"><select disabled={!!editing} aria-label={t('Период итогов','Період підсумків','Review period')} value={period} onChange={e=>setPeriod(Number(e.target.value))}><option value={7}>7 {t('дней','днів','days')}</option><option value={30}>30 {t('дней','днів','days')}</option><option value={0}>{t('Всё время','Увесь час','All time')}</option></select>
      <select disabled={!!editing} aria-label={t('Предмет итогов','Предмет підсумків','Review subject')} value={subject} onChange={e=>setSubject(e.target.value)}><option value="">{t('Все предметы','Усі предмети','All subjects')}</option>{allSubjects.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select>
      <button type="button" className="secondary-button" disabled={!!editing} aria-pressed={removed} onClick={()=>setRemoved(!removed)}>{removed?t('К итогам','До підсумків','Back to reviews'):t('Удалённые','Видалені','Removed')}</button></div>
    </header>
    {!removed&&<><div className="lesson-review-stat-kpis"><span><MessageSquareText size={17}/><b>{data.answersRecorded?data.answers:'—'}</b>{t('ответов','відповідей','answers')}</span><span><Award size={17}/><b>{data.praiseRecorded?data.praise:'—'}</b>{t('похвал','похвал','praise')}</span><small>{data.rows.length} {t('записей','записів','records')}</small></div>
    <p className="lesson-review-coverage">{t('Указаны ответы в','Вказано відповіді у','Answers recorded in')} {data.answersRecorded}/{data.rows.length}; {t('похвала в','похвалу у','praise in')} {data.praiseRecorded}/{data.rows.length}. {t('Пустые поля не считаются нулём.','Порожні поля не вважаються нулем.','Blank fields are not zero.')}</p>
    <div className="lesson-review-subjects">{data.subjects.map(item=><button type="button" disabled={!!editing} onClick={()=>setSubject(item.id)} key={item.id}><strong>{item.name}</strong><span>{item.answersRecorded?item.answers:'—'} {t('ответов','відповідей','answers')} · {item.praiseRecorded?item.praise:'—'} {t('похвал','похвал','praise')}</span></button>)}</div></>}
    {!rows&&<p role="status">{t('Загрузка…','Завантаження…','Loading…')}</p>}
    {rows&&!visible.length&&<p className="lesson-review-empty">{t('За выбранный период записей нет.','За обраний період записів немає.','No records in this period.')}</p>}
    {error&&<p role="alert">{error}</p>}
    <div className="lesson-review-history">{displayed.map(row=><article key={row.id}>
      <div className="lesson-review-history-head"><div><strong>{row.subjectName}</strong><small>{row.date} · № {row.lessonNumber} · {row.startTime}–{row.endTime}{row.teacher?' · '+row.teacher:''}</small></div>{removed?<button type="button" className="secondary-button" disabled={busy} onClick={()=>void restore(row)}>{t('Восстановить','Відновити','Restore')}</button>:editing?.id!==row.id&&<button type="button" className="secondary-button" disabled={!!editing} onClick={()=>setEditing(structuredClone(row))}>{t('Изменить','Змінити','Edit')}</button>}</div>
      {editing?.id===row.id?<LessonReviewEditor target={editing} record={editing} language={language} onClose={()=>setEditing(undefined)}/>:<><p className="lesson-review-coverage">{t('Ответов','Відповідей','Answers')}: {row.answers??'—'} · {t('Похвал','Похвал','Praise')}: {row.praise??'—'}</p>{row.note&&<p className="lesson-review-history-note">{row.note}</p>}</>}
    </article>)}</div>
    {pages>1&&<nav className="lesson-review-pagination" aria-label="Review pages"><button type="button" className="secondary-button" disabled={page===1||!!editing} onClick={()=>setPage(page-1)}>←</button><span>{page} / {pages}</span><button type="button" className="secondary-button" disabled={page===pages||!!editing} onClick={()=>setPage(page+1)}>→</button></nav>}
  </section>
}
