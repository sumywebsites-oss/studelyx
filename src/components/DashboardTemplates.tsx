import {useRef,useState} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {LayoutTemplate,Plus,Save,Trash2,Download,Upload,Ellipsis} from 'lucide-react'
import {db} from '../database/db'
import {builtinDashboardTemplate} from '../services/dashboardTemplatesModel'
import {MAX_ANIMATED_CANVAS_BYTES} from '../services/dashboardBackground'
import {exportWallpaperCanvas,importWallpaperCanvas} from '../services/wallpaperMedia'
import {removeDashboardTemplate,writeDashboardTemplate} from '../services/dashboardTemplates'
import type {DashboardLayoutDocument,DashboardLayoutTemplate,Language} from '../types'
import {DashboardCanvasThumbnail} from './DashboardCanvasThumbnail'
import {Modal} from './Modal'
import './DashboardTemplates.css'

export function DashboardTemplates({profileId,language,current,onLoad,disabled}:{profileId?:string;language:Language;current:DashboardLayoutDocument;onLoad:(layout:DashboardLayoutDocument)=>void;disabled:boolean}){
 const items=useLiveQuery(async()=>profileId?(await db.settings.where('userId').equals(profileId).first())?.dashboardLayoutTemplates??[]:[],[profileId])??[]
 const [selected,setSelected]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('')
 const [dialog,setDialog]=useState<'create'|DashboardLayoutTemplate|null>(null),[name,setName]=useState(''),[base,setBase]=useState('current')
 const [imported,setImported]=useState<DashboardLayoutDocument|null>(null)
 const [galleryOpen,setGalleryOpen]=useState(false)
 const fileInput=useRef<HTMLInputElement>(null)
 const text=(r:string,u:string,e:string)=>language==='ru'?r:language==='uk'?u:e
 const builtins=[{id:'standard',name:text('Стандартный','Стандартний','Standard'),detail:text('Обычная главная, просторные карточки','Звичайна головна, просторі картки','Default Home with spacious cards')},{id:'compact',name:text('Компактный','Компактний','Compact'),detail:text('Больше полезного на одном экране','Більше корисного на одному екрані','More useful content on one screen')}] as const
 const draftLayout=base==='imported'&&imported?imported:base==='standard'||base==='compact'?builtinDashboardTemplate(base):current
 const perform=async(fn:()=>Promise<void>)=>{if(busy||disabled)return;setBusy(true);setError('');setMessage('');try{await fn()}catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}}
 const load=(id:string,layout:DashboardLayoutDocument)=>{onLoad(layout);setSelected(id);setGalleryOpen(false);setMessage(text('Холст открыт. Нажми «Сохранить» в редакторе, чтобы применить к главной.','Полотно відкрито. Натисни «Зберегти» в редакторі, щоб застосувати до головної.','Canvas opened. Save in the editor to apply it to Home.'));setError('')}
 const download=async(title:string,layout:DashboardLayoutDocument)=>{
  if(busy||disabled)return;setBusy(true)
  try{
   const url=URL.createObjectURL(new Blob([JSON.stringify(await exportWallpaperCanvas(profileId,title,layout),null,2)],{type:'application/json'}))
   const link=document.createElement('a');link.href=url;link.download=(title.replace(/[\\/:*?"<>|]/g,'-').slice(0,80)||'Studelyx')+'.studelyx-canvas.json';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),60_000)
   setMessage(text('Файл холста подготовлен. Его можно открыть через «Импорт холста».','Файл полотна підготовлено. Його можна відкрити через «Імпорт полотна».','Canvas file is ready. Open it again with Import canvas.'));setError('')
  }catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
 }
 const openCreate=()=>{setName('');setBase('current');setImported(null);setError('');setDialog('create')}
 return <>
 <button type="button" className="home-studio-snap dashboard-gallery-trigger" aria-haspopup="dialog" disabled={busy||disabled} onClick={()=>setGalleryOpen(true)}><LayoutTemplate size={17}/>{text('Холсты','Полотна','Canvases')}<span>{items.length+2}</span></button>
 <span className="sr-only" role="status">{!galleryOpen&&message}</span>
 <Modal open={galleryOpen} onClose={()=>!busy&&setGalleryOpen(false)} title={text('Холсты главного экрана','Полотна головного екрана','Home screen canvases')} className="dashboard-gallery-dialog">
 <div className="dashboard-templates">
  <div className="dashboard-gallery-heading"><p>{text('Выбери готовый экран или создай свой. Миниатюры показывают расположение блоков. Экспорт включает фон, текст и ссылки собственных карточек.','Обери готовий екран або створи свій. Мініатюри показують розташування блоків. Експорт включає фон, текст і посилання власних карток.','Choose a preset or create your own. Thumbnails show block positions. Exports include wallpaper, custom card text and links.')}</p><button type="button" className="secondary-button" disabled={busy||disabled} onClick={()=>fileInput.current?.click()}><Upload size={15}/>{text('Импорт холста','Імпорт полотна','Import canvas')}</button></div>
  <input ref={fileInput} type="file" accept=".json,application/json" hidden aria-label={text('Файл холста','Файл полотна','Canvas file')} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;void perform(async()=>{if(file.size>MAX_ANIMATED_CANVAS_BYTES)throw Error(text('Файл слишком большой','Файл завеликий','File is too large'));const data=await importWallpaperCanvas(profileId,JSON.parse(await file.text()));setImported(data.layout);setName(data.name);setBase('imported');setDialog('create')})}}/>
  <div className="dashboard-canvas-gallery">
   {builtins.map(item=>{const layout=builtinDashboardTemplate(item.id);return <article className={'dashboard-canvas-card '+(selected===item.id?'selected':'')} key={item.id}>
    <button type="button" className="dashboard-canvas-open" aria-label={item.name} aria-pressed={selected===item.id} disabled={busy||disabled} onClick={()=>load(item.id,layout)}><DashboardCanvasThumbnail layout={layout} language={language}/><span><strong>{item.name}</strong><small>{item.detail}</small></span></button>
    <footer><small>{text('Системный','Системний','Built in')}</small><button type="button" className="icon-button" aria-label={text('Скачать: ','Завантажити: ','Download: ')+item.name} disabled={busy||disabled} onClick={()=>download(item.name,layout)}><Download size={15}/></button></footer>
   </article>})}
   {items.map(item=><article className={'dashboard-canvas-card '+(selected===item.id?'selected':'')} key={item.id}>
    <button type="button" className="dashboard-canvas-open" aria-label={text('Открыть холст: ','Відкрити полотно: ','Open canvas: ')+item.name} aria-pressed={selected===item.id} disabled={busy||disabled} onClick={()=>load(item.id,item.layout)}><DashboardCanvasThumbnail layout={item.layout} language={language}/><span><strong>{item.name}</strong><small>{text('Мой холст','Моє полотно','My canvas')}</small></span></button>
    <footer><button type="button" className="icon-button" aria-label={text('Скачать: ','Завантажити: ','Download: ')+item.name} disabled={busy||disabled} onClick={()=>download(item.name,item.layout)}><Download size={15}/></button><button type="button" className="icon-button" aria-label={text('Действия с холстом: ','Дії з полотном: ','Canvas actions: ')+item.name} disabled={busy||disabled} onClick={()=>{setName(item.name);setError('');setDialog(item)}}><Ellipsis size={17}/></button></footer>
   </article>)}
   <button type="button" className="dashboard-canvas-new" aria-label={text('Новый холст','Нове полотно','New canvas')} disabled={busy||disabled} onClick={openCreate}><Plus size={30}/><strong>{text('Новый холст','Нове полотно','New canvas')}</strong><small>{text('Название и основа','Назва та основа','Name and starting layout')}</small></button>
  </div>
  {message&&<p role="status">{message}</p>}{error&&!dialog&&<p role="alert">{error}</p>}
 </div>
 </Modal>
 <Modal open={!!dialog} onClose={()=>!busy&&setDialog(null)} title={dialog==='create'?text('Новый холст','Нове полотно','New canvas'):text('Настроить холст','Налаштувати полотно','Canvas options')} className="canvas-template-dialog">
  <div className="canvas-template-body">
   <label>{text('Название холста','Назва полотна','Canvas name')}<input maxLength={80} value={name} disabled={busy} onChange={e=>setName(e.target.value)} placeholder={text('Например, Мой учебный день','Наприклад, Мій навчальний день','For example, My school day')}/></label>
   {dialog==='create'?<><label>{text('Основа','Основа','Starting layout')}<select aria-label={text('Основа','Основа','Starting layout')} value={base} disabled={busy} onChange={e=>setBase(e.target.value)}><option value="current">{text('Текущий холст редактора','Поточне полотно редактора','Current editor canvas')}</option>{builtins.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}{imported&&<option value="imported">{text('Из файла','З файлу','From file')}</option>}</select></label><DashboardCanvasThumbnail layout={draftLayout} language={language}/></>:dialog&&<DashboardCanvasThumbnail layout={dialog.layout} language={language}/>}
   {error&&<p role="alert">{error}</p>}
   <div className="canvas-template-actions">
    <button type="button" className="secondary-button" disabled={busy||!name.trim()} onClick={()=>download(name,dialog==='create'?draftLayout:dialog?dialog.layout:current)}><Download size={16}/>{text('Скачать JSON','Завантажити JSON','Download JSON')}</button>
    {dialog==='create'?<button type="button" className="primary-button" disabled={busy||!name.trim()||!profileId||items.length>=50} onClick={()=>profileId&&void perform(async()=>{const id=await writeDashboardTemplate(profileId,name,draftLayout);load(id,draftLayout);setDialog(null)})}><Plus size={16}/>{text('Создать холст','Створити полотно','Create canvas')}</button>:dialog&&<>
     <button type="button" className="primary-button" disabled={busy||!profileId||!name.trim()} onClick={()=>profileId&&void perform(async()=>{await writeDashboardTemplate(profileId,name,dialog.layout,dialog);setDialog(null);setMessage(text('Название сохранено','Назву збережено','Name saved'))})}><Save size={16}/>{text('Сохранить название','Зберегти назву','Save name')}</button>
     <button type="button" className="secondary-button" disabled={busy||!profileId||!name.trim()} onClick={()=>profileId&&void perform(async()=>{await writeDashboardTemplate(profileId,name,current,dialog);setDialog(null);setMessage(text('Холст обновлён из редактора','Полотно оновлено з редактора','Canvas updated from editor'))})}>{text('Обновить из редактора','Оновити з редактора','Update from editor')}</button>
     <button type="button" className="secondary-button danger-soft" disabled={busy||!profileId} onClick={()=>profileId&&window.confirm(text('Удалить этот сохранённый холст?','Видалити це збережене полотно?','Delete this saved canvas?'))&&void perform(async()=>{await removeDashboardTemplate(profileId,dialog);setDialog(null);setSelected('');setMessage(text('Холст удалён','Полотно видалено','Canvas deleted'))})}><Trash2 size={16}/>{text('Удалить холст','Видалити полотно','Delete canvas')}</button>
    </>}
   </div>
  </div>
 </Modal>
 </>
}
