import type {ReactNode} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {Link} from 'react-router-dom'
import {BookOpen, CalendarDays, ArrowLeft, Pencil, ListChecks} from 'lucide-react'
import {db} from '../database/db'
import {subjectName} from '../i18n'
import {homeworkCounts, filterHomework, homeworkDeadline} from '../services/homeworkOverview'
import {homeworkTitle} from '../services/homeworkModel'
import {weightedGradeAverage} from '../services/grades'
import {bookCoverSource} from '../services/bookCovers'
import {SubjectIcon} from './SubjectIcon'
import {NotebookSection} from './NotebookSection'
import type {Subject, Language} from '../types'
import './SubjectWorkspace.css'

export function SubjectWorkspace({subject,userId,language,onEdit,onGrades,gradeContent}:{subject:Subject;userId:string;language:Language;onEdit:()=>void;onGrades:()=>void;gradeContent:ReactNode}) {
 const ru=language==='ru',query=encodeURIComponent(subject.id)
 const data=useLiveQuery(async()=>{
  const [books,homework,grades,schedules,lessons,bells,settings]=await Promise.all([db.books.where('userId').equals(userId).toArray(),db.homework.where('userId').equals(userId).toArray(),db.grades.where('userId').equals(userId).toArray(),db.schedules.where('userId').equals(userId).toArray(),db.scheduleLessons.where('userId').equals(userId).toArray(),db.bellPeriods.where('userId').equals(userId).toArray(),db.settings.where('userId').equals(userId).first()])
  const schedule=schedules.find(row=>row.active)
  return {books:books.filter(row=>row.subjectId===subject.id),homework:homework.filter(row=>row.subjectId===subject.id),grades:grades.filter(row=>row.subjectId===subject.id),lessons:lessons.filter(row=>row.subjectId===subject.id&&row.isActive&&row.scheduleId===(schedule?.id??`main-${userId}`)).sort((a,b)=>a.dayOfWeek-b.dayOfWeek||a.lessonNumber-b.lessonNumber),bells,settings}
 },[userId,subject.id])
 if(!data)return <p>{ru?'Загрузка предмета…':'Завантаження предмета…'}</p>
 const now=new Date(), counts=homeworkCounts(data.homework,now), tasks=filterHomework(data.homework,'active',now).slice(0,5)
 const deadlineText=(task:typeof data.homework[number])=>{const timestamp=homeworkDeadline(task);return Number.isFinite(timestamp)?new Intl.DateTimeFormat(ru?'ru-RU':'uk-UA',{day:'numeric',month:'short',year:'numeric'}).format(new Date(timestamp)):(ru?'Без срока':'Без терміну')}
 const days=ru?['','Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье']:['','Понеділок','Вівторок','Середа','Четвер','П’ятниця','Субота','Неділя']
 return <div className="subject-workspace"><Link className="text-link" to="/subjects"><ArrowLeft size={17}/>{ru?'Все предметы':'Усі предмети'}</Link>
  <header className="subject-workspace-header"><span style={{color:subject.color}}><SubjectIcon name={subject.icon} size={34}/></span><div><small>{ru?'Мой предмет':'Мій предмет'}</small><h1>{subjectName(subject,language)}</h1></div><button className="secondary-button" onClick={onEdit}><Pencil size={16}/>{ru?'Редактировать':'Редагувати'}</button></header>
  <div className="subject-workspace-metrics"><Link to={'/homework?subject='+query}><ListChecks size={19}/><strong>{counts.active}</strong><span>{ru?'Осталось заданий':'Залишилося завдань'}</span></Link><Link to={'/homework?subject='+query+'&filter=overdue'}><strong>{counts.overdue}</strong><span>{ru?'Просрочено':'Прострочено'}</span></Link><button onClick={onGrades}><strong>{data.grades.length?weightedGradeAverage(data.grades).toFixed(1):'—'}</strong><span>{ru?'Средний балл':'Середній бал'} · {data.grades.length}</span></button><Link to={'/books?subject='+query}><BookOpen size={19}/><strong>{data.books.length}</strong><span>{ru?'Учебников':'Підручників'}</span></Link></div>
  {gradeContent}
  <Link className="secondary-button" to={'/answers?subject='+query}><BookOpen size={17}/>{ru?'Мои ответы по предмету':'Мої відповіді з предмета'}</Link>
  <NotebookSection key={userId+subject.id} subjectId={subject.id} userId={userId} language={language} />
  <div className="subject-workspace-grid"><section className="card"><header><h2>{ru?'Задания по предмету':'Завдання з предмета'}</h2><Link to={'/homework?subject='+query}>{ru?'Все задания':'Усі завдання'}</Link></header>{tasks.length?tasks.map(task=><Link className="subject-task-row" key={task.id} to={'/homework?subject='+query+'&task='+encodeURIComponent(task.id)}><strong>{homeworkTitle(task,language)}</strong><small>{deadlineText(task)} · {task.status==='progress'?(ru?'В процессе':'У процесі'):(ru?'К выполнению':'До виконання')}</small></Link>):<p className="subject-empty">{ru?'Невыполненных заданий нет. Новые появятся здесь автоматически.':'Невиконаних завдань немає. Нові з’являться тут автоматично.'}</p>}</section>
  <section className="card"><header><h2><CalendarDays size={18}/>{ru?'В недельном расписании':'У тижневому розкладі'}</h2><Link to="/schedule">{ru?'Расписание':'Розклад'}</Link></header>{data.lessons.length?data.lessons.map(lesson=>{const bell=data.bells.find(row=>row.templateId===data.settings?.activeBellScheduleId&&row.lessonNumber===lesson.lessonNumber)??data.bells.find(row=>row.id===lesson.bellPeriodId);return <div className="subject-lesson-row" key={lesson.id}><strong>{days[lesson.dayOfWeek]} · № {lesson.lessonNumber}</strong><span>{bell?bell.startTime+'–'+bell.endTime:''}</span><small>{[lesson.teacher,lesson.classroom].filter(Boolean).join(' · ')|| (ru?'Учитель и кабинет не указаны':'Учителя й кабінет не вказано')}</small></div>}):<p className="subject-empty">{ru?'Уроков в активном расписании пока нет.':'Уроків в активному розкладі ще немає.'}</p>}</section>
  <section className="card subject-workspace-books"><header><h2>{ru?'Учебники и материалы':'Підручники й матеріали'}</h2><Link to={'/books?subject='+query}>{ru?'Открыть библиотеку':'Відкрити бібліотеку'}</Link></header><div>{data.books.map(book=><Link to={'/books/'+encodeURIComponent(book.id)} key={book.id}>{bookCoverSource(book)?<img src={bookCoverSource(book)} alt=""/>:<BookOpen size={32}/>}<span><strong>{ru?book.titleRu:book.titleUk}</strong><small>{book.author}{book.year?' · '+book.year:''}</small><small>{ru?'Прочитано':'Прочитано'}: {Math.round(book.progress||0)}%</small></span></Link>)}</div>{!data.books.length&&<p className="subject-empty">{ru?'Добавьте учебник в библиотеке и выберите этот предмет.':'Додайте підручник у бібліотеці й оберіть цей предмет.'}</p>}</section></div>
 </div>
}
