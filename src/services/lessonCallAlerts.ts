import {doc,serverTimestamp,setDoc} from 'firebase/firestore'
import {db} from '../database/db'
import {useAppStore} from '../store/useAppStore'
import {recordNotificationHistory} from './notificationHistory'
import {sendDesktopNotification} from './desktopBackground'
import {firebaseAuth,firestore} from './firebase'

export async function notifyLessonCall(userId:string,key:string,at:number){
  const current=()=>useAppStore.getState().userId===userId
  if(!current())return
  const language=useAppStore.getState().language
  const body=language==='ru'?'Кажется, тебя вызывают на уроке.':language==='uk'?'Схоже, тебе викликають на уроці.':'You may have been called on in class.'
  const sourceKey='lesson-call:'+key+':'+at
  await Promise.allSettled([
    recordNotificationHistory({userId,type:'lesson',title:'Studelyx · Teams',body,sourceKey,actionPath:'/schedule'}),
    sendDesktopNotification({title:'Studelyx · Teams',body,key:sourceKey,path:'/schedule'}),
  ])
  const account=await db.syncAccounts.where('userId').equals(userId).first()
  if(!current()||!account||firebaseAuth.currentUser?.uid!==account.accountId||Date.now()-at>90000)return
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sourceKey))
  const id=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
  if(!current()||firebaseAuth.currentUser?.uid!==account.accountId)return
  await setDoc(doc(firestore,'users',account.accountId,'lessonCallAlerts',id),{kind:'called-on',at,createdAt:serverTimestamp()})
}

