import {lazy,Suspense,useEffect,useState} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {Download,FileText,Trash2,ZoomIn,ZoomOut} from 'lucide-react'
import {db} from '../database/db'
import type {FileRecord,Language} from '../types'
import {Modal} from './Modal'
import {downloadBlob} from '../services/notebooks'
const PdfViewer=lazy(()=>import('./PdfBookViewer').then(m=>({default:m.PdfBookViewer})))
function useBlobUrl(blob?:Blob){const[url,setUrl]=useState('');useEffect(()=>{if(!blob)return;const value=URL.createObjectURL(blob);setUrl(value);return()=>URL.revokeObjectURL(value)},[blob]);return url}
function Thumb({file}:{file:FileRecord}){const url=useBlobUrl(file.data);return file.type.startsWith('image/')?<img src={url||undefined} alt=""/>:<FileText size={26}/>}
function Preview({file,language}:{file:FileRecord;language:Language}){
 const url=useBlobUrl(file.data),[zoom,setZoom]=useState(100),ru=language==='ru'
 return <div className="answer-attachment-preview"><div className="answer-attachment-tools"><button type="button" className="secondary-button" onClick={()=>downloadBlob(file.data,file.name)}><Download size={16}/>{ru?'Скачать':'Завантажити'}</button>{file.type.startsWith('image/')&&<><button type="button" className="icon-button" disabled={zoom<=50} aria-label={ru?'Уменьшить фото':'Зменшити фото'} onClick={()=>setZoom(z=>z-25)}><ZoomOut size={17}/></button><span>{zoom}%</span><button type="button" className="icon-button" disabled={zoom>=300} aria-label={ru?'Увеличить фото':'Збільшити фото'} onClick={()=>setZoom(z=>z+25)}><ZoomIn size={17}/></button></>}</div>
 {url&&(file.type==='application/pdf'?<Suspense fallback={<p role="status">{ru?'Открываем PDF…':'Відкриваємо PDF…'}</p>}><PdfViewer url={url} title={file.name} initialPage={1} pageCountHint={1} language={language} onPageChange={()=>{}}/></Suspense>:<div className="answer-image-scroll"><img src={url} alt={file.name} style={{width:`${zoom}%`}}/></div>)}
 </div>
}
export function AnswerAttachments({userId,ids,language,onRemove}:{userId:string;ids:string[];language:Language;onRemove?:(id:string)=>void}){
 const files=useLiveQuery(async()=>{const records=await db.files.bulkGet(ids);return records.filter((f):f is FileRecord=>!!f&&f.userId===userId&&f.data instanceof Blob&&['image/png','image/jpeg','image/webp','application/pdf'].includes(f.type))},[userId,ids.join('|')])
 const [selected,setSelected]=useState(''),ru=language==='ru',file=files?.find(f=>f.id===selected)
 if(!ids.length)return null
 return <div className="answer-attachments"><div className="answer-attachment-grid">{ids.map(id=>{const f=files?.find(f=>f.id===id);return <div className="answer-attachment-item" key={id}><button type="button" disabled={!f} onClick={()=>setSelected(id)} aria-label={f?(ru?'Открыть вложение: ':'Відкрити вкладення: ')+f.name:ru?'Файл недоступен':'Файл недоступний'}>{f?<><Thumb file={f}/><span>{f.name}</span><small>{(f.size/1024/1024).toFixed(1)} MB</small></>:<span>{files?(ru?'Файл недоступен на устройстве':'Файл недоступний на пристрої'):'…'}</span>}</button>{onRemove&&<button type="button" className="icon-button danger-soft" aria-label={(ru?'Убрать вложение: ':'Прибрати вкладення: ')+(f?.name??id)} onClick={()=>onRemove(id)}><Trash2 size={15}/></button>}</div>})}</div><Modal open={!!file} title={file?.name??''} onClose={()=>setSelected('')} wide className="answer-attachment-dialog">{file&&<Preview key={file.id} file={file} language={language}/>}</Modal></div>
}
