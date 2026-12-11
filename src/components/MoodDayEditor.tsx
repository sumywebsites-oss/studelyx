import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Check, Save } from 'lucide-react'
import { db } from '../database/db'
import { useTranslation } from '../i18n'
import { localDateKey } from '../services/schedule'
import { moodEmoji } from '../services/moods'
import type { MoodEntry } from '../types'
import './MoodDayEditor.css'

export function MoodDayEditor({ userId, date }: { userId: string; date: string }) {
  const { language } = useTranslation(), ru = language === 'ru'
  const existing = useLiveQuery(() => db.moods.where('userId').equals(userId).filter(m => m.date === date).first(), [userId,date])
  const [mood,setMood] = useState<MoodEntry['mood']>(3), [note,setNote] = useState('')
  const [busy,setBusy] = useState(false), [message,setMessage] = useState(''), [error,setError] = useState('')
  useEffect(() => { setMood(existing?.mood ?? 3); setNote(existing?.note ?? '') }, [date,existing?.id,existing?.updatedAt,existing?.mood,existing?.note])
  const future = date > localDateKey()
  return <form className="mood-day-editor" onSubmit={e => { e.preventDefault(); if(busy||future)return;setBusy(true);setError('');void(async()=>{
    const previous = await db.moods.where('userId').equals(userId).filter(m=>m.date===date).first(), now = new Date().toISOString()
    await db.moods.put({id:previous?.id??'mood-'+userId+'-'+date,userId,date,mood,note:note.trim(),createdAt:previous?.createdAt??now,updatedAt:now})
    setMessage(ru?'Настроение сохранено':'Настрій збережено')
  })().catch(e=>setError(e instanceof Error?e.message:'Не вдалося зберегти')).finally(()=>setBusy(false)) }}>
    <header><strong>{new Date(date+'T12:00:00').toLocaleDateString(ru?'ru-RU':'uk-UA',{day:'numeric',month:'long',year:'numeric'})}</strong><small>{ru?'Необязательная личная отметка дня':'Необов’язкова особиста позначка дня'}</small></header>
    <fieldset disabled={busy||future}><legend>{ru?'Как прошёл день?':'Як минув день?'}</legend><div className="mood-day-options">{([1,2,3,4,5] as const).map((value,i)=><button type="button" key={value} aria-pressed={mood===value} onClick={()=>{setMood(value);setMessage('')}}><span aria-hidden="true">{moodEmoji(value)}</span><small>{(ru?['Тяжело','Не очень','Спокойно','Хорошо','Отлично']:['Важко','Не дуже','Спокійно','Добре','Чудово'])[i]}</small></button>)}</div>
    <label>{ru?'Короткая заметка':'Коротка нотатка'}<textarea maxLength={2000} rows={2} value={note} onChange={e=>{setNote(e.target.value);setMessage('')}}/></label><button className="primary-button"><Save size={15}/>{busy?(ru?'Сохраняем…':'Зберігаємо…'):(ru?'Сохранить':'Зберегти')}</button></fieldset>
    {future&&<p>{ru?'Настроение можно отметить в этот день или позже.':'Настрій можна позначити цього дня або пізніше.'}</p>}
    {message&&<p role="status"><Check size={15}/>{message}</p>}{error&&<p role="alert">{error}</p>}
  </form>
}
