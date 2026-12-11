import { useEffect, useRef, useState } from 'react'
import { saveNotebookContent } from '../services/notebookInk'
import { validateContent, type NotebookContent } from '../services/notebookInkModel'

export function useNotebookCanvas(userId:string,id:string,pageId:string,initial:NotebookContent) {
  const key=`studelyx-notebook-draft:${userId}:${id}:${pageId}`
  const [start]=useState(()=>{
    try { const d=JSON.parse(localStorage.getItem(key) ?? 'null');if(d?.base&&d?.value)return {base:validateContent(d.base),value:validateContent(d.value)} } catch { /* Invalid drafts never replace stored pages. */ }
    return {base:initial,value:initial}
  })
  const [value,setValue]=useState(start.value),[status,setStatus]=useState(''),[error,setError]=useState(''),[revision,setRevision]=useState(0)
  const latest=useRef(start.value),base=useRef(start.base),mounted=useRef(true),running=useRef(false),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),pending=useRef<Promise<boolean>|undefined>(undefined)
  const undo=useRef<NotebookContent[]>([]),redo=useRef<NotebookContent[]>([])
  const dirty=()=>JSON.stringify(latest.current)!==JSON.stringify(base.current)
  const persist=()=>{try{if(dirty())localStorage.setItem(key,JSON.stringify({base:base.current,value:latest.current}));else localStorage.removeItem(key)}catch{if(mounted.current)setError('Не удалось записать резервный черновик / Не вдалося записати резервну чернетку')}}
  const flush=():Promise<boolean>=>{
    if(pending.current)return pending.current
    if(!dirty())return Promise.resolve(true)
    pending.current=(async()=>{
    running.current=true;if(mounted.current){setStatus('saving');setError('')}
    try {
      while(dirty()) {const sending=latest.current; await saveNotebookContent(userId,id,pageId,base.current,sending);base.current=sending;persist()}
      if(mounted.current)setStatus('saved');return true
    }catch(e){persist();if(mounted.current){setError(e instanceof Error?e.message:String(e));setStatus('error')}return false}finally{running.current=false;pending.current=undefined}
    })();return pending.current
  }
  const schedule=()=>{clearTimeout(timer.current);persist();setStatus('pending');timer.current=setTimeout(()=>void flush(),450)}
  const change=(next:NotebookContent)=>{try{next=validateContent(next)}catch(e){setError(String(e));return}if(JSON.stringify(next)===JSON.stringify(latest.current))return;undo.current=[...undo.current.slice(-59),latest.current];redo.current=[];latest.current=next;setValue(next);setRevision(r=>r+1);schedule()}
  const history=(back:boolean)=>{const from=back?undo:redo,to=back?redo:undo;const next=from.current.pop();if(!next)return;to.current.push(latest.current);latest.current=next;setValue(next);setRevision(r=>r+1);schedule()}
  useEffect(()=>{
    mounted.current=true
    if(dirty())timer.current=setTimeout(()=>void flush(),450)
    const warn=(e:BeforeUnloadEvent)=>{if(dirty()){persist();e.preventDefault();e.returnValue=''}}
    window.addEventListener('beforeunload',warn)
    return()=>{mounted.current=false;clearTimeout(timer.current);window.removeEventListener('beforeunload',warn);persist();void flush()}
  // The component is keyed by profile/notebook/page. Do not tear down on every keystroke.
  },[])
  const serialized=JSON.stringify(initial)
  useEffect(()=>{if(!running.current&&!dirty()&&serialized!==JSON.stringify(base.current)){base.current=initial;latest.current=initial;setValue(initial);undo.current=[];redo.current=[];setRevision(r=>r+1)}},[serialized])
  return {value,change,undo:()=>history(true),redo:()=>history(false),canUndo:undo.current.length>0,canRedo:redo.current.length>0,status,error,retry:flush,revision}
}
