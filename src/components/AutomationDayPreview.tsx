import {useLiveQuery} from 'dexie-react-hooks'
import {Link} from 'react-router-dom'
import {db} from '../database/db'
import {subjectName} from '../i18n'
import type {Language} from '../types'
import {localDateKey,resolveLessonsForDate} from '../services/schedule'
import {isAutomationDateExcluded} from '../services/automationCalendar'
import {automationTiming,automationRule,autoLessonUrl,teamsLessonUrl,lessonExitMinute,type LessonAutoOpenOptions} from '../services/lessonAutoOpenModel'

/** Preview uses the same date resolver as the runtime, including actual records,
 * cancellations, holidays and changed bell templates. No external writes. */
export function AutomationDayPreview({userId,language,options,date,onDate}:{userId:string;language:Language;options:LessonAutoOpenOptions;date:string;onDate:(date:string)=>void}){
 const ru=language==='ru',tr=(r:string,u:string)=>ru?r:u
 const preview=useLiveQuery(async()=>{
  const [settings,lessons,periods,subjects,exceptions,calendar,events]=await Promise.all([db.settings.where('userId').equals(userId).first(),db.scheduleLessons.where('userId').equals(userId).toArray(),db.bellPeriods.where('userId').equals(userId).toArray(),db.subjects.toArray(),db.scheduleExceptions.where('userId').equals(userId).toArray(),db.schoolCalendar.where('userId').equals(userId).toArray(),db.schoolEvents.where('userId').equals(userId).toArray()])
  const when=date===localDateKey()?new Date():new Date(date+'T12:00:00'),resolved=resolveLessonsForDate(when,lessons,periods,subjects,exceptions,calendar,events,settings?.activeBellScheduleId),day=when.getDay()||7,paused=isAutomationDateExcluded(when,options.excludedDateRanges),dayOff=!(options.days??[1,2,3,4,5,6,7]).includes(day)
  return {day,paused,dayOff,rows:lessons.filter(l=>l.isActive&&l.dayOfWeek===day).sort((a,b)=>a.lessonNumber-b.lessonNumber).map(l=>{
   const actual=resolved.find(r=>r.id===l.id),exception=exceptions.find(e=>e.date===date&&(e.actualLessonId?e.actualLessonId===l.id:e.lessonNumber===l.lessonNumber)&&e.type==='cancelled'),rule=automationRule(options,l.id)
   const timing=automationTiming(options,rule)
   const warningAt=actual?new Date(date+'T'+actual.startTime+':00').getTime()-(timing.advanceSeconds+timing.warningSeconds)*1000:0
   const reason=exception?'cancelled':!actual?'unscheduled':actual.actualRecord?.asynchronous||actual.exception?.asynchronous?'async':actual.actualRecord?.actualEndConfirmed?'ended':paused||dayOff?'paused':!rule.enabled?'unselected':!(options.mode==='join'?teamsLessonUrl(actual.onlineUrl):autoLessonUrl(actual.onlineUrl))?'link':options.mode==='join'&&(rule.meetingTitle?.trim().length??0)<2?'title':options.mode==='join'&&rule.autoLeave&&lessonExitMinute(actual.startTime,actual.endTime,rule.leaveOffsetMinutes)===undefined?'exit':warningAt<Date.now()?'past':'ready'
   return {id:l.id,number:l.lessonNumber,name:subjectName(actual?.subject??subjects.find(s=>s.id===l.subjectId),language),time:actual?.startTime,reason}
  })}
 },[userId,language,date,JSON.stringify(options)])
 const labels:Record<string,string>={cancelled:tr('Отменён — входа не будет','Скасовано — входу не буде'),unscheduled:tr('Нет занятия или времени звонка','Немає заняття або часу дзвінка'),async:tr('Асинхронно — входа не будет','Асинхронно — входу не буде'),ended:tr('Уже завершён — входа не будет','Вже завершено — входу не буде'),unselected:tr('Не выбран для автоматизации','Не обрано для автоматизації'),link:tr('Нет подходящей ссылки','Немає відповідного посилання'),title:tr('Укажи название встречи','Вкажи назву зустрічі'),exit:tr('Проверь интервал выхода','Перевір інтервал виходу'),paused:tr('Пауза — входа не будет','Пауза — входу не буде'),past:tr('Окно запуска уже прошло — нового входа не будет','Вікно запуску вже минуло — нового входу не буде'),ready:options.enabled?tr('Запланирован','Заплановано'):tr('Готов после включения','Готовий після ввімкнення')}
 return <section className="automation-preview" aria-label={tr('План на дату','План на дату')}>
  <div className="automation-preview-heading"><div><h4>{tr('Что произойдёт','Що відбудеться')}</h4><p>{tr('Проверь план заранее, прежде чем включать автоматизацию.','Перевір план заздалегідь, перш ніж вмикати автоматизацію.')}</p></div><label>{tr('Дата проверки','Дата перевірки')}<input type="date" value={date} onChange={e=>{if(/^\d{4}-\d{2}-\d{2}$/.test(e.target.value))onDate(e.target.value)}}/><button type="button" className="text-button" onClick={()=>onDate(localDateKey())}>{tr('Сегодня','Сьогодні')}</button></label></div>
  {preview&&(preview.paused||preview.dayOff)&&<p className="automation-warning">{preview.paused?tr('Пауза на эту дату: автоматического входа не будет.','Пауза на цю дату: автоматичного входу не буде.'):tr('Этот день недели выключен: входа не будет.','Цей день тижня вимкнено: входу не буде.')}</p>}
  {!preview?<p>{tr('Проверяю расписание…','Перевіряю розклад…')}</p>:!preview.rows.length?<p>{tr('На эту дату уроков нет.','На цю дату уроків немає.')}</p>:<ul>{preview.rows.map(row=><li key={row.id} data-automation-plan={row.reason}><span><strong>№ {row.number} · {row.name}</strong><small>{row.time??'—'}</small></span><span>{labels[row.reason]}</span></li>)}</ul>}
  <p>{tr('Отметь асинхронный или отменённый урок в расписании заранее — автозаход пропустит его. Studelyx не читает сообщения учителя и сам не узнает об отмене.','Познач асинхронний або скасований урок у розкладі заздалегідь — автовхід пропустить його. Studelyx не читає повідомлення вчителя й сам не дізнається про скасування.')}</p><Link className="secondary-button" to="/schedule">{tr('Открыть расписание','Відкрити розклад')}</Link>
 </section>
}
