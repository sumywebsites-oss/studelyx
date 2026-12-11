import {createContext, useContext, useEffect, useRef, useState, type PointerEvent} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {Eraser, Hand, Highlighter, Pencil, Redo2, Type, Undo2} from 'lucide-react'
import {db} from '../database/db'
import {changePdfAnnotations} from '../services/pdfAnnotations'
import {pdfUnit, type PdfAnnotationTarget, type PdfMark, type PdfMarkChange, type PdfPoint} from '../services/pdfAnnotationsModel'
import type {Language} from '../types'
import { ColorPicker } from './ColorPicker'
import './PdfAnnotations.css'

type Tool='read'|'pen'|'marker'|'text'|'eraser'
export function usePdfAnnotations(target: PdfAnnotationTarget|undefined, fingerprint: string, language:Language) {
 const key=fingerprint?(target?.kind==='notebook'?target.fileId+':':'')+fingerprint:''
 const identity=JSON.stringify([target,key]),identityRef=useRef(identity);identityRef.current=identity
 const [tool,setTool]=useState<Tool>('read'),[color,setColor]=useState('#1d4ed8'),[width,setWidth]=useState(3)
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false)
 const [undo,setUndo]=useState<PdfMarkChange[]>([]),[redo,setRedo]=useState<PdfMarkChange[]>([])
 const pending=useRef(false)
 const marks=useLiveQuery(async()=>{
  if(!target||!key)return []
  const row=await (target.kind==='book'?db.books:db.notebooks).get(target.id)
  return row?.userId===target.userId?row.pdfAnnotations?.[key]??[]:[]
 },[identity])
 useEffect(()=>{setTool('read');setUndo([]);setRedo([]);setError('');setSaved(false)},[identity])
 const perform=async(change:PdfMarkChange,history:'new'|'undo'|'redo'='new')=>{
  if(!target||!key||pending.current)return false
  const session=identity
  pending.current=true;setBusy(true);setError('');setSaved(false)
  try{
   const reverse=await changePdfAnnotations(target,key,change)
   if(identityRef.current!==session)return false
   if(history==='new'){setUndo(s=>[...s.slice(-99),reverse]);setRedo([])}
   else if(history==='undo'){setUndo(s=>s.slice(0,-1));setRedo(s=>[...s,reverse])}
   else{setRedo(s=>s.slice(0,-1));setUndo(s=>[...s,reverse])}
   setSaved(true);return true
  }catch(reason){if(identityRef.current===session)setError(String(reason));return false}
  finally{pending.current=false;setBusy(false)}
 }
 return {tool,setTool,color,setColor,width,setWidth,busy,error,saved,marks:marks??[],ready:!!target&&!!key&&marks!==undefined,ru:language==='ru',perform,
  canUndo:!!undo.length,canRedo:!!redo.length,undo:()=>perform(undo.at(-1)!, 'undo'),redo:()=>perform(redo.at(-1)!,'redo')}
}
type Controller=ReturnType<typeof usePdfAnnotations>
export const PdfAnnotationsContext=createContext<Controller|undefined>(undefined)

export function PdfAnnotationToolbar({controller:a,onEdit}:{controller:Controller;onEdit:()=>void}) {
 const label=a.ru?{read:'Чтение',pen:'Ручка',marker:'Маркер',text:'Текст',eraser:'Ластик'}:{read:'Читання',pen:'Ручка',marker:'Маркер',text:'Текст',eraser:'Гумка'}
 const icons={read:Hand,pen:Pencil,marker:Highlighter,text:Type,eraser:Eraser}
 return <section className="pdf-annotation-toolbar" aria-label={a.ru?'Пометки в PDF':'Позначки у PDF'}>
  <div className="pdf-annotation-tools" role="group" aria-label={a.ru?'Инструмент':'Інструмент'}>{(Object.keys(icons) as Tool[]).map(tool=>{const Icon=icons[tool];return <button type="button" key={tool} aria-pressed={a.tool===tool} disabled={!a.ready||a.busy} onClick={()=>{a.setTool(tool);if(tool==='marker')a.setColor('#facc15');if((tool==='pen'||tool==='text')&&a.color==='#facc15')a.setColor('#1d4ed8');if(tool!=='read')onEdit()}}><Icon size={16}/>{label[tool]}</button>})}</div>
  <div className="pdf-annotation-options"><ColorPicker compact label={a.ru?'Цвет пометки':'Колір позначки'} value={a.color} onChange={a.setColor}/><label>{a.ru?'Толщина':'Товщина'}<select aria-label={a.ru?'Толщина линии':'Товщина лінії'} value={a.width} onChange={e=>a.setWidth(Number(e.target.value))}>{[2,3,5,8].map(n=><option key={n}>{n}</option>)}</select></label>
  <button type="button" aria-label={a.ru?'Отменить пометку':'Скасувати позначку'} disabled={!a.canUndo||a.busy} onClick={()=>void a.undo()}><Undo2 size={17}/></button><button type="button" aria-label={a.ru?'Повторить пометку':'Повторити позначку'} disabled={!a.canRedo||a.busy} onClick={()=>void a.redo()}><Redo2 size={17}/></button></div>
  <small role="status">{a.busy?(a.ru?'Сохранение…':'Збереження…'):a.saved?(a.ru?'Пометки сохранены':'Позначки збережено'):(a.ru?'Пометки сохраняются отдельно от исходного PDF. Маркером можно рисовать и на сканах.':'Позначки зберігаються окремо від початкового PDF. Маркер працює і на сканах.')}</small>
  {a.error&&<p role="alert">{a.error}</p>}
 </section>
}

export function PdfAnnotationLayer({page}:{page:number}) {
 const a=useContext(PdfAnnotationsContext)
 const svgRef=useRef<SVGSVGElement>(null),points=useRef<PdfPoint[]>([]),pointer=useRef<number|null>(null)
 const [draft,setDraft]=useState<PdfMark>(),[text,setText]=useState(''),[anchor,setAnchor]=useState<PdfPoint>(),[height,setHeight]=useState(1000)
 useEffect(()=>{const svg=svgRef.current;if(!svg)return;const resize=()=>{const box=svg.getBoundingClientRect();if(box.width)setHeight(1000*box.height/box.width)};resize();const observer=new ResizeObserver(resize);observer.observe(svg);return()=>observer.disconnect()},[])
 useEffect(()=>{setDraft(undefined);points.current=[];pointer.current=null;setAnchor(undefined);setText('')},[page,a?.tool])
 if(!a)return null
 const point=(event:PointerEvent)=>{const rect=svgRef.current!.getBoundingClientRect();return{x:pdfUnit((event.clientX-rect.left)/rect.width),y:pdfUnit((event.clientY-rect.top)/rect.height)}}
 const mark=(position:PdfPoint):PdfMark=>({id:crypto.randomUUID(),page,kind:a.tool==='marker'?'marker':a.tool==='text'?'text':'pen',color:a.color,width:a.tool==='marker'?a.width*4:a.width,points:[position]})
 const down=(event:PointerEvent<SVGSVGElement>)=>{
  if(a.tool==='read'||a.busy||!a.ready||event.button!==0)return
  event.stopPropagation();event.preventDefault()
  if(a.tool==='eraser'){const id=(event.target as Element).closest('[data-mark]')?.getAttribute('data-mark');if(id)void a.perform({add:[],remove:[id]});return}
  if(a.tool==='text'){if(!anchor){setAnchor(point(event));setText('')}return}
  pointer.current=event.pointerId;points.current=[point(event)];setDraft(mark(points.current[0]));event.currentTarget.setPointerCapture(event.pointerId)
 }
 const finish=(event:PointerEvent<SVGSVGElement>,cancel=false)=>{
  if(pointer.current!==event.pointerId)return
  pointer.current=null;event.stopPropagation()
  if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId)
  if(!cancel&&draft){const completed={...draft,points:[...points.current]};void a.perform({add:[completed],remove:[]}).then(ok=>{if(ok)setDraft(undefined)})}else setDraft(undefined)
 }
 const render=(m:PdfMark)=>{
  if(m.kind==='highlight')return <g key={m.id} data-mark={m.id} className="pdf-mark" fill={m.color} opacity=".32">{m.rects?.map((r,i)=><rect key={i} x={r.x*1000} y={r.y*height} width={r.width*1000} height={r.height*height}/>)}</g>
  if(m.kind==='text')return <text key={m.id} data-mark={m.id} className="pdf-mark" x={m.points[0].x*1000} y={m.points[0].y*height} fontSize={Math.max(18,m.width*8)} fill={m.color} dominantBaseline="hanging">{m.text?.split('\n').map((line,i)=><tspan key={i} x={m.points[0].x*1000} dy={i?'1.2em':0}>{line}</tspan>)}</text>
  const p=m.points.length===1?[m.points[0],{...m.points[0],x:m.points[0].x+.0001}]:m.points
  return <polyline key={m.id} data-mark={m.id} className="pdf-mark" points={p.map(p=>`${p.x*1000},${p.y*height}`).join(' ')} fill="none" stroke={m.color} strokeWidth={m.width} strokeLinecap="round" strokeLinejoin="round" opacity={m.kind==='marker'?.3:1}/>
 }
 return <div className="pdf-annotations" data-tool={a.tool} data-page={page}>
  <svg ref={svgRef} viewBox={`0 0 1000 ${height}`} preserveAspectRatio="none" aria-label={a.ru?'Слой пометок':'Шар позначок'} onPointerDown={down} onPointerMove={event=>{
   if(pointer.current!==event.pointerId||!draft)return
   event.stopPropagation()
   if(points.current.length<10000){points.current.push(point(event));setDraft({...draft,points:[...points.current]})}
  }} onPointerUp={event=>finish(event)} onPointerCancel={event=>finish(event,true)}>{a.marks.filter(m=>m.page===page).map(render)}{draft&&render(draft)}</svg>
  {anchor&&<form className="pdf-text-editor" style={{left:`${Math.min(anchor.x,.58)*100}%`,top:`${Math.min(anchor.y,.7)*100}%`}} onPointerDown={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();if(text.trim())void a.perform({add:[{...mark(anchor),kind:'text',text:text.trim()}],remove:[]}).then(ok=>{if(ok){setAnchor(undefined);setText('')}})}}><textarea autoFocus aria-label={a.ru?'Текст на странице':'Текст на сторінці'} value={text} maxLength={2000} onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();setAnchor(undefined)}}}/><div><button type="submit" disabled={a.busy||!text.trim()}>{a.ru?'Добавить':'Додати'}</button><button type="button" onClick={()=>setAnchor(undefined)}>{a.ru?'Отмена':'Скасувати'}</button></div></form>}
 </div>
}

export function highlightPdfSelection(root:HTMLElement,a:Controller) {
 const selection=window.getSelection()
 if(!selection?.rangeCount||selection.isCollapsed||!root.contains(selection.anchorNode)||!root.contains(selection.focusNode))return
 const range=selection.getRangeAt(0),add:PdfMark[]=[]
 root.querySelectorAll<HTMLElement>('.pdf-page-content').forEach(content=>{
  const layer=content.querySelector<HTMLElement>('.pdf-annotations'),page=Number(layer?.dataset.page),box=content.getBoundingClientRect()
  if(!page||!box.width||!range.intersectsNode(content))return
  const rects=Array.from(range.getClientRects()).filter(r=>r.width>0&&r.height>0&&r.left>=box.left-1&&r.right<=box.right+1&&r.top>=box.top-1&&r.bottom<=box.bottom+1).map(r=>({x:pdfUnit((r.left-box.left)/box.width),y:pdfUnit((r.top-box.top)/box.height),width:pdfUnit(r.width/box.width),height:pdfUnit(r.height/box.height)}))
  if(rects.length)add.push({id:crypto.randomUUID(),page,kind:'highlight',color:a.color,width:3,points:[{x:rects[0].x,y:rects[0].y}],rects})
 })
 if(add.length)void a.perform({add,remove:[]}).then(ok=>{if(ok)selection.removeAllRanges()})
}
