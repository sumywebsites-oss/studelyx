import { useState } from 'react'
import { CheckCircle2, Timer } from 'lucide-react'
import { clock, minute } from '../services/scheduleModel'
import { saveLessonActualTiming, type ActualTimingPatch } from '../services/lessonActualTiming'
import { refreshNotificationSchedule } from '../services/notifications'
import { useTranslation } from '../i18n'
import type { ResolvedLesson } from '../types'
import './LessonExperience.css'

export function LessonActualTiming({ lesson, next, expanded = false, confirmEnd = false, onChanged }: { lesson?: ResolvedLesson; next?: ResolvedLesson; expanded?: boolean; confirmEnd?: boolean; onChanged?:()=>void }) {
  const { language } = useTranslation()
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  const [feedback,setFeedback]=useState<{text:string;key:number}>()
  if(!lesson)return null
  const start=lesson.plannedStartTime||lesson.startTime,end=lesson.plannedEndTime||lesson.endTime
  const save = async (patch: Partial<ActualTimingPatch> | null, label: string) => {
    if(busy)return;setBusy(true);setError('');setFeedback(undefined)
    try {
      await saveLessonActualTiming(lesson,patch)
      setFeedback({text:label,key:Date.now()})
      if(patch?.asynchronous||patch?.type==='cancelled'||patch?.actualEndConfirmed)onChanged?.()
      void refreshNotificationSchedule(lesson.userId,language).catch(()=>undefined)
    }catch(e){setError(e instanceof Error?e.message:'Не вдалося змінити час.')}finally{setBusy(false)}
  }
  const nowMinute=()=>new Date().getHours()*60+new Date().getMinutes()
  const ru=language==='ru',asyncLesson=!!(lesson.actualRecord?.asynchronous||lesson.exception?.asynchronous)
  const cancelLesson=()=>{if(window.confirm(ru?'Отменить только сегодняшний урок? В расписании можно отменить это изменение.':'Скасувати лише сьогоднішній урок? У розкладі можна скасувати цю зміну.'))void save({type:'cancelled',asynchronous:false,actualRunning:false,actualEndConfirmed:false},ru?'Урок отменён на сегодня':'Урок скасовано на сьогодні')}
  return <div className="lesson-timing-block">
    <section className="lesson-quick-status" aria-label={ru?'Статус урока на сегодня':'Статус уроку на сьогодні'}>
      <strong>{ru?'Что с уроком?':'Що з уроком?'}</strong>
      <p>{ru?'Только на сегодня. Отменённые и асинхронные уроки пропускаются в отсчёте, звонках и автозаходе. Уже открытый звонок эти кнопки не закрывают: согласованный автовыход остаётся на прежнее время.':'Лише на сьогодні. Скасовані й асинхронні уроки пропускаються у відліку, дзвінках та автовході. Уже відкритий дзвінок ці кнопки не закривають: погоджений автовихід залишається на попередній час.'}</p>
      <div className="lesson-quick-status-actions">
        <button type="button" className="primary-button" disabled={busy||asyncLesson||nowMinute()<=minute(lesson.startTime)||!!lesson.actualRecord?.actualEndConfirmed} onClick={()=>void save({asynchronous:false,actualRunning:false,actualEndConfirmed:true,endTime:clock(nowMinute())},ru?'Урок завершён':'Урок завершено')}><CheckCircle2 size={16}/>{ru?'Уже закончился':'Уже завершився'}</button>
        <button type="button" className="secondary-button" disabled={busy||asyncLesson} aria-pressed={asyncLesson} onClick={()=>void save({type:'changed',asynchronous:true,actualRunning:false,actualEndConfirmed:false,note:ru?'Асинхронно':'Асинхронно'},ru?'Урок переведён в асинхронный режим':'Урок переведено в асинхронний режим')}>{ru?'Асинхронно':'Асинхронно'}</button>
        <button type="button" className="secondary-button" disabled={busy} onClick={cancelLesson}>{ru?'Отменён':'Скасовано'}</button>
        {lesson.actualRecord&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>void save(null,ru?'План восстановлен':'План відновлено')}>{ru?'Вернуть по расписанию':'Повернути за розкладом'}</button>}
      </div>
    </section>
    {confirmEnd&&<div className="lesson-end-prompt" role="group" aria-label="Підтвердити завершення уроку"><div><strong>Час уроку минув</strong><span>Завершився о {lesson.endTime} чи ще триває?</span></div><button type="button" className="secondary-button" disabled={busy} onClick={()=>void save({actualRunning:false,actualEndConfirmed:true,endTime:lesson.endTime},'Завершення підтверджено')}>Завершився</button><button type="button" className="primary-button" disabled={busy} onClick={()=>void save({actualRunning:true},'Відлік затримки увімкнено')}>Ще триває</button></div>}
    {!asyncLesson&&<details className="lesson-actual-timing" open={expanded}><summary><Timer size={15}/><span>{ru?'Уточнить время':'Уточнити час'} · № {lesson.lessonNumber}</span>{lesson.actualRecord&&<b>{lesson.actualRecord.actualEndConfirmed?'Підтверджено':'Змінено'}</b>}</summary>
    <div className="lesson-timing-content"><p>За розкладом: <strong>{start}–{end}</strong>. Зміни лише на сьогодні. Затримка скорочує перерву, але не зсуває наступні уроки.</p>
      {lesson.actualRecord&&<p className="lesson-timing-applied">{lesson.actualRecord.actualRunning?'Урок ще триває — натисни «Завершити зараз», коли вас відпустять.':(lesson.actualRecord.actualEndConfirmed?'Підтверджено: ':'Очікуване завершення: ')+lesson.startTime+'–'+lesson.endTime}</p>}
      {next&&minute(lesson.endTime)>=minute(next.startTime)&&<p className="lesson-overtime">Перерву вичерпано. Наступний урок за розкладом о {next.startTime}.</p>}
      <div className="lesson-timing-actions">
        <button type="button" className="secondary-button" disabled={busy} aria-pressed={!!lesson.actualRecord?.actualRunning} onClick={()=>void save({actualRunning:true},'Урок позначено як такий, що ще триває')}>Урок ще триває</button>
        {[1,5,10].map(n=><button type="button" className="secondary-button" key={n} disabled={busy} onClick={()=>{try{const endTime=clock(Math.max(minute(lesson.endTime),nowMinute())+n);void save({actualRunning:false,actualEndConfirmed:false,endTime},'+'+n+' хв · нове завершення о '+endTime)}catch{setError('Не можна перенести завершення за межі цього дня.')}}}>+{n} хв</button>)}
        {next&&minute(next.startTime)>nowMinute()&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>void save({actualRunning:false,actualEndConfirmed:false,endTime:next.startTime},'Завершення змінено на '+next.startTime)}>До наступного уроку</button>}
        <button type="button" className="secondary-button" disabled={busy} onClick={()=>{try{void save({actualRunning:true,startTime:clock(nowMinute()),endTime:clock(Math.max(minute(end),nowMinute()+1))},'Фактичний початок збережено')}catch{setError('Не можна перенести урок за межі цього дня.')}}}>Почався зараз</button>
      </div>
      <form key={lesson.id+':'+lesson.startTime+':'+(lesson.actualRecord?.endTime??end)} className="lesson-timing-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget),endTime=String(f.get('end'));void save({actualRunning:false,actualEndConfirmed:minute(endTime)<=nowMinute(),startTime:String(f.get('start')),endTime},'Час збережено: '+f.get('start')+'–'+endTime)}}>
        <label>Фактичний початок<input name="start" type="time" required defaultValue={lesson.startTime}/></label>
        <label>Час завершення<input name="end" type="time" required defaultValue={lesson.actualRecord?.endTime||end}/></label>
        <button className="primary-button" disabled={busy}>{busy?'Зберігаємо…':'Зберегти час'}</button>
      </form><p>Майбутній час — прогноз. Статистика враховує лише підтверджене завершення.</p>
    </div>
  </details>}{feedback&&<p key={feedback.key} className="lesson-timing-feedback" role="status"><CheckCircle2 size={17}/>{feedback.text}</p>}{error&&<p className="schedule-error" role="alert">{error}</p>}</div>
}
