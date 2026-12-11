import {db} from '../database/db'
import {useAppStore} from '../store/useAppStore'
import {applyPdfMarkChange, type PdfAnnotationTarget, type PdfMarkChange} from './pdfAnnotationsModel'
export async function changePdfAnnotations(target: PdfAnnotationTarget, key: string, change: PdfMarkChange) {
 if(!key||key.length>300)throw new Error('PDF ещё не готов / PDF ще не готовий')
 const stale='Документ или профиль изменён. Открой его заново. / Документ або профіль змінено. Відкрий його знову.'
 return db.transaction('rw',[db.books,db.notebooks],async()=>{
  if(useAppStore.getState().userId!==target.userId)throw new Error(stale)
  const table=target.kind==='book'?db.books:db.notebooks
  const row=await table.get(target.id)
  if(!row||row.userId!==target.userId)throw new Error(stale)
  if(target.kind==='notebook'){
   if(!target.fileId||!('fileIds' in row)||!row.fileIds.includes(target.fileId))throw new Error(stale)
  }else if(!('currentPage' in row)||row.fileId!==target.fileId||row.sourceUrl!==target.sourceUrl)throw new Error(stale)
  const current=row.pdfAnnotations?.[key]??[]
  const affected=new Set([...change.remove,...change.add.map(mark=>mark.id)])
  // Build undo from the same committed revision as the write. A live-query
  // render can lag behind rapid undo/redo or changes from another window.
  const reverse:PdfMarkChange={add:current.filter(mark=>affected.has(mark.id)),remove:change.add.map(mark=>mark.id)}
  const pdfAnnotations={...row.pdfAnnotations,[key]:applyPdfMarkChange(current,change)}
  if(useAppStore.getState().userId!==target.userId)throw new Error(stale)
  if(target.kind==='notebook')await db.notebooks.update(target.id,{pdfAnnotations,updatedAt:new Date().toISOString()})
  else await db.books.update(target.id,{pdfAnnotations})
  return reverse
 })
}
