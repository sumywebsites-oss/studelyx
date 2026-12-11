import { useRef, useState } from 'react'
import { LayoutGrid, List, ListCollapse, Rows3 } from 'lucide-react'
import { HOMEWORK_VIEWS, homeworkView, homeworkViewLabel } from '../services/homeworkPresentation'
import { saveHomeworkView } from '../services/homeworkPreferences'
import type { Language, UserSettings } from '../types'

export function HomeworkViewPicker({ userId, settings, language }: { userId:string; settings?:UserSettings; language:Language }) {
  const [saving,setSaving]=useState(false),[error,setError]=useState(''),pending=useRef(false)
  const view=homeworkView(settings?.homeworkView),Icon={list:List,cards:LayoutGrid,compact:Rows3,expanded:ListCollapse}[view],ru=language==='ru'
  const change=async(value:string)=>{
    if(pending.current||!settings)return
    pending.current=true;setSaving(true);setError('')
    try{await saveHomeworkView(userId,settings.id,value)}
    catch(reason){setError(reason instanceof Error?reason.message:String(reason))}
    finally{pending.current=false;setSaving(false)}
  }
  return <div className="homework-presentation-picker" aria-busy={saving}>
    <label><span><Icon size={15}/>{ru?'Вид заданий':'Вигляд завдань'}</span><select aria-label={ru?'Вид заданий':'Вигляд завдань'} value={view} disabled={saving||!settings} onChange={e=>void change(e.currentTarget.value)}>{HOMEWORK_VIEWS.map(v=><option key={v} value={v}>{homeworkViewLabel(v,language)}</option>)}</select></label>
    {saving&&<small role="status">{ru?'Сохранение…':'Збереження…'}</small>}
    {error&&<p className="hw-error" role="alert">{error}</p>}
  </div>
}
