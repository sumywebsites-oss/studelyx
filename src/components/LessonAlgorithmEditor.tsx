import {useState} from 'react'
import type {Language} from '../types'
import {Switch} from './Switch'
import {automationRule,automationTiming,autoLessonUrl,teamsLessonUrl,lessonExitMinute,lessonAdvanceChoices,lessonWarningChoices,type LessonAutoOpenOptions,type LessonAutomationRule} from '../services/lessonAutoOpenModel'

export function LessonExitSettings({rule,start,end,number,ru,onChange}:{rule:LessonAutomationRule;start?:string;end?:string;number:number;ru:boolean;onChange:(patch:Partial<LessonAutomationRule>)=>void}){
 const offset=rule.leaveOffsetMinutes??0,mode=offset<0?'before':offset>0?'after':'end',minute=lessonExitMinute(start,end,offset),tr=(r:string,u:string)=>ru?r:u
 const setMinutes=(value:number)=>onChange({leaveOffsetMinutes:(mode==='before'?-1:1)*Math.max(1,Math.min(1439,Math.trunc(value)||1))})
 return <div className="automation-exit-settings">
  <label>{tr('Когда выходить','Коли виходити')}<select aria-label={`${tr('Когда выходить','Коли виходити')} · ${number}`} value={mode} onChange={e=>onChange({leaveOffsetMinutes:e.target.value==='end'?0:(e.target.value==='before'?-1:1)*(Math.abs(offset)||5)})}><option value="before">{tr('До окончания урока','До завершення уроку')}</option><option value="end">{tr('Ровно по окончании','Рівно після завершення')}</option><option value="after">{tr('После окончания урока','Після завершення уроку')}</option></select></label>
  {mode!=='end'&&<><div className="automation-devices" role="group" aria-label={tr('Быстрые интервалы','Швидкі інтервали')}>{[5,10,15].map(n=><button type="button" className="secondary-button" key={n} aria-pressed={Math.abs(offset)===n} onClick={()=>setMinutes(n)}>{n} {tr('мин','хв')}</button>)}</div><label>{tr('Свой интервал, мин','Свій інтервал, хв')}<input type="number" min={1} max={1439} step={1} aria-label={`${tr('Интервал выхода','Інтервал виходу')} · ${number}`} value={Math.abs(offset)} onChange={e=>setMinutes(Number(e.target.value))}/></label></>}
  {minute===undefined?<p role="alert">{tr('Выход должен быть позже начала урока и в тот же день. Уменьши интервал.','Вихід має бути після початку уроку й того самого дня. Зменш інтервал.')}</p>:<p>{tr('Выход запланирован на','Вихід заплановано на')} <strong>{String(Math.floor(minute/60)).padStart(2,'0')}:{String(minute%60).padStart(2,'0')}</strong> · {tr('окончание по звонку','завершення за дзвінком')} {end}.</p>}
  <p>{tr('Можно отменить выход и остаться. После перезапуска или блокировки автоматический выход не возобновляется.','Можна скасувати вихід і залишитися. Після перезапуску або блокування автоматичний вихід не відновлюється.')}</p>
 </div>
}

interface AlgorithmLesson {id:string;name:string;dayOfWeek:number;lessonNumber:number;startTime?:string;endTime?:string;onlineUrl?:string}

export function LessonAlgorithmEditor({lessons,options,language,busy,onChange}:{
 lessons:AlgorithmLesson[];options:LessonAutoOpenOptions;language:Language;busy:boolean
 onChange:(id:string,patch:Partial<LessonAutomationRule>)=>void
}){
 const [selected,setSelected]=useState('')
 const t=(ru:string,uk:string,en:string)=>language==='ru'?ru:language==='uk'?uk:en
 const lesson=lessons.find(l=>l.id===selected)??lessons[0]
 if(!lesson)return <p>{t('Добавь урок в расписание, чтобы настроить его алгоритм.','Додай урок до розкладу, щоб налаштувати його алгоритм.','Add a lesson to the timetable to configure its steps.')}</p>
 const rule=automationRule(options,lesson.id),timing=automationTiming(options,rule),join=options.mode==='join'
 const edit=(patch:Partial<LessonAutomationRule>)=>onChange(lesson.id,patch)
 const link=(join?teamsLessonUrl:autoLessonUrl)(lesson.onlineUrl)
 const dayName=(d:number)=>new Intl.DateTimeFormat(language,{weekday:'short'}).format(new Date(2026,8,21+d-1))
 const bell=lesson.startTime?.match(/^(\d\d):(\d\d)$/)
 const timeBefore=(delta:number)=>{
   if(!bell)return '—'
   const seconds=(Number(bell[1])*3600+Number(bell[2])*60-delta+86400)%86400
   return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
 }
 return <fieldset disabled={busy} className="lesson-algorithm">
   <legend>{t('Шаги урока','Кроки уроку','Lesson steps')}</legend>
   <label>{t('Урок в расписании','Урок у розкладі','Timetable lesson')}
     <select value={lesson.id} onChange={e=>setSelected(e.target.value)}>{lessons.map(l=><option key={l.id} value={l.id}>{dayName(l.dayOfWeek)} · {l.startTime??'—'} · № {l.lessonNumber} · {l.name}</option>)}</select>
   </label>
   <label className="schedule-setting-switch"><strong>{t('Выполнять для этого урока','Виконувати для цього уроку','Run for this lesson')}</strong><Switch checked={rule.enabled} onChange={e=>edit({enabled:e.target.checked})}/></label>
   {(!link||!bell)&&<p>{t('Для запуска укажи подходящую ссылку и время звонка в расписании.','Для запуску вкажи відповідне посилання та час дзвінка в розкладі.','Set a supported lesson link and bell time in the timetable to run these steps.')}</p>}
   {!(options.days??[1,2,3,4,5,6,7]).includes(lesson.dayOfWeek)&&<p>{t('Этот день выключен в настройках автоматизации.','Цей день вимкнено в налаштуваннях автоматизації.','This weekday is disabled in automation settings.')}</p>}
   <ol className="algorithm-steps">
     <li><div className="algorithm-step-heading"><strong>{t('Предупредить','Попередити','Show warning')}</strong><time>{timeBefore(timing.advanceSeconds+timing.warningSeconds)}</time></div>
       <label>{t('За сколько до действия','За скільки до дії','Time before action')}<select value={timing.warningSeconds} onChange={e=>edit({warningSeconds:Number(e.target.value)})}>{lessonWarningChoices.map(n=><option key={n} value={n}>{n} {t('секунд','секунд','seconds')}</option>)}</select></label>
     </li>
     <li><div className="algorithm-step-heading"><strong>{join?t('Подключиться в Teams','Приєднатися в Teams','Join in Teams'):t('Открыть ссылку урока','Відкрити посилання уроку','Open the lesson link')}</strong><time>{timeBefore(timing.advanceSeconds)}</time></div>
       <label>{t('Время запуска','Час запуску','Start time')}<select value={rule.advanceSeconds??'default'} onChange={e=>edit({advanceSeconds:e.target.value==='default'?undefined:Number(e.target.value)})}>
         <option value="default">{t('Из общих настроек','Із загальних налаштувань','Use general setting')}</option>
         {lessonAdvanceChoices.map(n=><option key={n} value={n}>{n?t('За '+n+' с до звонка','За '+n+' с до дзвінка',n+' s before the bell'):t('По звонку','За дзвінком','At the bell')}</option>)}
       </select></label>
       {join&&<><label>{t('Название встречи','Назва зустрічі','Meeting title')}<input maxLength={200} value={rule.meetingTitle??''} onChange={e=>edit({meetingTitle:e.target.value})}/></label>
         <div className="automation-devices">{(['camera','microphone'] as const).map(key=><label key={key}>{key==='camera'?t('Камера','Камера','Camera'):t('Микрофон','Мікрофон','Microphone')} <Switch checked={rule[key]} onChange={e=>edit({[key]:e.target.checked})}/></label>)}</div></>}
     </li>
     {join&&<li>
       <div className="algorithm-step-heading"><strong>{t('Реакции на речь в Teams','Реакції на мовлення в Teams','Teams speech cues')}</strong></div>
       <p>{t('Включи живые субтитры в Teams. Studelyx читает их во время выбранного урока. Аудио и текст урока не сохраняются.','Увімкни живі субтитри в Teams. Studelyx читає їх під час обраного уроку. Аудіо й текст уроку не зберігаються.','Turn on live captions in Teams. Studelyx reads them during this lesson. Audio and caption text are not stored.')}</p>
       <label>{t('Уведомлять, когда обращаются по имени','Сповіщати про звернення на ім’я','Notify when called by name')}
         <input maxLength={150} defaultValue={rule.callNames??''} key={lesson.id+':'+(rule.callNames??'')} onBlur={e=>{if(e.target.value.trim()!==(rule.callNames??''))edit({callNames:e.target.value.trim()})}} placeholder={t('Имена через запятую','Імена через кому','Names separated by commas')}/></label>
       <label className="schedule-setting-switch"><strong>{t('Поднять руку по фразе «Поднимите руки»','Підняти руку за фразою «Підніміть руки»','Raise my hand when asked')}</strong><Switch checked={!!rule.raiseOnCue} onChange={e=>edit({raiseOnCue:e.target.checked})}/></label>
     </li>}
     {join&&<li><label className="schedule-setting-switch"><strong>{t('Завершить звонок автоматически','Завершити дзвінок автоматично','Leave the call automatically')}</strong><Switch checked={!!rule.autoLeave} onChange={e=>edit({autoLeave:e.target.checked})}/></label>
       {rule.autoLeave&&<LessonExitSettings rule={rule} start={lesson.startTime} end={lesson.endTime} number={lesson.lessonNumber} ru={language==='ru'} onChange={edit}/>}
     </li>}
   </ol>
 </fieldset>
}
