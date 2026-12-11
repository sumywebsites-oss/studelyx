import {db} from '../database/db'
import {useAppStore} from '../store/useAppStore'
import type {Answer, Language} from '../types'

export interface AnswerDraftFields {subjectId:string;bookId:string;exercise:string;page:string;condition:string;answer:string;steps:string[];explanation:string;note:string;attachmentIds:string[]}
export interface AnswerDraftRecord {id:string;userId:string;original?:Answer;language:Language;fields:AnswerDraftFields;updatedAt:string;revision:string;writer:string;completed?:boolean}
const prefix='studelyx-answer-journal-v1:'
const conflict='Черновик изменился в другом окне. Откройте его заново. / Чернетку змінено в іншому вікні. Відкрийте її знову.'

/** Each editing session journals synchronously before queuing an IndexedDB write.
 * The journal contains text/IDs only; attachment bytes are already in db.files. */
export function answerDraftSession(userId:string,language:Language,original?:Answer,resume?:AnswerDraftRecord) {
  const id=resume?.id??crypto.randomUUID(),writer=crypto.randomUUID(),key=prefix+userId+':'+id+':'+writer
  let expected=resume?.revision,queue:Promise<void>=Promise.resolve()
  return {
    id,
    write(fields:AnswerDraftFields) {
      const next:AnswerDraftRecord={id,userId,language,original,fields:structuredClone(fields),writer,revision:crypto.randomUUID(),updatedAt:new Date().toISOString()}
      // A quota error is surfaced to the editor, never reported as saved.
      localStorage.setItem(key,JSON.stringify({...next,baseRevision:resume?.revision}))
      queue=queue.then(async()=>{await db.transaction('rw',[db.users,db.answerDrafts],async()=>{
        if(useAppStore.getState().userId!==userId||!await db.users.get(userId))throw Error('Профиль изменился / Профіль змінився')
        const current=await db.answerDrafts.get(id)
        if(current?.completed||current?.revision!==expected)throw Error(conflict)
        await db.answerDrafts.put(next);expected=next.revision
      });
        // Only a committed transaction may remove the recovery journal.
        if(JSON.parse(localStorage.getItem(key)||'null')?.revision===next.revision)localStorage.removeItem(key)
      })
      return queue
    },
    async flush(){await queue;return expected?{id,revision:expected}:undefined},
    async finish(){localStorage.removeItem(key);await db.answerDrafts.delete(id)},
  }
}

export async function recoverAnswerDrafts(userId:string) {
  if(!await db.users.get(userId)||useAppStore.getState().userId!==userId)return
  for(const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix+userId+':'))){
    const raw=localStorage.getItem(key);if(!raw)continue
    let entry:AnswerDraftRecord&{baseRevision?:string}
    try{entry=JSON.parse(raw)}catch{continue}
    if(entry.userId!==userId||!entry.id||!entry.writer||!entry.revision||!entry.fields||!Array.isArray(entry.fields.steps)||!Array.isArray(entry.fields.attachmentIds))continue
    const handled=await db.transaction('rw',[db.users,db.answerDrafts],async()=>{
      if(useAppStore.getState().userId!==userId||!await db.users.get(userId))return false
      const current=await db.answerDrafts.get(entry.id)
      if(!current?.completed&&current?.revision!==entry.revision){
        // Never overwrite an independently edited draft during crash recovery.
        const id=current&&current.writer!==entry.writer&&current.revision!==entry.baseRevision?crypto.randomUUID():entry.id
        const {baseRevision:_,...record}=entry
        await db.answerDrafts.put({...record,id})
      }
      return true
    })
    if(handled&&localStorage.getItem(key)===raw)localStorage.removeItem(key)
  }
}

export async function discardAnswerDraft(userId:string,id:string,revision:string) {
  await db.transaction('rw',[db.answerDrafts],async()=>{
    const draft=await db.answerDrafts.get(id)
    if(useAppStore.getState().userId!==userId||draft?.userId!==userId||draft.revision!==revision)throw Error(conflict)
    await db.answerDrafts.put({...draft,completed:true})
  })
}

export function clearAnswerJournals(userId:string){for(const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix+userId+':')))localStorage.removeItem(key)}
