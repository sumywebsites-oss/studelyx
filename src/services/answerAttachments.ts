import {db} from '../database/db'
import {useAppStore} from '../store/useAppStore'

export const ANSWER_ATTACHMENT_LIMIT=10
export async function prepareAnswerAttachment(file:File){
  if(!file.size||file.size>20*1024*1024)throw Error('Файл должен быть от 1 байта до 20 МБ / Файл має бути до 20 МБ')
  const b=new Uint8Array(await file.slice(0,12).arrayBuffer()),s=String.fromCharCode(...b)
  const type=s.startsWith('%PDF-')?'application/pdf':b[0]===0xff&&b[1]===0xd8&&b[2]===0xff?'image/jpeg':b[0]===0x89&&s.slice(1,4)==='PNG'?'image/png':s.startsWith('RIFF')&&s.slice(8,12)==='WEBP'?'image/webp':undefined
  if(!type)throw Error('Поддерживаются PDF, JPG, PNG и WebP / Підтримуються PDF, JPG, PNG та WebP')
  return {id:crypto.randomUUID(),name:file.name.slice(0,240),type,size:file.size,data:new Blob([file],{type}),createdAt:new Date().toISOString()}
}
export async function addAnswerAttachments(userId:string,retained:string[],files:File[]){
  if(retained.length+files.length>ANSWER_ATTACHMENT_LIMIT)throw Error('Не больше 10 вложений / Не більше 10 вкладень')
  const prepared=await Promise.all(files.map(prepareAnswerAttachment))
  return db.transaction('rw',[db.users,db.files],async()=>{
    if(useAppStore.getState().userId!==userId||!await db.users.get(userId))throw Error('Профиль изменился / Профіль змінився')
    const existing=await db.files.bulkGet(retained)
    if(existing.some(f=>!f||f.userId!==userId))throw Error('Вложение недоступно / Вкладення недоступне')
    if(prepared.reduce((n,f)=>n+f.size,0)+existing.reduce((n,f)=>n+(f?.size??0),0)>50*1024*1024)throw Error('Вложения вместе — до 50 МБ / Вкладення разом — до 50 МБ')
    await db.files.bulkAdd(prepared.map(f=>({...f,userId})))
    return prepared.map(f=>f.id)
  })
}
