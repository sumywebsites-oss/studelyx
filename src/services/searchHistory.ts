import {db} from '../database/db'
import {useAppStore} from '../store/useAppStore'
export async function rememberSearch(userId:string, query:string) {
 const title=query.trim().slice(0,240)
 if(!title||useAppStore.getState().userId!==userId)return
 await db.transaction('rw',db.history,async()=>{
  if(useAppStore.getState().userId!==userId)throw new Error('Профіль змінено / Профиль изменён')
  const rows=await db.history.where('userId').equals(userId).filter(row=>row.type==='search').toArray()
  const matching=rows.filter(row=>row.title.toLocaleLowerCase()===title.toLocaleLowerCase())
  const stale=rows.filter(row=>!matching.includes(row)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(19)
  await db.history.bulkDelete([...matching,...stale].map(row=>row.id))
  await db.history.add({id:crypto.randomUUID(),userId,type:'search',title,createdAt:new Date().toISOString()})
  if(useAppStore.getState().userId!==userId)throw new Error('Профіль змінено / Профиль изменён')
 })
}
export async function clearSearchHistory(userId:string,id?:string) {
 if(useAppStore.getState().userId!==userId)return
 await db.transaction('rw',db.history,async()=>{
  if(useAppStore.getState().userId!==userId)throw new Error('Профіль змінено / Профиль изменён')
  await db.history.where('userId').equals(userId).filter(row=>row.type==='search'&&(!id||row.id===id)).delete()
  if(useAppStore.getState().userId!==userId)throw new Error('Профіль змінено / Профиль изменён')
 })
}
