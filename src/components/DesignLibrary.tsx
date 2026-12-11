import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {useLiveQuery} from 'dexie-react-hooks';
import {ArrowLeft,Download,LayoutTemplate,Plus,Trash2,Upload} from 'lucide-react';
import type {DashboardLayoutDocument,DashboardLayoutTemplate,Language} from '../types';
import {db} from '../database/db';
import {useAppStore} from '../store/useAppStore';
import {captureAppearance,GAME_APPEARANCES,logoSource,PIXEL_APPEARANCE,STANDARD_APPEARANCE,type AppearanceTheme} from '../services/appearanceThemesModel';
import {cleanDesignExtras,type DesignExtras} from '../services/designPresetsModel';
import {builtinDashboardTemplate} from '../services/dashboardTemplatesModel';
import {removeDashboardTemplate,writeDashboardTemplate} from '../services/dashboardTemplates';
import {deleteAppearanceTheme} from '../services/appearanceLibrary';
import {exportWallpaperCanvas,importWallpaperCanvas} from '../services/wallpaperMedia';
import {MAX_ANIMATED_CANVAS_BYTES} from '../services/dashboardBackground';
import {MAX_DESIGN_FILE_BYTES} from '../services/designTransferModel';
import {exportDesignPackage,prepareDesignImport,saveImportedDesign,type PreparedDesign} from '../services/designTransfer';
import {soundFileIds,SOUND_PRESETS} from '../services/soundSets';
import {AMBIENT_TRACKS,gameSoundPath} from '../services/gameAudio';
import {INTERFACE_SOUND_PREVIEWS} from '../services/interfaceSounds';
import {normalizeDashboardCanvas} from '../services/dashboardCanvas';
import {resolveAppFontFamily} from '../services/fonts';
import {DashboardCanvasThumbnail} from './DashboardCanvasThumbnail';
import {Modal} from './Modal';
import './DesignLibrary.css';

export type DesignSelection=DesignExtras&{layout?:DashboardLayoutDocument};
type Entry=DesignSelection&{id:string;name:string;source:'system'|'saved'|'legacy';original?:DashboardLayoutTemplate;legacy?:AppearanceTheme};
export function DesignLibrary({profileId,language,current,extras,onLoad,disabled=false}:{
 profileId?:string;language:Language;current:DashboardLayoutDocument;extras:DesignExtras;onLoad:(value:DesignSelection)=>void;disabled?:boolean;
}) {
 const settings=useLiveQuery(()=>profileId?db.settings.where('userId').equals(profileId).first():undefined,[profileId]);
 const [open,setOpen]=useState(false),[selected,setSelected]=useState<Entry|null>(null),[confirm,setConfirm]=useState(false);
 const [creating,setCreating]=useState(false),[name,setName]=useState(''),[imported,setImported]=useState<DashboardLayoutDocument>();
 const [importedDesign,setImportedDesign]=useState<PreparedDesign>();
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[query,setQuery]=useState('');
 const fileInput=useRef<HTMLInputElement>(null),lock=useRef(false);
 useEffect(()=>{setImportedDesign(undefined);setImported(undefined);setCreating(false);setSelected(null);setOpen(false);setError('')},[profileId]);
 const text=(r:string,u:string,e:string)=>language==='ru'?r:language==='uk'?u:e;
 const display=(id:string)=>({classic:text('Классический','Класичний','Classic'),ring:text('Кольцо','Кільце','Ring'),minimal:text('Минимальный','Мінімальний','Minimal'),flat:text('Плоские','Пласкі','Flat'),digital:text('Цифровые','Цифровий','Digital'),analog:text('Циферблат','Циферблат','Analog'),tiles:text('Табло','Табло','Tiles'),none:text('Без фона','Без фону','No background'),left:text('Слева','Ліворуч','Left'),right:text('Справа','Праворуч','Right'),top:text('Сверху','Зверху','Top'),bottom:text('Снизу','Знизу','Bottom'),dark:text('Тёмная','Темна','Dark'),light:text('Светлая','Світла','Light'),system:text('Как в системе','Як у системі','System'),normal:text('Обычный','Звичайний','Regular'),bold:text('Жирный','Жирний','Bold'),italic:text('Курсив','Курсив','Italic'),small:text('Мелкий','Дрібний','Small'),large:text('Крупный','Великий','Large')} as Record<string,string>)[id]??id;
 const withCurrentClock=(layout:DashboardLayoutDocument):DashboardLayoutDocument=>{const canvas=normalizeDashboardCanvas(layout.canvas);return {...layout,canvas:{...canvas,cards:{...canvas.cards!,clock:canvas.cards?.clock??current.canvas?.cards?.clock??{clockStyle:settings?.clockStyle??'digital',timeFormat:settings?.timeFormat??'24h',showSeconds:settings?.showSeconds??false}}}}};
 const systemLayout=(kind:'standard'|'compact')=>{const layout=builtinDashboardTemplate(kind);layout.canvas!.cards={...layout.canvas!.cards!,clock:{clockStyle:'digital',timeFormat:'24h',showSeconds:false}};return layout};
 const entries:Entry[]=[
  {id:'system:standard',name:text('Стандартный','Стандартний','Standard'),source:'system',layout:systemLayout('standard'),appearance:STANDARD_APPEARANCE},
  {id:'system:compact',name:text('Компактный','Компактний','Compact'),source:'system',layout:systemLayout('compact'),appearance:STANDARD_APPEARANCE},
  ...[{id:'builtin:pixel',name:'Pixel',appearance:PIXEL_APPEARANCE},...GAME_APPEARANCES].map(t=>({...t,source:'system' as const,layout:systemLayout('standard')})),
  ...(settings?.dashboardLayoutTemplates??[]).map(t=>({...t,source:'saved' as const,original:t})),
  ...(settings?.appearanceThemes??[]).map(t=>({...t,source:'legacy' as const,legacy:t})),
 ];
 const scope=(value:DesignSelection)=>value.appearance&&value.layout?(value.navigation?text('Оформление + холст + меню','Оформлення + полотно + меню','Appearance + canvas + menu'):text('Оформление + холст','Оформлення + полотно','Appearance + canvas')):value.layout?text('Только холст · старый формат','Лише полотно · старий формат','Canvas only · legacy'):text('Только оформление · старая тема','Лише оформлення · стара тема','Appearance only · legacy');
 async function perform(action:()=>Promise<void>) {if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await action()}catch(e){setError(e instanceof Error?e.message:String(e))}finally{lock.current=false;setBusy(false)}}
 async function verify(value:DesignSelection) {
  if(!profileId||useAppStore.getState().userId!==profileId)throw Error(text('Профиль изменился','Профіль змінився','Profile changed'));
  for(const id of [...soundFileIds(value.appearance),...(value.layout?.canvas?.background?.mediaId?[value.layout.canvas.background.mediaId]:[])]) {
   const file=await db.files.get(id);if(!file||file.userId!==profileId)throw Error(text('Файл оформления недоступен. Импортируй его заново.','Файл оформлення недоступний. Імпортуй його знову.','A design asset is unavailable. Import it again.'));
  }
  if(useAppStore.getState().userId!==profileId)throw Error('Profile changed');
 }
 async function download(entry:Entry,canvasOnly=false) {
  if(!profileId||canvasOnly&&!entry.layout)return;
  await verify(canvasOnly?{layout:entry.layout}:entry);
  const data=canvasOnly?await exportWallpaperCanvas(profileId,entry.name,entry.layout!):await exportDesignPackage(profileId,entry.name,entry);
  if(useAppStore.getState().userId!==profileId)throw Error('Profile changed');
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=entry.name.replace(/[\\/:*?"<>|]/g,'-').slice(0,80)+(canvasOnly?'.studelyx-canvas.json':'.studelyx-design.json');link.click();setTimeout(()=>URL.revokeObjectURL(url),60_000);
 }
 const chosen=selected?.appearance?captureAppearance(selected.appearance):null;
 const thumbnailStyle=(entry:Entry):CSSProperties=>{
  const a=entry.appearance;if(!a)return {};
  const light=a.theme==='light'||a.theme==='system'&&matchMedia('(prefers-color-scheme: light)').matches;
  return {'--design-accent':a.accentColor,'--accent':a.accentColor,'--accent-2':a.accentColor,'--accent-soft':`color-mix(in srgb, ${a.accentColor} 18%, transparent)`,'--surface-2':a.surfaceColor||(light?'#ffffff':'#1c2634'),'--bg':light?'#eef3f9':'#090d14','--line':light?'#ccd4df':'#344257','--text':light?'#172033':'#f5f7fb',fontFamily:resolveAppFontFamily(a.fontFamily)} as CSSProperties;
 };
 return <>
  <button type="button" className="home-studio-snap design-library-trigger" aria-haspopup="dialog" disabled={disabled} onClick={()=>{setOpen(true);setSelected(null);setError('');setQuery('')}}><LayoutTemplate size={17}/>{text('Темы и холсты','Теми й полотна','Themes & canvases')}</button>
  {message&&<span className="design-library-status" role="status">{message}</span>}
  <Modal open={open} className="design-library-dialog" title={selected?text('Свойства · ','Властивості · ','Properties · ')+selected.name:text('Темы и холсты','Теми й полотна','Themes & canvases')} onClose={()=>!busy&&setOpen(false)}>
   <div className="design-library-body" aria-busy={busy}>
    {selected?<>
     <button type="button" className="secondary-button" disabled={busy} onClick={()=>{setSelected(null);setConfirm(false);setError('')}}><ArrowLeft size={16}/>{text('К библиотеке','До бібліотеки','Back to library')}</button>
     <p className="design-library-scope">{scope(selected)}</p>
     {confirm?<div className="design-confirm"><h3>{text('Применить к редактору?','Застосувати до редактора?','Apply to the editor?')}</h3><p>{text('Эти параметры заменят текущий черновик. Остальные настройки, уроки и автоматизация не изменятся. Затем нажми «Сохранить» в редакторе, чтобы применить изменения к приложению.','Ці параметри замінять поточну чернетку. Решта налаштувань, уроки й автоматизація не зміняться. Потім натисни «Зберегти» в редакторі, щоб застосувати зміни до застосунку.','These settings replace the current draft. Other settings, lessons and automation stay unchanged. Then Save in the editor to apply the changes to the app.')}</p></div>:<>
      <div className="design-properties">
       {selected.layout&&<div className="design-property-thumbnail" style={thumbnailStyle(selected)}><DashboardCanvasThumbnail layout={selected.layout} language={language}/></div>}
       <dl>
        {chosen&&<><div className="design-property"><dt>{text('Шрифт','Шрифт','Font')}</dt><dd>{chosen.customFontName&&chosen.fontFamily==='Studelyx Custom'?chosen.customFontName:chosen.fontFamily} · {display(chosen.fontVariant)} · {display(chosen.fontSize)}</dd></div>
         <div className="design-property"><dt>{text('Логотип','Логотип','Logo')}</dt><dd className="design-logo"><img src={logoSource(chosen)} alt=""/>{chosen.customLogoName||chosen.appIconVariant}</dd></div>
         <div className="design-property"><dt>{text('Цвета','Кольори','Colors')}</dt><dd><i style={{background:chosen.accentColor}}/>{chosen.accentColor} · {chosen.surfaceColor||'Auto'} · {display(chosen.theme)}</dd></div>
         <div className="design-property"><dt>{text('Градиент','Градієнт','Gradient')}</dt><dd>{chosen.gradientEnabled?`${chosen.gradientStart} → ${chosen.gradientEnd}`:'—'}</dd></div>
         <div className="design-property"><dt>{text('Размер и вид','Розмір і вигляд','Size & shape')}</dt><dd>{chosen.uiScale}% · {chosen.cornerRadius}px</dd></div>
         <div className="design-property"><dt>{text('Звуки','Звуки','Sounds')}</dt><dd>{SOUND_PRESETS.find(s=>s.id===chosen.interfaceSoundSet.preset)?.name} · {chosen.interfaceSounds?`${chosen.interfaceSoundVolume}%`:text('Выключены','Вимкнені','Off')}</dd></div>
         <div className="design-property"><dt>{text('Музыка','Музика','Music')}</dt><dd>{chosen.homeAudio.source==='custom'?chosen.homeAudio.clip?.name:AMBIENT_TRACKS.find(t=>t.id===chosen.homeAudio.source)?.name} · {chosen.homeAudio.enabled?`${chosen.homeAudio.volume}%`:text('Выключена','Вимкнена','Off')}</dd></div>
        </>}
        {selected.layout&&<><div className="design-property"><dt>{text('Фон','Фон','Background')}</dt><dd>{display(selected.layout.canvas?.background?.kind??'none')}</dd></div><div className="design-property"><dt>{text('Отсчёт / книги','Відлік / книжки','Countdown / books')}</dt><dd>{display(selected.layout.canvas?.cards?.countdown??'classic')} / {display(selected.layout.canvas?.cards?.books??'flat')}</dd></div><div className="design-property"><dt>{text('Часы','Годинник','Clock')}</dt><dd>{selected.layout.canvas?.cards?.clock?`${display(selected.layout.canvas.cards.clock.clockStyle)} · ${selected.layout.canvas.cards.clock.timeFormat}${selected.layout.canvas.cards.clock.showSeconds?' · :ss':''}`:text('Текущие настройки','Поточні налаштування','Current preferences')}</dd></div></>}
        {selected.navigation&&<><div className="design-property"><dt>{text('Меню','Меню','Menu')}</dt><dd>{display(selected.navigation.sidebarPosition)} · {selected.navigation.navigationOrder.length-selected.navigation.navigationHiddenPaths.length} {text('пунктов','пунктів','items')}</dd></div></>}
        {typeof selected.reducedMotion==='boolean'&&<><div className="design-property"><dt>{text('Анимации','Анімації','Motion')}</dt><dd>{selected.reducedMotion?text('Уменьшены','Зменшені','Reduced'):text('Обычные','Звичайні','Normal')}</dd></div></>}
       </dl>
      </div>
      {chosen&&<details className="design-sound-details"><summary>{text('Звуки по событиям','Звуки за подіями','Sounds by event')}</summary><ul className="design-sounds">{INTERFACE_SOUND_PREVIEWS.map(e=><li key={e.tone}><span>{e[language==='ru'?'ru':'uk']}</span><span>{chosen.interfaceSoundSet.clips[e.tone]?.name||gameSoundPath(chosen.interfaceSoundSet.preset,e.tone)?.split('/').pop()||chosen.interfaceSoundSet.preset}</span></li>)}</ul></details>}
      {selected.original&&<details className="design-manage"><summary>{text('Управление сохранением','Керування збереженням','Manage saved design')}</summary><div className="design-library-tools"><label>{text('Новое название','Нова назва','New name')}<input maxLength={80} value={name} onChange={e=>setName(e.target.value)} placeholder={selected.name}/></label><button type="button" className="secondary-button" disabled={busy||!name.trim()} onClick={()=>void perform(async()=>{if(!profileId||!selected.original)return;await writeDashboardTemplate(profileId,name,selected.original.layout,selected.original);setSelected(null)})}>{text('Переименовать','Перейменувати','Rename')}</button><button type="button" className="secondary-button" disabled={busy} onClick={()=>window.confirm(text('Заменить сохранённый вариант текущим черновиком редактора?','Замінити збережений варіант поточною чернеткою редактора?','Replace this saved design with the current editor draft?'))&&void perform(async()=>{if(!profileId||!selected.original)return;await verify({layout:current,...extras});await writeDashboardTemplate(profileId,selected.name,withCurrentClock(current),selected.original,extras);setSelected(null)})}>{text('Обновить из редактора','Оновити з редактора','Update from editor')}</button></div></details>}
      {selected.source==='system'&&<p>{text('Системный вариант. Игровые звуковые наборы — неофициальные; музыка по умолчанию выключена.','Системний варіант. Ігрові звукові набори — неофіційні; музику типово вимкнено.','Built-in preset. Game sound packs are unofficial; music is off by default.')}</p>}
     </>}
    </>:<>
     <p>{text('Один вариант — оформление, холст и меню. Нажми карточку, чтобы посмотреть свойства; ничего не применится автоматически.','Один варіант — оформлення, полотно й меню. Натисни картку, щоб переглянути властивості; нічого не застосовується автоматично.','One design combines appearance, canvas and menu. Click a card to inspect it; nothing applies automatically.')}</p>
     <div className="design-library-tools"><input type="search" aria-label={text('Поиск в библиотеке','Пошук у бібліотеці','Search library')} placeholder={text('Найти вариант…','Знайти варіант…','Find a design…')} value={query} onChange={e=>setQuery(e.target.value)}/><button type="button" className="secondary-button" disabled={busy||!profileId} onClick={()=>fileInput.current?.click()}><Upload size={16}/>{text('Импорт оформления','Імпорт оформлення','Import design')}</button><button type="button" className="primary-button" disabled={busy||!profileId} onClick={()=>{setName('');setImported(undefined);setImportedDesign(undefined);setCreating(true)}}><Plus size={16}/>{text('Сохранить свой','Зберегти свій','Save my design')}</button></div>
     <div className="design-library-grid">{entries.filter(e=>e.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(entry=><button key={entry.source+entry.id} type="button" className="design-library-card" aria-label={entry.name} onClick={()=>{setSelected(entry);setName(entry.name);setConfirm(false);setError('')}}>
      <span className="design-library-thumbnail" style={thumbnailStyle(entry)}>{entry.layout?<DashboardCanvasThumbnail layout={entry.layout} language={language}/>:<span className="design-legacy-sample" style={{color:entry.appearance?.accentColor,background:entry.appearance?.surfaceColor||undefined}}>Aa Бб</span>}{entry.appearance&&<img src={logoSource(entry.appearance)} alt=""/>}</span>
      <strong>{entry.name}</strong><small>{entry.source==='system'?text('Системный','Системний','Built in'):text('Мой вариант','Мій варіант','My design')}</small><small>{scope(entry)}</small>
     </button>)}</div>
     {!entries.some(e=>e.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()))&&<p>{text('Ничего не найдено','Нічого не знайдено','No designs found')}</p>}
    </>}
    {error&&<p role="alert">{error}</p>}
   </div>
   {selected&&<footer className="design-library-footer">
    {!confirm&&<>
     <button type="button" className="secondary-button" disabled={busy||!profileId} onClick={()=>void perform(()=>download(selected))}><Download size={16}/>{text('Экспорт оформления','Експорт оформлення','Export design')}</button>
     {selected.layout&&<button type="button" className="secondary-button" disabled={busy} title={text('Только расположение, фон и стили виджетов; без цветов, шрифта, звуков и меню','Лише розташування, фон і стилі віджетів; без кольорів, шрифту, звуків і меню','Layout, wallpaper and widget styles only; excludes appearance, audio and menu')} onClick={()=>void perform(()=>download(selected,true))}><Download size={16}/>{text('Экспорт только холста','Експорт лише полотна','Export canvas only')}</button>}
     {selected.source!=='system'&&<button type="button" className="secondary-button danger-soft" disabled={busy} onClick={()=>window.confirm(text('Удалить сохранённый вариант? Текущий экран останется.','Видалити збережений варіант? Поточний екран залишиться.','Delete saved design? The current screen stays unchanged.'))&&void perform(async()=>{if(!profileId)return;if(selected.original)await removeDashboardTemplate(profileId,selected.original);if(selected.legacy)await deleteAppearanceTheme(profileId,selected.legacy);setSelected(null)})}><Trash2 size={16}/>{text('Удалить','Видалити','Delete')}</button>}
    </>}
    {confirm&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>setConfirm(false)}>{text('Отмена','Скасувати','Cancel')}</button>}
    <button type="button" className="primary-button" disabled={busy} onClick={()=>{if(!confirm){setConfirm(true);return}void perform(async()=>{await verify(selected);onLoad({layout:selected.layout?withCurrentClock(selected.layout):undefined,...cleanDesignExtras(selected)});setOpen(false);setSelected(null);setMessage(text('Открыто в редакторе. Сохрани изменения.','Відкрито в редакторі. Збережи зміни.','Loaded into editor. Save your changes.'))})}}>{confirm?text('Да, применить к редактору','Так, застосувати до редактора','Yes, apply to editor'):text('Применить','Застосувати','Apply')}</button>
   </footer>}
   <input ref={fileInput} type="file" hidden accept=".json,application/json" aria-label={text('Файл холста','Файл полотна','Canvas file')} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void perform(async()=>{
    const owner=profileId;if(!owner)throw Error('Profile changed');
    if(!file.size||file.size>MAX_DESIGN_FILE_BYTES)throw Error(text('Файл больше 90 МБ','Файл більший за 90 МБ','File exceeds 90 MB'));
    const value=JSON.parse(await file.text());
    if(value?.kind==='studelyx-design'){
     const prepared=await prepareDesignImport(value);if(useAppStore.getState().userId!==owner)throw Error('Profile changed');
     setImported(undefined);setImportedDesign(prepared);setName(prepared.file.name);
    }else{
     if(file.size>MAX_ANIMATED_CANVAS_BYTES)throw Error('Canvas file is too large');
     const data=await importWallpaperCanvas(owner,value);if(useAppStore.getState().userId!==owner)throw Error('Profile changed');
     setImportedDesign(undefined);setImported(data.layout);setName(data.name);
    }
    setCreating(true);
   })}}/>
  </Modal>
  <Modal open={creating} title={importedDesign?text('Импорт оформления','Імпорт оформлення','Import design'):text('Сохранить вариант','Зберегти варіант','Save design')} className="design-create-dialog" onClose={()=>{if(!busy){setCreating(false);setImportedDesign(undefined)}}}>
   <div className="design-library-body"><label>{text('Название','Назва','Name')}<input autoFocus maxLength={80} value={name} onChange={e=>setName(e.target.value)} disabled={busy}/></label>
    {importedDesign?<><p>{scope(importedDesign.file)} · {text('Файлов','Файлів','Files')}: {importedDesign.files.size}</p><p>{text('Будет добавлен новый вариант в библиотеку. Текущее оформление изменится после применения и сохранения в редакторе.','Буде додано новий варіант до бібліотеки. Поточне оформлення зміниться після застосування та збереження в редакторі.','Adds a new library entry. Your current design changes after applying and saving it in the editor.')}</p></>:<p>{imported?text('Холст из файла будет объединён с текущим оформлением и меню редактора.','Полотно з файлу буде об’єднано з поточним оформленням і меню редактора.','The imported canvas will be combined with the editor’s appearance and menu.'):text('Сохраняется текущий черновик: оформление, холст, часы и меню. Приложение не изменится.','Зберігається поточна чернетка: оформлення, полотно, годинник і меню. Застосунок не зміниться.','Saves the current draft: appearance, canvas, clock and menu. The app stays unchanged.')}</p>}
    {error&&<p role="alert">{error}</p>}
   </div>
   <footer className="design-library-footer"><button type="button" className="secondary-button" disabled={busy} onClick={()=>{setCreating(false);setImportedDesign(undefined)}}>{text('Отмена','Скасувати','Cancel')}</button><button type="button" className="primary-button" disabled={busy||!name.trim()||!profileId} onClick={()=>void perform(async()=>{if(!profileId)return;if(importedDesign){await saveImportedDesign(profileId,name,importedDesign,withCurrentClock(current))}else{await verify({layout:imported??current,...extras});await writeDashboardTemplate(profileId,name,withCurrentClock(imported??current),undefined,extras)}setCreating(false);setImportedDesign(undefined);setMessage(text('Вариант сохранён в библиотеке','Варіант збережено в бібліотеці','Design saved to library'))})}>{text('Сохранить','Зберегти','Save')}</button></footer>
  </Modal>
 </>;
}
