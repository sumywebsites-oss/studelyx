import {db} from '../database/db'
import {useAppStore} from '../store/useAppStore'
import type {PdfAnnotationTarget} from './pdfAnnotationsModel'
import {validatePdfNavigation,type PdfNavigationSettings} from './pdfNavigationModel'
export async function savePdfNavigation(target:PdfAnnotationTarget,fingerprint:string,value:PdfNavigationSettings,pages:number,expected?:PdfNavigationSettings){
 const next=validatePdfNavigation(value,pages)
 if(!fingerprint||fingerprint.length>300)throw Error('PDF ещё не готов / PDF ще не готовий')
 return db.transaction('rw',[db.books,db.notebooks],async()=>{
  const stale='Документ или профиль изменился. Открой его заново. / Документ або профіль змінився. Відкрий його знову.'
  if(useAppStore.getState().userId!==target.userId)throw Error(stale)
  const row=await(target.kind==='book'?db.books:db.notebooks).get(target.id)
  if(!row||row.userId!==target.userId)throw Error(stale)
  if(target.kind==='book'){if(!('currentPage'in row)||row.fileId!==target.fileId||row.sourceUrl!==target.sourceUrl)throw Error(stale)}
  else if(!target.fileId||!('fileIds'in row)||!row.fileIds.includes(target.fileId))throw Error(stale)
  if(JSON.stringify(row.pdfNavigation?.[fingerprint])!==JSON.stringify(expected))throw Error('Настройки уже изменены в другом окне. Повтори действие. / Налаштування вже змінено в іншому вікні. Повтори дію.')
  const pdfNavigation={...row.pdfNavigation,[fingerprint]:next}
  if(useAppStore.getState().userId!==target.userId)throw Error(stale)
  if(target.kind==='book')await db.books.update(target.id,{pdfNavigation});else await db.notebooks.update(target.id,{pdfNavigation,updatedAt:new Date().toISOString()})
 })
}
