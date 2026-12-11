import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useLocation } from 'react-router-dom'
import { Target } from 'lucide-react'
import { db } from '../database/db'
import { useTranslation } from '../i18n'
import { useNow } from '../hooks/useNow'
import { checkpointFocus } from '../services/focusSessions'
import { FOCUS_HEARTBEAT_MS, focusDuration, settleFocus } from '../services/focusModel'
import './FocusWorkspace.css'

/** Lives outside the homework route so reading a book keeps the timer alive. */
export function FocusSessionController({userId}:{userId:string}) {
  const {language}=useTranslation(),ru=language==='ru',location=useLocation(),now=useNow()
  const [error,setError]=useState('')
  const session=useLiveQuery(()=>db.focusSessions.where('activeUserId').equals(userId).first(),[userId])
  useEffect(()=>{
    let mounted=true,running=false
    const tick=async()=>{if(running)return;running=true;try{await checkpointFocus(userId);if(mounted)setError('')}catch{if(mounted)setError(ru?'Не удалось сохранить таймер. Проверьте место на устройстве.':'Не вдалося зберегти таймер. Перевірте місце на пристрої.')}finally{running=false}}
    const release=()=>{void checkpointFocus(userId,true).catch(()=>undefined)}
    const timer=window.setInterval(()=>void tick(),FOCUS_HEARTBEAT_MS)
    window.addEventListener('pagehide',release)
    window.addEventListener('pageshow',tick)
    return()=>{mounted=false;window.clearInterval(timer);window.removeEventListener('pagehide',release);window.removeEventListener('pageshow',tick);release()}
  },[userId,ru])
  if(!session)return null
  const display=settleFocus(session,Math.max(now.getTime(),session.lastTickAt))
  return <>{error&&<div className="focus-save-error" role="alert">{error}</div>}{!location.pathname.startsWith('/homework/focus')&&<Link to={'/homework/focus?session='+session.id} className="focus-dock"><Target size={19}/><span><strong>Focus · {focusDuration(display.workMs)}</strong><small>{display.phase==='working'?(ru?'Идёт работа · открыть':'Триває робота · відкрити'):(ru?'Сессия сохранена · продолжить':'Сесію збережено · продовжити')}</small></span></Link>}</>
}
