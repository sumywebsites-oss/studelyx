import {useRef,useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {db} from '../database/db'
import {startFocusSession,appendFocusTask} from '../services/focusSessions'
import type {FocusSession} from '../services/focusModel'
import type {Homework,Language} from '../types'
import {homeworkTitle} from '../services/homeworkModel'
import {Modal} from './Modal'
export function useHomeworkFocusStart(userId:string,language:Language){
 const navigate=useNavigate(),ru=language==='ru',guard=useRef(false)
 const [request,setRequest]=useState<{session:FocusSession;item:Homework}>(),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const open=(session:FocusSession)=>{setRequest(undefined);navigate('/homework/focus?session='+encodeURIComponent(session.id))}
 const start=async(item:Homework)=>{
  if(guard.current)return;guard.current=true
  try{
   const active=await db.focusSessions.where('activeUserId').equals(userId).first()
   if(active&&!active.queue.some(t=>t.homeworkId===item.id&&t.result==='pending')){setError('');setRequest({session:active,item});return}
   const session=active??await startFocusSession(userId,[item.id])
   if(!session.queue.some(t=>t.homeworkId===item.id&&t.result==='pending')){setRequest({session,item});return}
   open(session)
  }finally{guard.current=false}
 }
 const prompt=<Modal open={!!request} title={ru?'Уже есть очередь Focus':'Уже є черга Focus'} onClose={()=>!busy&&setRequest(undefined)}><div className="focus-planner"><p>{ru?'Текущая очередь сохранена. Добавить задание в её конец или вернуться к текущей работе?':'Поточну чергу збережено. Додати завдання наприкінці чи повернутися до поточної роботи?'}</p><strong>{request&&homeworkTitle(request.item,language)}</strong><p>{ru?'Добавление в очередь не запускает второй таймер и не отмечает задание выполненным.':'Додавання в чергу не запускає другий таймер і не позначає завдання виконаним.'}</p>{error&&<p role="alert" className="hw-error">{error}</p>}<div className="focus-controls"><button type="button" className="secondary-button" disabled={busy} onClick={()=>request&&open(request.session)}>{ru?'Открыть текущую':'Відкрити поточну'}</button><button type="button" className="primary-button" disabled={busy||!request||request.session.queue.some(t=>t.homeworkId===request.item.id)} onClick={()=>{if(!request||guard.current)return;guard.current=true;setBusy(true);setError('');void appendFocusTask(userId,request.session,request.item.id).then(open).catch(e=>setError(e.message)).finally(()=>{guard.current=false;setBusy(false)})}}>{ru?'Добавить в очередь':'Додати до черги'}</button></div></div></Modal>
 return {start,prompt}
}
