import { useState } from 'react'
import { Check, Plus } from 'lucide-react'
import type { Language } from '../types'
import { normalizeLessonEndMinutes, suggestedLessonEndMinutes } from '../services/lessonEndReminders'
import './LessonEndReminderSettings.css'

export function LessonEndReminderSettings({value,onChange,language}:{value:number[];onChange:(value:number[])=>void;language:Language}) {
  const ru=language==='ru', [custom,setCustom]=useState(''), [error,setError]=useState('')
  const choices=normalizeLessonEndMinutes([...new Set([...suggestedLessonEndMinutes,...value])])
  const add=()=>{
    const minutes=Number(custom)
    if(!/^\d+$/.test(custom)||!Number.isInteger(minutes)||minutes<1||minutes>180){setError(ru?'Введи целое число от 1 до 180.':'Введи ціле число від 1 до 180.');return}
    onChange(normalizeLessonEndMinutes([...value,minutes]));setCustom('');setError('')
  }
  return <fieldset className="lesson-end-reminders">
    <legend>{ru?'До конца урока':'До кінця уроку'}</legend>
    <p>{ru?'Нажми на нужные интервалы. Можно выбрать несколько или отключить все.':'Натисни на потрібні інтервали. Можна обрати кілька або вимкнути всі.'}</p>
    <div className="lesson-end-choices">{choices.map(minutes=><button key={minutes} type="button" aria-pressed={value.includes(minutes)} onClick={()=>onChange(value.includes(minutes)?value.filter(n=>n!==minutes):normalizeLessonEndMinutes([...value,minutes]))}><Check size={16} aria-hidden="true"/>{minutes} {ru?'мин':'хв'}</button>)}</div>
    <div className="lesson-end-custom"><label>{ru?'Свой интервал, мин':'Власний інтервал, хв'}<input inputMode="numeric" maxLength={3} placeholder="1–180" value={custom} onChange={e=>{setCustom(e.target.value);setError('')}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();add()}}}/></label><button type="button" className="secondary-button" onClick={add}><Plus size={16}/>{ru?'Добавить':'Додати'}</button></div>
    {error&&<p role="alert" className="schedule-error">{error}</p>}
    <small>{value.length?(ru?`Выбрано: ${value.join(', ')} мин до окончания. Короткие и уже завершённые уроки учитываются автоматически.`:`Обрано: ${value.join(', ')} хв до завершення. Короткі й уже завершені уроки враховуються автоматично.`):(ru?'Уведомления до конца урока выключены.':'Сповіщення до кінця уроку вимкнені.')}</small>
    <small>{ru?'Если урок вручную продлён без времени окончания, напоминания не приходят. Тихие часы действуют и здесь.':'Якщо урок вручну продовжено без часу завершення, нагадування не надходять. Тихі години діють і тут.'}</small>
  </fieldset>
}
