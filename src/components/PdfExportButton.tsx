import {useEffect,useRef,useState} from 'react'
import {Download,X} from 'lucide-react'
import type {PDFDocumentProxy} from 'pdfjs-dist'
import type {PdfMark} from '../services/pdfAnnotationsModel'
import {downloadBlob} from '../services/notebooks'
import {exportAnnotatedPdf} from '../services/exportAnnotatedPdf'
export function PdfExportButton({pdf,marks,ready,title,ru,identity}:{pdf:PDFDocumentProxy|null;marks:PdfMark[];ready:boolean;title:string;ru:boolean;identity:string}){
 const [progress,setProgress]=useState<string>(),[error,setError]=useState(''),request=useRef<AbortController|undefined>(undefined)
 useEffect(()=>()=>{request.current?.abort()},[identity,pdf])
 useEffect(()=>{setProgress(undefined);setError('');request.current=undefined},[identity,pdf])
 const start=async()=>{if(!pdf||request.current)return;const controller=new AbortController();request.current=controller;setProgress('…');setError('');try{const blob=await exportAnnotatedPdf(pdf,structuredClone(marks),controller.signal,(n,total)=>{if(!controller.signal.aborted)setProgress(`${n} / ${total}`)});if(!controller.signal.aborted)downloadBlob(blob,`${title.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,100)} — ${ru?'с пометками':'з позначками'}.pdf`)}catch(e){if(!controller.signal.aborted)setError((ru?'Не удалось создать PDF. Исходный файл не изменён. ':'Не вдалося створити PDF. Початковий файл не змінено. ')+String(e))}finally{if(request.current===controller){request.current=undefined;setProgress(undefined)}}}
 return <div className="pdf-export-controls"><button type="button" disabled={!ready||!pdf||progress!==undefined} onClick={()=>void start()}><Download size={16}/>{progress!==undefined?`${ru?'Экспорт':'Експорт'} ${progress}`:ru?'PDF с пометками':'PDF з позначками'}</button>{progress!==undefined&&<button type="button" onClick={()=>{request.current?.abort();request.current=undefined;setProgress(undefined)}}><X size={16}/>{ru?'Отменить экспорт':'Скасувати експорт'}</button>}<small>{ru?'Новая PDF-копия: пометки объединены со страницами. Оригинал и редактируемые пометки остаются в приложении.':'Нова PDF-копія: позначки об’єднані зі сторінками. Оригінал і редаговані позначки залишаються в застосунку.'}</small>{error&&<p role="alert">{error}</p>}</div>
}
