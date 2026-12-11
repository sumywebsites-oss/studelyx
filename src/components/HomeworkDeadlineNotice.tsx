import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarClock } from 'lucide-react'
import { loadHomeworkSchedule, updateHomeworkDeadline } from '../services/homeworkScheduleData'
import { findHomeworkLesson, sameHomeworkLesson } from '../services/homeworkLessonDeadline'
import { homeworkRemaining } from '../services/homeworkOverview'
import { useTranslation } from '../i18n'
import type { Homework } from '../types'

export function HomeworkDeadlineNotice({item}:{item:Homework}) {
  const {language}=useTranslation(),ru=language==='ru'
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false)
  const context=useLiveQuery(()=>item.dueRule?loadHomeworkSchedule(item.userId):Promise.resolve(undefined),[item.userId,item.dueRule?.after])
  const proposed=item.dueRule&&context?findHomeworkLesson(item.subjectId,item.dueRule.after,context):undefined
  const changed=!!context&&!!item.dueRule&&!sameHomeworkLesson(item.dueRule,proposed)
  if(!item.dueRule||item.origin==='microsoft-teams')return null
  const update=async()=>{
    if(!proposed||busy)return;setBusy(true);setError('')
    try{await updateHomeworkDeadline(item.userId,item,proposed);setSaved(true)}catch(reason){setError(reason instanceof Error?reason.message:String(reason))}finally{setBusy(false)}
  }
  return <section className="hw-next-lesson" data-deadline-changed={changed}>
    <strong><CalendarClock size={17}/>{ru?'Срок привязан к уроку':'Термін прив’язано до уроку'}</strong>
    <p>{changed?(ru?'Расписание изменилось. Пока действует прежний срок; он не переносится без вашего подтверждения.':'Розклад змінився. Поки діє попередній термін; він не переноситься без вашого підтвердження.'):(ru?'Дата и время зафиксированы. Если расписание изменится, здесь появится предложение обновить срок.':'Дату й час зафіксовано. Якщо розклад зміниться, тут з’явиться пропозиція оновити термін.')}</p>
    {changed&&<p>{proposed?(ru?'По новому расписанию: ':'За новим розкладом: ')+new Date(proposed.date+'T'+proposed.time).toLocaleString(ru?'ru-RU':'uk-UA',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'}):(ru?'Подходящего урока больше нет. Можно выбрать ручной срок при редактировании.':'Відповідного уроку більше немає. Можна обрати ручний термін під час редагування.')}</p>}
    <div className="hw-deadline-actions">{changed&&proposed&&homeworkRemaining(item)&&<button className="primary-button" disabled={busy} onClick={()=>void update()}>{ru?'Принять новый срок':'Прийняти новий термін'}</button>}<Link className="secondary-button" to={'/schedule?tab=calendar&date='+item.dueDate+'&view=day'}>{ru?'Показать на календаре':'Показати на календарі'}</Link></div>
    {saved&&<small role="status">{ru?'Новый срок сохранён':'Новий термін збережено'}</small>}{error&&<p role="alert" className="hw-error">{error}</p>}
  </section>
}
