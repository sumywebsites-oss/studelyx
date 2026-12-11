import {markManualScheduleLessonOpen} from '../services/lessonAutoOpen'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpen, CheckCircle2, Clock3, ExternalLink, FileText, MapPin, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Modal } from './Modal'
import { db } from '../database/db'
import { subjectName, useTranslation } from '../i18n'
import { safeScheduleUrl } from '../services/scheduleModel'
import { filterHomework, homeworkDeadline } from '../services/homeworkOverview'
import type { LessonMaterial, ResolvedLesson, ScheduleLesson } from '../types'
import './ScheduleDialogs.css'
import { LessonReviewPanel } from './LessonReviewPanel'
import { LessonActualTiming } from './LessonActualTiming'
import {localDateKey} from '../services/schedule'

export function LessonDetailsContent({ lesson, onClose, inline = false }: { lesson?: ScheduleLesson | ResolvedLesson; onClose?: () => void; inline?: boolean }) {
  const { language } = useTranslation()
  const data = useLiveQuery(async () => {
    if (!lesson) return undefined
    const [settings, books, homework, subject, periods, files] = await Promise.all([db.settings.where('userId').equals(lesson.userId).first(), db.books.where('userId').equals(lesson.userId).toArray(), db.homework.where('userId').equals(lesson.userId).toArray(), db.subjects.get(lesson.subjectId), db.bellPeriods.where('userId').equals(lesson.userId).toArray(), db.files.where('userId').equals(lesson.userId).primaryKeys()])
    const period=periods.find(p=>p.templateId===settings?.activeBellScheduleId&&p.lessonNumber===lesson.lessonNumber)??periods.find(p=>p.id===lesson.bellPeriodId)
    return {settings,books,subject,files,period,homework:filterHomework(homework.filter(h=>h.subjectId===lesson.subjectId),'active',new Date())}
  }, [lesson?.userId,lesson?.id,lesson?.subjectId,lesson?.lessonNumber,lesson?.bellPeriodId])
  if (lesson && !data) return <div className="lesson-details-body" role="status">Завантаження матеріалів…</div>
  const materials=lesson?[...(lesson.replaceSubjectMaterials?[]:data?.settings?.subjectMaterials?.[lesson.subjectId]??[]),...(lesson.materials??[])]:[]
  const time=lesson&&'startTime' in lesson?lesson:data?.period
  return lesson && <div className={`lesson-details-body${inline ? " is-inline" : ""}`}>
      {!inline && <div className="lesson-details-overview">
        <div className="lesson-detail-time"><Clock3 size={19}/><strong>{time?`${time.startTime}–${time.endTime}`:'Час не налаштовано'}</strong><span>Урок № {lesson.lessonNumber}</span></div>
        <div className="lesson-detail-person"><UserRound size={17}/><span>{lesson.teacher||'Вчителя не вказано'}</span></div>
        {lesson.classroom&&<div className="lesson-detail-person"><MapPin size={17}/><span>Кабінет {lesson.classroom}</span></div>}
        {'plannedStartTime' in lesson&&lesson.plannedStartTime&&<small>За планом: {lesson.plannedStartTime}–{lesson.plannedEndTime}</small>}
        {safeScheduleUrl(lesson.onlineUrl)&&<a className="primary-button" onClick={()=>markManualScheduleLessonOpen(lesson)} href={lesson.onlineUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/>Приєднатися до уроку</a>}
      </div>}
      {lesson.note&&<p className="lesson-detail-note">{lesson.note}</p>}
      {'occurrenceDate' in lesson&&lesson.occurrenceDate===localDateKey(new Date())&&<LessonActualTiming lesson={lesson as ResolvedLesson}/>}
      <section className="lesson-details-section"><h3><BookOpen size={18}/>Матеріали до уроку <span>{materials.length}</span></h3>
        {materials.length?materials.map((m,index)=>{
          const book=data?.books.find(b=>b.id===m.bookId)
          const content=<><BookOpen size={20}/><span><strong>{m.title||book?.titleUk||'Матеріал'}</strong><small>{m.page?`Сторінка ${m.page} · `:''}{book?(book.fileId&&data?.files.includes(book.fileId)?'Збережено на пристрої':'Файл ще не завантажено'):'Зовнішнє посилання'}</small></span><ExternalLink size={15}/></>
          return book?<Link className="lesson-material-card" key={m.id+'-'+index} onClick={onClose} to={`/books/${encodeURIComponent(book.id)}${m.page?`?page=${m.page}`:''}`}>{content}</Link>:safeScheduleUrl(m.url??'')?<a className="lesson-material-card" key={m.id+'-'+index} href={m.url} target="_blank" rel="noopener noreferrer">{content}</a>:<div className="lesson-material-card" key={m.id+'-'+index}><FileText size={20}/><span>{m.title}<small>Файл не прив’язано</small></span></div>
        }):<div className="lesson-section-empty"><BookOpen size={21}/><p>Матеріалів ще немає.<small>Додай книжку або посилання через олівець біля предмета.</small></p></div>}
      </section>
      <section className="lesson-details-section"><h3><CheckCircle2 size={18}/>Домашні завдання <span>{data?.homework.length??0}</span></h3>
        {data?.homework.length?data.homework.map(h=><details className="lesson-homework-card" key={h.id}><summary><strong>До {Number.isFinite(homeworkDeadline(h))?new Date(homeworkDeadline(h)).toLocaleString('uk-UA',{day:'numeric',month:'short',...((h.dueTime||h.externalDueDateTime)?{hour:'2-digit',minute:'2-digit'}:{})}):'Без терміну'}</strong><span>{h.description}</span></summary><div><p>{h.description}</p><Link onClick={onClose} to={"/homework?task="+encodeURIComponent(h.id)}>Відкрити завдання</Link>{h.bookId&&<Link onClick={onClose} to={`/books/${encodeURIComponent(h.bookId)}${h.page?`?page=${h.page}`:''}`}>Відкрити підручник{h.page?` · сторінка ${h.page}`:''}</Link>}</div></details>):<div className="lesson-section-empty"><CheckCircle2 size={21}/><p>Немає невиконаних завдань<small>З цього предмета все виконано або ще нічого не додано.</small></p></div>}
      </section>
      {'occurrenceDate' in lesson && <LessonReviewPanel lesson={lesson as ResolvedLesson} language={language} />}
      <Link onClick={onClose} className="secondary-button lesson-homework-link" to={'/homework?subject='+encodeURIComponent(lesson.subjectId)}>Усі завдання з цього предмета</Link>
    </div>
}
export function LessonDetailsDialog({ lesson, onClose }: { lesson?: ScheduleLesson | ResolvedLesson; onClose: () => void }) {
  const { language } = useTranslation()
  const subject = useLiveQuery(() => lesson ? db.subjects.get(lesson.subjectId) : undefined, [lesson?.subjectId])
  return <Modal open={!!lesson} title={subjectName(subject, language) || 'Деталі уроку'} onClose={onClose} className="schedule-dialog lesson-details-dialog"><LessonDetailsContent lesson={lesson} onClose={onClose}/></Modal>
}
export function LessonMaterialFields({ value, onChange, books }: { value: LessonMaterial[]; onChange: (m: LessonMaterial[]) => void; books: { id: string; titleUk: string }[] }) {
  const update = (id: string, patch: Partial<LessonMaterial>) => onChange(value.map(m => m.id === id ? { ...m, ...patch } : m))
  return <fieldset className="span-2 schedule-material-fields"><legend>Підручники, PDF та посилання</legend>{value.map(m => <div className="schedule-material-row" key={m.id}>
    <input aria-label="Назва матеріалу" maxLength={200} value={m.title} placeholder="Назва матеріалу" onChange={e => update(m.id, { title: e.target.value })} />
    <select aria-label="Підручник" value={m.bookId ?? ''} onChange={e => update(m.id, { bookId: e.target.value || undefined, title: m.title || books.find(b => b.id === e.target.value)?.titleUk || '' })}><option value="">Посилання / документ</option>{books.map(b => <option key={b.id} value={b.id}>{b.titleUk}</option>)}</select>
    {m.bookId ? <input aria-label="Сторінка" type="number" min={1} max={100000} value={m.page ?? ''} placeholder="Сторінка" onChange={e => update(m.id, { page: e.target.value ? Number(e.target.value) : undefined })} /> : <input aria-label="Посилання матеріалу" type="url" maxLength={2000} value={m.url ?? ''} placeholder="https://" onChange={e => update(m.id, { url: e.target.value })} />}
    <button type="button" aria-label="Прибрати матеріал" onClick={() => onChange(value.filter(v => v.id !== m.id))}>×</button>
  </div>)}<button type="button" className="secondary-button" disabled={value.length >= 20} onClick={() => onChange([...value, { id: crypto.randomUUID(), title: '' }])}>+ Матеріал</button></fieldset>
}
