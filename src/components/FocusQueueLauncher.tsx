import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, ListTodo, Play, Target, Trash2 } from 'lucide-react'
import { db } from '../database/db'
import { useTranslation, subjectName } from '../i18n'
import { focusDuration, focusQueue } from '../services/focusModel'
import { startFocusSession, deleteFocusHistory } from '../services/focusSessions'
import { nextFocusLessons } from '../services/focusPriority'
import { homeworkTitle } from '../services/homeworkModel'
import { homeworkRemaining } from '../services/homeworkOverview'
import type { Homework, Subject } from '../types'
import { Modal } from './Modal'
import { FocusModeSwitch } from './FocusModeSwitch'
import type { FocusPresentation } from '../services/focusStrategy'
import './FocusWorkspace.css'

export function FocusQueueLauncher({userId,items,subjects,debtMode=false}:{userId:string;items:Homework[];subjects:Subject[];debtMode?:boolean}) {
  const {language}=useTranslation(),ru=language==='ru',navigate=useNavigate()
  const [open,setOpen]=useState(false),[ids,setIds]=useState<string[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('')
  const guard=useRef(false)
  const [presentation,setPresentation]=useState<FocusPresentation>('classic'),[regionsPerCountry,setRegionsPerCountry]=useState(3)
  const sessions=useLiveQuery(()=>db.focusSessions.where('userId').equals(userId).toArray(),[userId],[])
  const active=sessions.find(s=>s.activeUserId===userId)
  const recent=sessions.filter(s=>s.phase==='finished').sort((a,b)=>b.startedAt-a.startedAt)
  const removeHistory=async(ids?:string[])=>{
    if(guard.current||!window.confirm(ru?'Удалить историю выбранных сессий и их статистику Focus? Задания и активная сессия останутся. Отменить удаление нельзя.':'Видалити історію обраних сесій і їхню статистику Focus? Завдання й активна сесія залишаться. Скасувати видалення неможливо.'))return
    guard.current=true;setBusy(true);setError('')
    try{await deleteFocusHistory(userId,ids)}catch(reason){setError(reason instanceof Error?reason.message:String(reason))}finally{guard.current=false;setBusy(false)}
  }
  const nextLessons=useLiveQuery(()=>open?nextFocusLessons(userId):Promise.resolve({} as Record<string,number>),[open,userId],{} as Record<string,number>)
  const candidates=focusQueue(items,new Date(),debtMode?'debts':'all')
  const openQueue=()=>{setIds(candidates.slice(0,200).map(i=>i.id));setError('');setOpen(true)}
  const move=(index:number,delta:number)=>setIds(previous=>{const next=[...previous];[next[index],next[index+delta]]=[next[index+delta],next[index]];return next})
  const start=async()=>{
    if(guard.current)return;guard.current=true;setBusy(true);setError('')
    try{const session=await startFocusSession(userId,ids,Date.now(),{presentation,regionsPerCountry});setOpen(false);navigate('/homework/focus?session='+session.id)}
    catch(reason){setError(reason instanceof Error?reason.message:String(reason))}
    finally{guard.current=false;setBusy(false)}
  }
  return <>
    <section className="focus-launcher">
      <span className="focus-symbol"><Target size={22}/></span><div><strong>{active?(ru?'Сессия сохранена':'Сесію збережено'):'Focus Mode'}</strong><small>{active?(ru?'Вернитесь к заданию и вашей очереди':'Поверніться до завдання та своєї черги'):(ru?'Одно задание за раз. Работа и перерывы — отдельно.':'Одне завдання за раз. Робота й перерви — окремо.')}</small></div>
      {active?<Link className="primary-button" to={'/homework/focus?session='+active.id}><Play size={16}/>{ru?'Открыть сессию':'Відкрити сесію'}</Link>:<button className="primary-button" disabled={!candidates.length} onClick={openQueue}><ListTodo size={16}/>{debtMode?(ru?'Закрыть долги':'Закрити борги'):(ru?'Собрать очередь':'Скласти чергу')} · {candidates.length}</button>}
    </section>
    {!!recent.length&&<details className="focus-history"><summary>{ru?'Последние сессии':'Останні сесії'} · {recent.length}</summary><div className="focus-history-toolbar"><span>{ru?'Завершённые сессии и статистика Focus':'Завершені сесії та статистика Focus'}</span><button type="button" className="secondary-button danger-soft" disabled={busy} onClick={()=>void removeHistory()}><Trash2 size={15}/>{ru?'Очистить историю':'Очистити історію'}</button></div>{recent.map(s=><div className="focus-history-row" key={s.id}><Link to={'/homework/focus?session='+s.id}><span>{new Date(s.startedAt).toLocaleString(ru?'ru-RU':'uk-UA',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</span><strong>{s.queue.filter(t=>t.result==='done').length} / {s.queue.length}</strong><span>{focusDuration(s.workMs)} · {ru?'работа':'робота'}</span></Link><button type="button" className="icon-button danger-soft" disabled={busy} aria-label={ru?'Удалить сессию':'Видалити сесію'} onClick={()=>void removeHistory([s.id])}><Trash2 size={15}/></button></div>)}</details>}
    {error&&!open&&<p className="hw-error" role="alert">{error}</p>}
    <Modal open={open} onClose={()=>{if(!busy)setOpen(false)}} title={debtMode?(ru?'Очередь долгов':'Черга боргів'):(ru?'Очередь выполнения':'Черга виконання')} wide>
      <div className="focus-planner">
        <div className="strategy-planner-choice"><FocusModeSwitch value={presentation} disabled={busy} onChange={setPresentation}/>{presentation==='strategy'&&<><p>{ru?'Превратите очередь в карту: предметы — области, группы предметов — страны. Выполняйте задания и захватывайте территории.':'Перетворіть чергу на карту: предмети — області, групи предметів — країни. Виконуйте завдання та захоплюйте території.'}</p><label>{ru?'Областей в стране':'Областей у країні'}<select aria-label={ru?'Областей в стране':'Областей у країні'} disabled={busy} value={regionsPerCountry} onChange={e=>setRegionsPerCountry(Number(e.target.value))}>{[2,3,4,5].map(n=><option key={n} value={n}>{n}</option>)}</select></label></>}</div>
        <p>{ru?'Задания из текущих фильтров. Выберите нужные и задайте порядок; запуск не завершает их автоматически.':'Завдання з поточних фільтрів. Оберіть потрібні та задайте порядок; запуск не завершує їх автоматично.'}</p>
        <div className="focus-controls"><button className="secondary-button" disabled={busy} onClick={()=>setIds(candidates.slice(0,200).map(i=>i.id))}>{ru?'Все по сроку':'Усі за терміном'}</button><button className="secondary-button" disabled={busy} onClick={()=>setIds(focusQueue(candidates.filter(i=>ids.includes(i.id)),new Date(),'all',nextLessons).map(i=>i.id))}>{ru?'По следующему уроку':'За наступним уроком'}</button><button className="text-link" disabled={busy} onClick={()=>setIds([])}>{ru?'Снять выбор':'Зняти вибір'}</button></div>
        <small>{ru?'Уроки проверяются на 14 дней вперёд, включая замены и каникулы. Если урока нет — по сроку. До 200 заданий за сессию.':'Уроки перевіряються на 14 днів уперед, включно із замінами та канікулами. Якщо уроку немає — за терміном. До 200 завдань за сесію.'}</small>
        <ol className="focus-planner-list">{[...ids,...candidates.filter(i=>!ids.includes(i.id)).map(i=>i.id)].map(id=>{
          const item=items.find(i=>i.id===id),index=ids.indexOf(id),selected=index>=0
          return <li key={id} data-selected={selected}><label><input type="checkbox" checked={selected} disabled={busy||(!selected&&(ids.length>=200||!item||!homeworkRemaining(item)))} onChange={()=>setIds(previous=>selected?previous.filter(v=>v!==id):[...previous,id])}/><span><strong>{item?homeworkTitle(item,language):(ru?'Задание недоступно':'Завдання недоступне')}</strong><small>{subjectName(subjects.find(s=>s.id===item?.subjectId),language)}{item?.dueDate?' · '+item.dueDate:''}{nextLessons[item?.subjectId??'']?' · '+(ru?'Урок: ':'Урок: ')+new Date(nextLessons[item!.subjectId]).toLocaleString(ru?'ru-RU':'uk-UA',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):''}</small></span></label>{selected&&<div><span>{index+1}</span><button className="icon-button" aria-label={ru?'Выше':'Вище'} disabled={busy||index===0} onClick={()=>move(index,-1)}><ArrowUp size={15}/></button><button className="icon-button" aria-label={ru?'Ниже':'Нижче'} disabled={busy||index===ids.length-1} onClick={()=>move(index,1)}><ArrowDown size={15}/></button></div>}</li>
        })}</ol>
        {error&&<p className="hw-error" role="alert">{error}</p>}
        <footer className="focus-controls"><span>{ru?'Выбрано':'Обрано'}: {ids.length}</span><button className="primary-button" disabled={busy||!ids.length} onClick={()=>void start()}><Play size={16}/>{ru?'Начать выполнение':'Почати виконання'}</button></footer>
      </div>
    </Modal>
  </>
}
