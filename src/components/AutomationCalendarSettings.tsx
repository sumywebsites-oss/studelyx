import {useState} from 'react'
import {ChevronLeft,ChevronRight} from 'lucide-react'
import {Switch} from './Switch'
import {automationWeek,shiftAutomationDate,setAutomationWeek,validAutomationDate,type AutomationDateRange} from '../services/automationCalendar'

export function AutomationCalendarSettings({ranges,onChange,disabled,ru}:{ranges:AutomationDateRange[];onChange:(ranges:AutomationDateRange[])=>void;disabled:boolean;ru:boolean}){
 const tr=(r:string,u:string)=>ru?r:u
 const [anchor,setAnchor]=useState(()=>{const d=new Date();return automationWeek(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`).start})
 const [error,setError]=useState(''),format=(key:string)=>new Intl.DateTimeFormat(ru?'ru-RU':'uk-UA',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(key+'T12:00:00Z'))
 const weeks=Array.from({length:4},(_,i)=>automationWeek(shiftAutomationDate(anchor,i*7)))
 const change=(week:AutomationDateRange,enabled:boolean)=>{try{onChange(setAutomationWeek(ranges,week,enabled));setError('')}catch{setError(tr('Не удалось изменить неделю. Проверь список исключений.','Не вдалося змінити тиждень. Перевір список винятків.'))}}
 return <fieldset className="automation-calendar" disabled={disabled}>
  <legend>{tr('Недели: онлайн или пауза','Тижні: онлайн або пауза')}</legend>
  <p>{tr('Выключи недели, когда ходишь в школу или не нужен автовход. Расписание и ручной вход не меняются. Это разрешение по календарю; общий переключатель автоматизации остаётся отдельным.','Вимкни тижні, коли ходиш до школи або не потрібен автовхід. Розклад і ручний вхід не змінюються. Це дозвіл за календарем; загальний перемикач автоматизації залишається окремим.')}</p>
  <div className="automation-calendar-nav"><button type="button" className="secondary-button" aria-label={tr('Предыдущие четыре недели','Попередні чотири тижні')} onClick={()=>setAnchor(shiftAutomationDate(anchor,-28))}><ChevronLeft size={18}/></button><label>{tr('Перейти к неделе по дате','Перейти до тижня за датою')}<input type="date" min="2000-01-01" max="2199-12-31" value={anchor} onChange={e=>{if(validAutomationDate(e.target.value))setAnchor(automationWeek(e.target.value).start)}}/></label><button type="button" className="secondary-button" aria-label={tr('Следующие четыре недели','Наступні чотири тижні')} onClick={()=>setAnchor(shiftAutomationDate(anchor,28))}><ChevronRight size={18}/></button></div>
  <div className="automation-calendar-weeks">{weeks.map(week=>{const blockedDays=Array.from({length:7},(_,i)=>shiftAutomationDate(week.start,i)).filter(key=>ranges.some(r=>key>=r.start&&key<=r.end)).length;return <label className="schedule-setting-switch" key={week.start}><span><strong>{format(week.start)} — {format(week.end)}</strong><small>{blockedDays===0?tr('Автоматизация разрешена','Автоматизацію дозволено'):blockedDays===7?tr('Пауза на всю неделю','Пауза на весь тиждень'):tr(`Пауза: ${blockedDays} из 7 дней`,`Пауза: ${blockedDays} із 7 днів`)}</small></span><Switch aria-label={`${tr('Автоматизация недели','Автоматизація тижня')} ${week.start}`} checked={blockedDays===0} onChange={e=>change(week,e.target.checked)}/></label>})}</div>
  {ranges.length>0&&<details><summary>{tr('Все периоды паузы','Усі періоди паузи')} · {ranges.length}</summary><ul>{ranges.map(r=><li key={r.start}>{format(r.start)} — {format(r.end)} <button type="button" className="secondary-button" onClick={()=>onChange(ranges.filter(item=>item!==r))}>{tr('Снять паузу','Зняти паузу')}</button></li>)}</ul></details>}
  {error&&<p role="alert">{error}</p>}
 </fieldset>
}
