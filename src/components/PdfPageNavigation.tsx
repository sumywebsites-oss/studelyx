import {useEffect,useRef,useState} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {BookOpen,List,Plus,Trash2} from 'lucide-react'
import type {PDFDocumentProxy} from 'pdfjs-dist'
import {db} from '../database/db'
import type {Language} from '../types'
import type {PdfAnnotationTarget} from '../services/pdfAnnotationsModel'
import {printedLabel,resolvePrintedPage,type PdfNavigationSettings} from '../services/pdfNavigationModel'
import {savePdfNavigation} from '../services/pdfNavigation'
import {Modal} from './Modal'
import './PdfPageNavigation.css'

type OutlineEntry={title:string;dest:unknown;depth:number}
export function PdfPageNavigation({pdf,target,currentPage,language,onNavigate,requestContents,onContentsOpened}:{requestContents?:boolean;onContentsOpened?:()=>void;pdf:PDFDocumentProxy;target?:PdfAnnotationTarget;currentPage:number;language:Language;onNavigate:(page:number)=>void}){
 const ru=language==='ru',t=(r:string,u:string)=>ru?r:u,fingerprint=pdf.fingerprints[0]??'',identity=JSON.stringify(target),alive=useRef(true),pending=useRef(false)
 const data=useLiveQuery(async()=>{if(!target)return {value:undefined};const row=await(target.kind==='book'?db.books:db.notebooks).get(target.id);return {value:row?.userId===target.userId?row.pdfNavigation?.[fingerprint]:undefined}},[identity,fingerprint])
 const value=data?.value,chapters=value?.chapters??[]
 const [labels,setLabels]=useState<string[]|null>(null),[outline,setOutline]=useState<OutlineEntry[]>([]),[open,setOpen]=useState<'numbering'|'contents'>(),[busy,setBusy]=useState(false),[error,setError]=useState(''),[jump,setJump]=useState(''),[anchorPdf,setAnchorPdf]=useState(currentPage),[anchorPrinted,setAnchorPrinted]=useState('1'),[chapterTitle,setChapterTitle]=useState(''),[chapterPage,setChapterPage]=useState(currentPage)
 useEffect(()=>{alive.current=true;let cancelled=false;setLabels(null);setOutline([])
  void pdf.getPageLabels().then(items=>{if(!cancelled)setLabels(items?.length===pdf.numPages&&items.some((s,i)=>s!==String(i+1))?items:null)}).catch(()=>{})
  void pdf.getOutline().then(items=>{const flat:OutlineEntry[]=[];const walk=(list:typeof items,depth:number)=>{if(depth>10)return;for(const item of list??[]){if(flat.length>=500)break;flat.push({title:String(item.title||'—').slice(0,160),dest:item.dest,depth});walk(item.items,depth+1)}};walk(items,0);if(!cancelled)setOutline(flat)}).catch(()=>{})
  return()=>{cancelled=true;alive.current=false}
 },[pdf])
 useEffect(()=>{if(requestContents){setOpen('contents');onContentsOpened?.()}},[requestContents,onContentsOpened])
 const label=printedLabel(currentPage,value?.anchor,labels),mapped=Boolean(value?.anchor||labels)
 const write=async(next:PdfNavigationSettings)=>{if(!target||pending.current||!data)return false;pending.current=true;setBusy(true);setError('');try{await savePdfNavigation(target,fingerprint,next,pdf.numPages,value);return true}catch(reason){if(alive.current)setError(String(reason));return false}finally{pending.current=false;if(alive.current)setBusy(false)}}
 const navigate=(page:number)=>{setOpen(undefined);setError('');onNavigate(page)}
 const go=()=>{const page=resolvePrintedPage(jump,pdf.numPages,value?.anchor,labels);if(page)navigate(page);else setError(t('Номер не найден или повторяется. Используй номер листа PDF.','Номер не знайдено або повторюється. Використай номер аркуша PDF.'))}
 const goOutline=async(dest:unknown)=>{if(pending.current)return;pending.current=true;setBusy(true);setError('');try{const resolved=typeof dest==='string'?await pdf.getDestination(dest):dest;if(!Array.isArray(resolved)||!resolved.length)throw Error(t('У этого пункта нет перехода на страницу.','Цей пункт не має переходу на сторінку.'));const ref=resolved[0],index=typeof ref==='number'?ref:await pdf.getPageIndex(ref);if(!Number.isInteger(index)||index<0||index>=pdf.numPages)throw Error('PDF destination unavailable');if(alive.current)navigate(index+1)}catch(reason){if(alive.current)setError(String(reason))}finally{pending.current=false;if(alive.current)setBusy(false)}}
 return <div className="pdf-page-navigation">
  <span className="pdf-printed-status">{mapped?(label?t('Страница книги: ','Сторінка книги: ')+label:t('Вступительные листы','Вступні аркуші')):t('Номер листа PDF может отличаться от номера в книге','Номер аркуша PDF може відрізнятися від номера у книжці')}</span>
  {mapped&&<form className="pdf-printed-jump" onSubmit={e=>{e.preventDefault();go()}}><input aria-label={t('Номер страницы книги','Номер сторінки книги')} value={jump} onChange={e=>setJump(e.target.value)} maxLength={32} placeholder={t('Стр. книги','Стор. книги')}/><button type="submit" className="secondary-button">Перейти</button></form>}
  {target&&<button type="button" className="secondary-button" onClick={()=>{setAnchorPdf(currentPage);setAnchorPrinted(label&&/^\d+$/.test(label)?label:'1');setError('');setOpen('numbering')}}><BookOpen size={16}/>{t('Нумерация','Нумерація')}</button>}
  <button type="button" className="secondary-button" onClick={()=>{setChapterPage(currentPage);setError('');setOpen('contents')}}><List size={16}/>{t('Параграфы','Параграфи')}</button>
  {!open&&error&&<p role="alert">{error}</p>}
  <Modal open={open!==undefined} onClose={()=>{if(!busy)setOpen(undefined)}} title={open==='numbering'?t('Нумерация страниц книги','Нумерація сторінок книги'):t('Параграфы и оглавление','Параграфи та зміст')} className="pdf-navigation-modal">
   {open==='numbering'?<form onSubmit={async e=>{e.preventDefault();if(await write({chapters,anchor:{pdfPage:anchorPdf,printedPage:Number(anchorPrinted)}}))setOpen(undefined)}}>
    <p>{t('Обложка и вступление остаются в файле. Укажи напечатанный номер на выбранном листе — приложение учтёт смещение. Пометки, закладки и прогресс не перемещаются.','Обкладинка і вступ залишаються у файлі. Вкажи надрукований номер на обраному аркуші — застосунок врахує зсув. Позначки, закладки й прогрес не переміщуються.')}</p>
    <div className="pdf-numbering-fields"><label>{t('Лист PDF','Аркуш PDF')}<input type="number" min={1} max={pdf.numPages} required value={anchorPdf} onChange={e=>setAnchorPdf(Number(e.target.value))}/></label><label>{t('Номер, напечатанный в книге','Номер, надрукований у книжці')}<input type="number" min={1} max={100000} required value={anchorPrinted} onChange={e=>setAnchorPrinted(e.target.value)}/></label></div>
    <small>{t('Пример: лист PDF 14 = страница книги 8. Для двух страниц на листе или пропущенных страниц единое смещение не подходит — используй параграфы.','Приклад: аркуш PDF 14 = сторінка книжки 8. Для двох сторінок на аркуші або пропущених сторінок єдиний зсув не підходить — використовуй параграфи.')}</small>
    <div className="pdf-navigation-actions"><button className="primary-button" disabled={busy||!data}>{t('Сохранить нумерацию','Зберегти нумерацію')}</button>{value?.anchor&&<button type="button" className="secondary-button" disabled={busy} onClick={async()=>{if(await write({chapters}))setOpen(undefined)}}>{t('Сбросить смещение','Скинути зсув')}</button>}</div>
   </form>:<>
    <h3>{t('Оглавление PDF','Зміст PDF')}</h3>
    {outline.length?<div className="pdf-outline-list">{outline.map((item,i)=><button className="text-button" type="button" key={i} disabled={busy||!item.dest} style={{paddingInlineStart:12+Math.min(item.depth,5)*14}} onClick={()=>void goOutline(item.dest)}>{item.title}</button>)}</div>:<p>{t('В файле нет встроенного оглавления. Для сканов добавь свои параграфы ниже.','У файлі немає вбудованого змісту. Для сканів додай власні параграфи нижче.')}</p>}
    <h3>{t('Мои параграфы','Мої параграфи')}</h3>
    <div className="pdf-outline-list">{[...chapters].sort((a,b)=>a.page-b.page).map(item=><div className="pdf-chapter-row" key={item.id}><button className="text-button" type="button" disabled={busy} onClick={()=>navigate(item.page)}><span>{item.title}</span><small>PDF {item.page}{printedLabel(item.page,value?.anchor,labels)?' · '+t('книга ','книжка ')+printedLabel(item.page,value?.anchor,labels):''}</small></button><button className="icon-button" type="button" aria-label={t('Удалить параграф ','Видалити параграф ')+item.title} disabled={busy} onClick={()=>{if(confirm(t('Удалить этот пункт? Страницы и пометки останутся.','Видалити цей пункт? Сторінки й позначки залишаться.')))void write({...value,chapters:chapters.filter(c=>c.id!==item.id)})}}><Trash2 size={16}/></button></div>)}</div>
    {target&&<form className="pdf-chapter-form" onSubmit={async e=>{e.preventDefault();if(await write({...value,chapters:[...chapters,{id:crypto.randomUUID(),title:chapterTitle,page:chapterPage}]}))setChapterTitle('')}}><label>{t('Название параграфа','Назва параграфа')}<input value={chapterTitle} maxLength={160} required onChange={e=>setChapterTitle(e.target.value)} placeholder="§ 1 …"/></label><label>{t('Лист PDF','Аркуш PDF')}<input type="number" min={1} max={pdf.numPages} required value={chapterPage} onChange={e=>setChapterPage(Number(e.target.value))}/></label><button className="primary-button" disabled={busy||!data||chapters.length>=500}><Plus size={16}/>{t('Добавить параграф','Додати параграф')}</button></form>}
   </>}
   {error&&<p role="alert">{error}</p>}
  </Modal>
 </div>
}
