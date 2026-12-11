import { db } from '../database/db'
import { useAppStore } from '../store/useAppStore'
import { pageMetadata } from './notebookPagesModel'
import { textStyle, textRuns, notebookLayers, validStroke, validateContent, type NotebookContent } from './notebookInkModel'
import type { Notebook } from '../types'
export const notebookContent = (n: Notebook, index: number): NotebookContent => {
  const ink=n.pageMeta?.[index]?.ink
  const style=textStyle(n.pageMeta?.[index]?.textStyle),text=n.pages[index]??''
  return {text,ink:Array.isArray(ink)?ink.slice(0,1000).filter(validStroke):[],textStyle:style,layers:notebookLayers(n.pageMeta?.[index]?.layers),runs:textRuns(text,n.pageMeta?.[index]?.runs,style)}
}
/** Compare only the edited page's content. Other pages, titles, paper and PDF marks may change independently. */
export async function saveNotebookContent(userId:string,id:string,pageId:string,expected:NotebookContent,next:NotebookContent) {
  const safe=validateContent(next)
  return db.transaction('rw',[db.users,db.notebooks],async()=>{
    const n=await db.notebooks.get(id)
    if(useAppStore.getState().userId!==userId || !await db.users.get(userId) || !n || n.userId!==userId)throw new Error('Профиль изменён / Профіль змінено')
    const meta=pageMetadata(n),index=meta.findIndex(p=>p.id===pageId)
    if(index>=0 && JSON.stringify(notebookContent(n,index))===JSON.stringify(safe))return safe
    if(index<0 || JSON.stringify(notebookContent(n,index))!==JSON.stringify(expected))throw new Error('Страница изменена в другом окне. Черновик сохранён отдельно. / Сторінку змінено в іншому вікні. Чернетку збережено окремо.')
    const pages=[...n.pages];pages[index]=safe.text;meta[index]={...meta[index],ink:safe.ink,textStyle:safe.textStyle,layers:safe.layers,runs:safe.runs}
    await db.notebooks.update(id,{pages,pageMeta:meta,updatedAt:new Date().toISOString()})
    if(useAppStore.getState().userId!==userId)throw new Error('Профиль изменён / Профіль змінено')
    return safe
  })
}
