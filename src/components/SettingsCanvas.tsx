import {useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties,type ReactNode,type PointerEvent as ReactPointerEvent} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {GripVertical,Maximize2,Move,RotateCcw,Save,Undo2,Redo2,X,Columns2,Eye,MousePointer2,SlidersHorizontal} from 'lucide-react'
import {db} from '../database/db'
import {cleanSettingsLayouts,cleanSettingsTemplates,validSettingsTemplates,clampSettingsRect,compactSettingsLayout,completeSettingsLayout,overlappingSettingsBlocks,type SettingsBlockRect,type SettingsScopeLayout,type SettingsLayoutTemplate} from '../services/settingsLayoutModel'
import {saveSettingsScopeLayout} from '../services/settingsLayouts'
import type {Language} from '../types'
import './SettingsCanvas.css'

type Draft={layout:SettingsScopeLayout;expected?:SettingsScopeLayout;reset:boolean;templates?:SettingsLayoutTemplate[];expectedTemplates?:SettingsLayoutTemplate[]}
const draftKey=(userId:string,scope:string)=>`studelyx:settings-layout-draft:${userId}:${scope}`
function readDraft(userId:string,scope:string):Draft|null {
 try {const value=JSON.parse(sessionStorage.getItem(draftKey(userId,scope))??'null');if(!value)return null
  const layout=cleanSettingsLayouts({version:1,scopes:{[scope]:value.layout}}).scopes[scope]
  if(!layout)return null
  if(value.templates!==undefined&&(!validSettingsTemplates(value.templates)||!validSettingsTemplates(value.expectedTemplates)))return null
  return {layout,expected:cleanSettingsLayouts({version:1,scopes:{[scope]:value.expected}}).scopes[scope],reset:value.reset===true,...(value.templates?{templates:cleanSettingsTemplates(value.templates),expectedTemplates:cleanSettingsTemplates(value.expectedTemplates)}:{})}
 }catch{return null}
}

/** The actual form nodes stay mounted: entering the editor never resets their values. */
export function SettingsCanvas({userId,scope,language,children,className='',studio=false}:{userId:string;scope:string;language:Language;children:ReactNode;className?:string;studio?:boolean}){
 const ru=language==='ru',tr=(r:string,u:string)=>ru?r:u
 const root=useRef<HTMLDivElement>(null),toolbar=useRef<HTMLDivElement>(null)
 const viewport=useRef<HTMLDivElement>(null)
 const [viewportWidth,setViewportWidth]=useState(600),[zoomMode,setZoomMode]=useState<number|'fit'>('fit')
 const [preview,setPreview]=useState(false),[properties,setProperties]=useState(false)
 const zoom=zoomMode==='fit'?Math.max(.1,Math.min(1,viewportWidth/1000)):zoomMode
 const settings=useLiveQuery(()=>db.settings.where('userId').equals(userId).first(),[userId])
 const document=useMemo(()=>cleanSettingsLayouts(settings?.settingsLayouts),[settings?.settingsLayouts]),saved=document.scopes[scope]
 const savedTemplates=useMemo(()=>document.templates?.[scope]??[],[document,scope])
 const [draft,setDraft]=useState<Draft|null>(()=>studio?readDraft(userId,scope):null)
 const [defaults,setDefaults]=useState<SettingsScopeLayout>({}),[width,setWidth]=useState(0)
 const [labels,setLabels]=useState<Record<string,string>>({}),[selected,setSelected]=useState('')
 const [undo,setUndo]=useState<Draft[]>([]),[redo,setRedo]=useState<Draft[]>([])
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('')
 const drag=useRef<{id:string;kind:'move'|'resize';x:number;y:number;rect:SettingsBlockRect;before:Draft;ratio:number;verticalRatio:number}|null>(null)
 const edit=studio&&!!draft&&!preview,small=!studio&&width>0&&width<620
 const layout=draft?.reset?defaults:completeSettingsLayout(draft?.layout??saved??{},defaults)
 const custom=!!(draft||saved)&&!small&&Object.keys(defaults).length>0
 const templates=draft?.templates??savedTemplates
 const dirty=!!draft&&((draft.reset?!!saved:JSON.stringify(layout)!==JSON.stringify(completeSettingsLayout(saved??defaults,defaults)))||JSON.stringify(templates)!==JSON.stringify(savedTemplates))
 const overlap=custom?overlappingSettingsBlocks(layout):undefined
 const blockKeys=Object.keys(defaults)
 const selectedRect=layout[selected]
 useEffect(()=>{if(edit&&!layout[selected]&&blockKeys.length)setSelected(blockKeys[0])},[edit,layout,selected,blockKeys])

 useEffect(()=>{
  if(studio&&settings&&!draft&&blockKeys.length)setDraft({layout:saved?completeSettingsLayout(saved,defaults):defaults,expected:saved,reset:false,templates:savedTemplates,expectedTemplates:savedTemplates})
 },[studio,settings,draft,saved,defaults,blockKeys.length,savedTemplates])
 useLayoutEffect(()=>{
  const node=viewport.current;if(!studio||!node)return
  const observer=new ResizeObserver(()=>{const style=getComputedStyle(node),w=node.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);if(w>0)setViewportWidth(w)})
  observer.observe(node);return()=>observer.disconnect()
 },[studio])

 useLayoutEffect(()=>{
  const area=root.current;if(!area)return
  const measure=()=>{
   const box=area.getBoundingClientRect();if(box.width<=0)return
   setWidth(area.clientWidth)
   const scale=box.width/(area.offsetWidth||box.width)
   const nodes=[...area.querySelectorAll<HTMLElement>(':scope > [data-settings-block]')]
   const next:SettingsScopeLayout={},names:Record<string,string>={}
   // Natural content can grow (expanded details, translated text, validation).
   // A persisted absolute size must never replace the natural default size.
   for(const node of nodes){
    if(getComputedStyle(node).display==='none')continue
    const id=node.dataset.settingsBlock!,r=node.getBoundingClientRect()
    next[id]=area.classList.contains('is-custom')&&defaults[id]?defaults[id]:clampSettingsRect({x:(r.left-box.left)/box.width*1000,y:(r.top-box.top)/scale,w:r.width/box.width*1000,h:Math.ceil(r.height/scale)})
    names[id]=node.dataset.settingsTitle||(node.querySelector('h2,h3,strong')??node.querySelector('summary,label,span'))?.textContent?.trim().slice(0,90)||id
   }
   if(JSON.stringify(next)!==JSON.stringify(defaults))setDefaults(next)
   setLabels(old=>JSON.stringify(old)===JSON.stringify(names)?old:names)
  }
  measure()
  const observer=new ResizeObserver(measure);observer.observe(area)
  area.querySelectorAll(':scope > [data-settings-block]').forEach(node=>observer.observe(node))
  return ()=>observer.disconnect()
 },[children,defaults])

 useLayoutEffect(()=>{
  const area=root.current;if(!area)return
  const nodes=[...area.querySelectorAll<HTMLElement>(':scope > [data-settings-block]')]
  const ordered=Object.keys(layout).sort((a,b)=>layout[a].y-layout[b].y||layout[a].x-layout[b].x)
  const restored=nodes.map(node=>({node,inert:node.inert}))
  for(const node of nodes){const id=node.dataset.settingsBlock!,r=layout[id];if(!r)continue
   node.classList.toggle('settings-free-block',custom)
   node.inert=edit
   node.style.setProperty('--settings-block-x',`${r.x/10}%`)
   node.style.setProperty('--settings-block-y',`${r.y}px`)
   node.style.setProperty('--settings-block-w',`${r.w/10}%`)
   node.style.setProperty('--settings-block-h',`${r.h}px`)
   if(small&&(saved||draft))node.style.order=String(ordered.indexOf(id))
  }
  return ()=>{for(const {node,inert} of restored){node.inert=inert;node.classList.remove('settings-free-block');node.style.removeProperty('order');for(const key of ['x','y','w','h'])node.style.removeProperty(`--settings-block-${key}`)}}
 },[layout,custom,edit,small,saved,draft])

 useEffect(()=>{
  if(!studio)return
  try{if(draft&&dirty)sessionStorage.setItem(draftKey(userId,scope),JSON.stringify(draft));else sessionStorage.removeItem(draftKey(userId,scope))}catch{/* Saving the actual layout still reports database failures. */}
 },[draft,dirty,userId,scope,studio])
 useEffect(()=>{
  if(!dirty)return
  const leave=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=''}
  window.addEventListener('beforeunload',leave);return()=>window.removeEventListener('beforeunload',leave)
 },[dirty])
 useEffect(()=>{
  if(!edit||busy)return
  const key=(e:KeyboardEvent)=>{
   if(!(e.ctrlKey||e.metaKey)||!['z','y'].includes(e.key.toLowerCase()))return
   const target=e.target as HTMLElement|null
   if(!target||(!root.current?.contains(target)&&!toolbar.current?.contains(target))||target.matches('input,textarea,select,[contenteditable=true]'))return
   e.preventDefault();e.stopImmediatePropagation()
   if(e.key.toLowerCase()==='y'||e.shiftKey){if(redo.length){setUndo(list=>[...list,draft!]);setDraft(redo.at(-1)!);setRedo(list=>list.slice(0,-1))}}
   else if(undo.length){setRedo(list=>[...list,draft!]);setDraft(undo.at(-1)!);setUndo(list=>list.slice(0,-1))}
  }
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
 },[edit,busy,draft,undo,redo])

 function commit(next:Draft){if(!draft)return;setUndo(list=>[...list,draft].slice(-50));setRedo([]);setDraft(next);setMessage('')}
 function patch(rect:Partial<SettingsBlockRect>){if(!draft||!selectedRect)return;commit({...draft,reset:false,layout:{...layout,[selected]:clampSettingsRect({...selectedRect,...rect})}})}
 function cancel(){setDraft({layout:saved?completeSettingsLayout(saved,defaults):defaults,expected:saved,reset:false,templates:savedTemplates,expectedTemplates:savedTemplates});setUndo([]);setRedo([]);setMessage(tr('Изменения расположения отменены.','Зміни розташування скасовано.'))}
 async function save(){if(!draft||overlap)return;setBusy(true);setMessage('')
  try{await saveSettingsScopeLayout(userId,scope,draft.reset?null:layout,draft.expected,draft.templates?{next:draft.templates,expected:draft.expectedTemplates??[]}:undefined);setDraft({layout:draft.reset?defaults:layout,expected:draft.reset?undefined:layout,reset:false,templates,expectedTemplates:templates});setUndo([]);setRedo([]);setMessage(tr('Макет настроек сохранён.','Макет налаштувань збережено.'))}catch(e){setMessage(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
 }
 function begin(e:ReactPointerEvent<HTMLButtonElement>,id:string,kind:'move'|'resize'){
  if(!draft||busy||e.button!==0)return
  e.preventDefault();e.currentTarget.focus({preventScroll:true});e.currentTarget.setPointerCapture(e.pointerId);setSelected(id)
  const measuredWidth=root.current?.getBoundingClientRect().width||1000
  drag.current={id,kind,x:e.clientX,y:e.clientY,rect:layout[id],before:draft,ratio:1000/measuredWidth,verticalRatio:(root.current?.offsetWidth||1000)/measuredWidth}
 }
 function move(e:ReactPointerEvent<HTMLButtonElement>){const d=drag.current;if(!d)return
  const dx=(e.clientX-d.x)*d.ratio,dy=(e.clientY-d.y)*d.verticalRatio
  const rect=clampSettingsRect(d.kind==='move'?{...d.rect,x:d.rect.x+dx,y:d.rect.y+dy}:{...d.rect,w:Math.min(1000-d.rect.x,d.rect.w+dx),h:d.rect.h+dy})
  setDraft({...d.before,reset:false,layout:{...layout,[d.id]:rect}})
 }
 function end(){const d=drag.current;if(!d)return;if(draft&&JSON.stringify(draft.layout)!==JSON.stringify(d.before.layout)){setUndo(list=>[...list,d.before].slice(-50));setRedo([])}drag.current=null}
 function keyboard(e:React.KeyboardEvent,id:string,resize:boolean){
  if(!draft||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
  e.preventDefault();setSelected(id);const r=layout[id],step=e.shiftKey?1:10
  const dx=e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0,dy=e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0
  commit({...draft,reset:false,layout:{...layout,[id]:clampSettingsRect(resize?{...r,w:Math.min(1000-r.x,r.w+dx),h:r.h+dy}:{...r,x:r.x+dx,y:r.y+dy})}})
 }
 const height=Math.max(0,...Object.values(layout).map(r=>r.y+r.h))+20
 const area=<div ref={root} className={`settings-free-area ${className} ${custom?'is-custom':''} ${edit&&!small?'is-editing':''}`} style={{...(custom?{height}:{}),...(studio?{width:1000}: {})}}>
   {children}
   {edit&&!small&&blockKeys.map(id=>{const r=layout[id];return <div key={id} className={`settings-layout-overlay ${selected===id?'selected':''}`} style={{left:`${r.x/10}%`,top:r.y,width:`${r.w/10}%`,height:r.h}}>
    <button type="button" className="settings-layout-move" aria-label={`${tr('Переместить','Перемістити')}: ${labels[id]}`} disabled={busy} onFocus={()=>setSelected(id)} onPointerDown={e=>begin(e,id,'move')} onPointerMove={move} onPointerUp={end} onPointerCancel={()=>{if(drag.current)setDraft(drag.current.before);drag.current=null}} onKeyDown={e=>keyboard(e,id,false)}><GripVertical size={16}/><span>{labels[id]}</span></button>
    <button type="button" className="settings-layout-resize" aria-label={`${tr('Изменить размер','Змінити розмір')}: ${labels[id]}`} disabled={busy} onFocus={()=>setSelected(id)} onPointerDown={e=>begin(e,id,'resize')} onPointerMove={move} onPointerUp={end} onPointerCancel={()=>{if(drag.current)setDraft(drag.current.before);drag.current=null}} onKeyDown={e=>keyboard(e,id,true)}><Maximize2 size={17}/></button>
   </div>})}
  </div>
 if(!studio)return <div className="settings-canvas" data-layout-scope={scope}>{area}</div>
 return <div ref={toolbar} className="settings-canvas settings-canvas-studio" data-layout-scope={scope} data-properties={properties&&!preview} data-preview={preview} style={{'--settings-editor-ui-scale':1/zoom} as CSSProperties} aria-busy={busy}>
  <div className="settings-layout-toolbar">
   <div className="settings-studio-view-switch">
    <button type="button" aria-pressed={!preview} disabled={busy} onClick={()=>setPreview(false)}><MousePointer2 size={15}/>{tr('Редактор','Редактор')}</button>
    <button type="button" aria-pressed={preview} disabled={busy} onClick={()=>setPreview(true)}><Eye size={15}/>{tr('Просмотр','Перегляд')}</button>
   </div>
   <select aria-label={tr('Масштаб настроек','Масштаб налаштувань')} value={zoomMode} onChange={e=>setZoomMode(e.target.value==='fit'?'fit':Number(e.target.value))}><option value="fit">{tr('По ширине','За шириною')} · {Math.round(Math.min(1,viewportWidth/1000)*100)}%</option>{[.5,.75,1].map(v=><option key={v} value={v}>{v*100}%</option>)}</select>
   {!preview&&<><button type="button" className="secondary-button" disabled={busy||!draft} onClick={()=>draft&&commit({...draft,reset:false,layout:compactSettingsLayout(layout)})}><Columns2 size={16}/>{tr('В две колонки','У дві колонки')}</button><button type="button" className="settings-studio-properties-toggle secondary-button" aria-pressed={properties} onClick={()=>setProperties(v=>!v)}><SlidersHorizontal size={15}/>{properties?tr('К холсту','До полотна'):tr('Параметры','Параметри')}</button></>}
  </div>
  <div className="settings-studio-workspace">
   <div className="settings-studio-viewport" ref={viewport}>
    <div className="settings-studio-stage-frame" style={{width:1000*zoom,height:height*zoom}}>
     <div className="settings-studio-stage" style={{width:1000,transform:`scale(${zoom})`,transformOrigin:'top left'}}>{area}</div>
    </div>
   </div>
   {!preview&&<aside className="settings-studio-inspector">
    <h3><SlidersHorizontal size={16}/>{tr('Выбранный блок','Обраний блок')}</h3>
    {selectedRect?<div className="settings-layout-inspector">
     <label>{tr('Блок','Блок')}<select aria-label={tr('Выбранный блок','Обраний блок')} value={selected} disabled={busy} onChange={e=>setSelected(e.target.value)}>{blockKeys.map(id=><option key={id} value={id}>{labels[id]}</option>)}</select></label>
     {(['w','h','x','y'] as const).map(field=><label key={field}>{({x:tr('Слева, %','Зліва, %'),y:tr('Сверху, px','Зверху, px'),w:tr('Ширина, %','Ширина, %'),h:tr('Высота, px','Висота, px')})[field]}<input aria-label={field==='x'?'X':field==='y'?'Y':field==='w'?tr('Ширина блока','Ширина блоку'):tr('Высота блока','Висота блоку')} type="number" min={field==='w'?24:field==='h'?80:0} max={field==='y'?30000:field==='h'?4000:100} step={field==='x'||field==='w'?0.1:1} value={field==='x'||field==='w'?selectedRect[field]/10:selectedRect[field]} disabled={busy} onChange={e=>{if(e.target.value!=='')patch({[field]:Number(e.target.value)*(field==='x'||field==='w'?10:1)})}}/></label>)}
     <div className="settings-studio-size-actions"><button type="button" disabled={busy} onClick={()=>patch({w:480})}>{tr('½ ширины','½ ширини')}</button><button type="button" disabled={busy} onClick={()=>patch({x:0,w:1000})}>{tr('Вся ширина','Уся ширина')}</button></div>
     <button type="button" className="secondary-button settings-studio-locate" onClick={()=>root.current?.querySelector('.settings-layout-overlay.selected')?.scrollIntoView({block:'center',inline:'nearest'})}><Move size={15}/>{tr('Показать на холсте','Показати на полотні')}</button>
    </div>:<p>{tr('Выбери карточку на холсте.','Обери картку на полотні.')}</p>}
    <p className="settings-studio-tip">{tr('Тяни карточку, чтобы переместить, или её нижний угол, чтобы изменить размер.','Тягни картку, щоб перемістити, або її нижній кут, щоб змінити розмір.')}</p>
    <p className="settings-studio-tip">{tr('Это схема раздела. Поля настроек здесь не меняются.','Це схема розділу. Поля налаштувань тут не змінюються.')}</p>
   </aside>}
  </div>
  {(overlap||message)&&<div className="settings-studio-notice">{overlap?<p role="alert">{tr('Блоки пересекаются:','Блоки перетинаються:')} {labels[overlap[0]]} / {labels[overlap[1]]}. {tr('Раздвинь их или нажми «В две колонки».','Розсунь їх або натисни «У дві колонки».')}</p>:<p role="status">{message}</p>}</div>}
  <footer className="settings-studio-footer">
   <div className="settings-studio-history">
    <button type="button" className="icon-button" aria-label={tr('Отменить перемещение','Скасувати переміщення')} disabled={busy||!undo.length} onClick={()=>{setRedo(list=>[...list,draft!]);setDraft(undo.at(-1)!);setUndo(list=>list.slice(0,-1))}}><Undo2 size={17}/></button>
    <button type="button" className="icon-button" aria-label={tr('Повторить перемещение','Повторити переміщення')} disabled={busy||!redo.length} onClick={()=>{setUndo(list=>[...list,draft!]);setDraft(redo.at(-1)!);setRedo(list=>list.slice(0,-1))}}><Redo2 size={17}/></button>
    <button type="button" className="secondary-button" disabled={busy||!draft} onClick={()=>draft&&commit({...draft,layout:defaults,reset:true})}><RotateCcw size={16}/>{tr('Сбросить','Скинути')}</button>
   </div>
   <span>{dirty?tr('Есть изменения','Є зміни'):tr('Без изменений','Без змін')}</span>
   <div className="settings-studio-save-actions">
    <button type="button" className="secondary-button" disabled={busy||!dirty} onClick={cancel}><X size={16}/>{tr('Отменить','Скасувати')}</button>
    <button type="button" className="primary-button" disabled={busy||!draft||!dirty||!!overlap} onClick={()=>void save()}><Save size={16}/>{busy?tr('Сохранение…','Збереження…'):tr('Сохранить макет','Зберегти макет')}</button>
   </div>
  </footer>
 </div>
}
