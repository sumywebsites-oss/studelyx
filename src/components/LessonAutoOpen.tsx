import {useEffect,useRef,useState} from 'react'
import {ExternalLink,Radio,X} from 'lucide-react'
import {subjectName} from '../i18n'
import type {Language} from '../types'
import {startLessonAutoOpen,type LessonAutoOpenNotice} from '../services/lessonAutoOpen'
import {automationMessage} from '../services/lessonAutomationMessages'
export {LessonAutoOpenSettings} from './LessonAutomationSettings'
import './LessonAutoOpen.css'

export function LessonAutoOpen({userId,language}:{userId:string;language:Language}){
 const [notice,setNotice]=useState<LessonAutoOpenNotice|null>(null),control=useRef<ReturnType<typeof startLessonAutoOpen>|null>(null),ru=language==='ru'
 useEffect(()=>{const service=startLessonAutoOpen(userId,setNotice);control.current=service;return()=>{service.stop();control.current=null}},[userId])
 if(!notice)return null
 const subject=subjectName(notice.candidate.lesson.subject,language),join=notice.candidate.mode==='join',finished=notice.automation&&['joined','lobby','left','attention','cancelled'].includes(notice.automation.stage)
 const leaveWarning=notice.automation?.stage==='leave-warning',tracking=!!notice.automation?.leaveAt&&['joined','lobby'].includes(notice.automation.stage)
 const seconds=Math.max(0,Math.ceil(((notice.automation?.leaveAt??0)-Date.now())/1000))
 return <aside className="lesson-auto-open-notice" aria-label={ru?'Автоматизация урока':'Автоматизація уроку'}><Radio size={21}/><div><strong>{subject}</strong><p role="status">{leaveWarning?(ru?`Выход из Teams через ${seconds} с`:`Вихід із Teams через ${seconds} с`):notice.automation?automationMessage(notice.automation.stage,notice.automation.reason,ru):notice.blocked?(ru?'Браузер заблокировал открытие. Нажми «Открыть урок».':'Браузер заблокував відкриття. Натисни «Відкрити урок».'):join?(ru?`Автовход в Teams через ${notice.seconds} с`:`Автовхід у Teams через ${notice.seconds} с`):(ru?`Откроется автоматически через ${notice.seconds} с`:`Відкриється автоматично через ${notice.seconds} с`)}</p>{notice.automation?.captionsAvailable===false&&<p>{ru?'Включи живые субтитры в окне Teams, чтобы работали реакции.':'Увімкни живі субтитри у вікні Teams, щоб працювали реакції.'}</p>}<small>{notice.candidate.lesson.startTime}{join?` · Камера: ${notice.candidate.rule.camera?'ON':'OFF'} · ${ru?'Микрофон':'Мікрофон'}: ${notice.candidate.rule.microphone?'ON':'OFF'}`:` · ${new URL(notice.candidate.url).hostname}`}{tracking&&` · ${ru?'Выход':'Вихід'} ${new Date(notice.automation!.leaveAt!).toLocaleTimeString(ru?'ru-RU':'uk-UA',{hour:'2-digit',minute:'2-digit'})}`}</small></div>{!join&&<a className="primary-button" href={notice.candidate.url} target="_blank" rel="noopener noreferrer" onClick={()=>control.current?.cancel()}><ExternalLink size={16}/>{ru?'Открыть урок':'Відкрити урок'}</a>}<button className="secondary-button" onClick={()=>control.current?.cancel()}><X size={16}/>{leaveWarning?(ru?'Остаться на уроке':'Залишитися на уроці'):tracking?(ru?'Отменить автовыход':'Скасувати автовихід'):finished?(ru?'Закрыть':'Закрити'):(ru?'Пропустить':'Пропустити')}</button></aside>
}
