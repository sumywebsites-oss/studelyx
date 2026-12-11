import {useEffect,useState} from 'react'
import {Capacitor,registerPlugin} from '@capacitor/core'
import {LocalNotifications} from '@capacitor/local-notifications'
import {onAuthStateChanged} from 'firebase/auth'
import {doc,deleteDoc,serverTimestamp,setDoc} from 'firebase/firestore'
import {db} from '../database/db'
import {firebaseAuth,firestore} from '../services/firebase'
import {useAppStore} from '../store/useAppStore'
import type {Language} from '../types'

const native=registerPlugin<{token():Promise<{token:string}>;configure(options:{uid:string;binding:string;language?:string}):Promise<void>}>('LessonCallPush')
const storageKey='studelyx-lesson-call-phone'
interface Binding {uid:string;userId:string;id:string}
function saved():Binding|undefined{try{return JSON.parse(localStorage.getItem(storageKey)||'null')??undefined}catch{return undefined}}
const android=Capacitor.getPlatform()==='android'
let version=0
async function disable(){
  version++
  const active=saved()
  localStorage.removeItem(storageKey)
  await native.configure({uid:'',binding:''})
  if(active&&firebaseAuth.currentUser?.uid===active.uid)await deleteDoc(doc(firestore,'users',active.uid,'lessonCallDevices',active.id)).catch(()=>{})
}
async function register(userId:string,language:Language,existing?:Binding){
  const run=++version
  const account=await db.syncAccounts.where('userId').equals(userId).first()
  const uid=account?.accountId
  const valid=()=>version===run&&useAppStore.getState().userId===userId&&firebaseAuth.currentUser?.uid===uid
  if(!uid||!valid())throw Error('account')
  if(!existing&&(await LocalNotifications.requestPermissions()).display!=='granted')throw Error('permission')
  const {token}=await native.token()
  if(!valid())return
  const id=existing?.id??crypto.randomUUID()
  const ref=doc(firestore,'users',uid,'lessonCallDevices',id)
  await setDoc(ref,{token,updatedAt:serverTimestamp()})
  if(!valid())return
  localStorage.setItem(storageKey,JSON.stringify({uid,userId,id}))
  await native.configure({uid,binding:id,language})
}
export function watchLessonCallPhone(){
  if(!android)return ()=>{}
  async function refresh(){
    const b=saved()
    if(!b)return
    await firebaseAuth.authStateReady()
    if(saved()?.id!==b.id)return
    if(useAppStore.getState().userId!==b.userId||firebaseAuth.currentUser?.uid!==b.uid){await disable();return}
    await register(b.userId,useAppStore.getState().language,b)
  }
  const sync=()=>{void refresh().catch(()=>{})}
  const stopAuth=onAuthStateChanged(firebaseAuth,sync)
  const stopStore=useAppStore.subscribe((a,b)=>{if(a.userId!==b.userId||a.language!==b.language)sync()})
  window.addEventListener('focus',sync)
  return ()=>{stopAuth();stopStore();window.removeEventListener('focus',sync)}
}
export function LessonCallPhone({userId,language}:{userId:string;language:Language}){
  const [enabled,setEnabled]=useState(()=>saved()?.userId===userId),[busy,setBusy]=useState(false),[error,setError]=useState('')
  useEffect(()=>{setEnabled(saved()?.userId===userId)},[userId])
  if(!android)return null
  const t=(ru:string,uk:string,en:string)=>language==='ru'?ru:language==='uk'?uk:en
  async function change(){
    setBusy(true);setError('')
    try{if(enabled)await disable();else await register(userId,language);setEnabled(saved()?.userId===userId)}
    catch{setError(t('Проверь вход в аккаунт, сеть и разрешение на уведомления.','Перевір вхід в акаунт, мережу й дозвіл на сповіщення.','Check your sign-in, network and notification access.'))}
    finally{setBusy(false)}
  }
  return <section className="settings-card"><h3>{t('Когда вызывают в Teams','Коли викликають у Teams','When called on in Teams')}</h3>
    <p>{t('Используй тот же аккаунт, что и на компьютере.','Використовуй той самий акаунт, що й на комп’ютері.','Use the same account as on your computer.')}</p>
    <button type="button" className="secondary-button" aria-pressed={enabled} disabled={busy} onClick={()=>void change()}>{enabled?t('Отключить на телефоне','Вимкнути на телефоні','Turn off on this phone'):t('Получать на этом телефоне','Отримувати на цьому телефоні','Notify this phone')}</button>
    {error&&<p role="alert">{error}</p>}</section>
}

