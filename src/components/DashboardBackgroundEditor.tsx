import {useEffect,useRef,useState} from 'react'
import {ImagePlus,Upload} from 'lucide-react'
import type {DashboardBackground as Background,Language} from '../types'
import {normalizeDashboardBackground} from '../services/dashboardBackground'
import {prepareDashboardBackground} from '../services/dashboardBackgroundImage'
import {prepareWallpaperMedia,storeWallpaperMedia,type PreparedWallpaper} from '../services/wallpaperMedia'
import {DashboardBackground} from './DashboardBackground'
import {Modal} from './Modal'
import {WallpaperFiles} from './WallpaperFiles'

export function DashboardBackgroundEditor({value,language,disabled,onChange,profileId}:{value?:Background;language:Language;disabled:boolean;onChange:(value:Background)=>void;profileId?:string}){
 const [open,setOpen]=useState(false),[draft,setDraft]=useState(()=>normalizeDashboardBackground(value)),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const input=useRef<HTMLInputElement>(null),request=useRef(0)
 const [pending,setPending]=useState<PreparedWallpaper|null>(null),applying=useRef(false)
 useEffect(()=>()=>{request.current++},[])
 const text=(r:string,u:string,e:string)=>language==='ru'?r:language==='uk'?u:e
 const close=()=>{if(applying.current)return;request.current++;setPending(null);setBusy(false);setOpen(false);setError('')}
 const update=(patch:Partial<Background>)=>setDraft(v=>normalizeDashboardBackground({...v,...patch}))
 const pick=async(file:File)=>{
  const id=++request.current;setBusy(true);setError('')
  try{
   if(['image/gif','video/mp4','video/webm'].includes(file.type)){
    const media=await prepareWallpaperMedia(file);if(id===request.current){setPending(media);update({kind:media.kind,mediaId:'wallpaper-preview',poster:media.poster})}
   }else{const image=await prepareDashboardBackground(file);if(id===request.current){setPending(null);update({kind:'image',image})}}
  }
  catch(e){if(id===request.current)setError(e instanceof Error&&['size','dimensions'].includes(e.message)?text('Лимит: фото до 15 МБ / 60 Мп; GIF или видео до 20 МБ, 3840 × 2160; видео до 2 минут.','Ліміт: фото до 15 МБ / 60 Мп; GIF або відео до 20 МБ, 3840 × 2160; відео до 2 хвилин.','Limit: photos 15 MB / 60 MP; GIF or video 20 MB, 3840 × 2160; video up to 2 minutes.'):text('Не удалось прочитать файл. Выбери JPG, PNG, WebP, GIF или поддерживаемое видео MP4/WebM.','Не вдалося прочитати файл. Обери JPG, PNG, WebP, GIF або підтримуване відео MP4/WebM.','Could not decode file. Choose JPG, PNG, WebP, GIF or a supported MP4/WebM video.'))}
  finally{if(id===request.current)setBusy(false)}
 }
 const apply=async()=>{
  if(busy||disabled)return
  setBusy(true);applying.current=true;setError('')
  try{
   let next=draft
   if(pending&&(draft.kind==='gif'||draft.kind==='video')){
    if(!profileId)throw Error('Профиль недоступен / Профіль недоступний')
    next={...draft,mediaId:await storeWallpaperMedia(profileId,pending)}
   }
   onChange(next);applying.current=false;close()
  }catch(e){setError(e instanceof Error?e.message:String(e))}
  finally{applying.current=false;setBusy(false)}
 }
 const ranges:[keyof Pick<Background,'positionX'|'positionY'|'scale'|'blur'|'dim'|'brightness'|'saturation'|'overlay'>,string,number,number,string][]=[
  ['scale',text('Масштаб изображения','Масштаб зображення','Image scale'),100,200,'%'],
  ['positionX',text('Положение по горизонтали','Положення по горизонталі','Horizontal position'),0,100,'%'],
  ['positionY',text('Положение по вертикали','Положення по вертикалі','Vertical position'),0,100,'%'],
  ['blur',text('Размытие','Розмиття','Blur'),0,24,'px'],
  ['dim',text('Затемнение','Затемнення','Dimming'),0,85,'%'],
  ['brightness',text('Яркость','Яскравість','Brightness'),40,160,'%'],
  ['saturation',text('Насыщенность','Насиченість','Saturation'),0,200,'%'],
  ['overlay',text('Подложка темы','Підкладка теми','Theme overlay'),0,90,'%'],
 ]
 return <>
  <button type="button" className="home-studio-snap dashboard-background-trigger" disabled={disabled} aria-haspopup="dialog" onClick={()=>{setDraft(normalizeDashboardBackground(value));setError('');setOpen(true)}}><ImagePlus size={17}/>{text('Фон','Фон','Background')}</button>
  <Modal open={open} onClose={close} title={text('Фон приложения','Фон застосунку','App background')} className="dashboard-background-dialog">
   <div className="dashboard-background-body"><div className="dashboard-background-layout">
    <div className="dashboard-background-preview"><div className="dashboard-background-sample" data-readable={draft.readable}>
     <DashboardBackground value={draft} source={pending?.file}/><article><strong>{text('Твой учебный день','Твій навчальний день','Your school day')}</strong><small>{text('Предпросмотр фона и читаемости','Перегляд фону та читабельності','Background and readability preview')}</small></article><article><strong>09:40 — 10:20</strong><small>{text('Время для новых идей','Час для нових ідей','Time for new ideas')}</small></article>
    </div><p>{text('Выбери область: главная или всё приложение — в том числе настройки и боковое меню. Страницы книг, бумага тетрадей и формы остаются читаемыми. На экране блокировки личный фон не показывается.','Обери область: головна або весь застосунок — зокрема налаштування і бічне меню. Сторінки книжок, папір зошитів і форми залишаються читабельними. На екрані блокування особистий фон не показується.','Choose Home or the whole app, including settings and navigation. Book pages, notebook paper and forms stay readable. Private wallpaper is hidden on the lock screen.')}</p><p>{text('Фон хранится в профиле, холстах и полной резервной копии. При включённой синхронизации передаётся вместе с профилем. Файл холста включает обои — проверь их перед отправкой. Обычный файл настроек переносит только статичный кадр анимации.','Фон зберігається в профілі, полотнах і повній резервній копії. За ввімкненої синхронізації передається з профілем. Файл полотна містить шпалери — перевір їх перед надсиланням. Звичайний файл налаштувань переносить лише статичний кадр анімації.','Stored in your profile, canvases and full backup; included in profile sync when enabled. Canvas exports include the wallpaper: check before sharing. Ordinary settings files transfer a still frame only.')}</p></div>
    <div className="dashboard-background-controls">
     <label className="dashboard-background-control">{text('Где показывать фон','Де показувати фон','Background area')}<select aria-label={text('Где показывать фон','Де показувати фон','Background area')} value={draft.scope} disabled={busy} onChange={e=>update({scope:e.target.value as Background['scope']})}><option value="app">{text('Всё приложение','Увесь застосунок','Whole app')}</option><option value="home">{text('Только главная','Лише головна','Home only')}</option></select></label>
     <div className="dashboard-background-options">{([['none',text('Без фона','Без фону','Theme only')],['aurora',text('Сияние','Сяйво','Aurora')],['live-aurora',text('Живое сияние','Живе сяйво','Live aurora')],['dusk',text('Закат','Захід сонця','Dusk')],['paper',text('Бумага','Папір','Paper')]] as const).map(([kind,title])=><button key={kind} type="button" className="secondary-button" disabled={busy} aria-pressed={draft.kind===kind} onClick={()=>{setError('');setPending(null);update({kind})}}>{title}</button>)}</div>
     <button type="button" className="secondary-button" disabled={busy} onClick={()=>input.current?.click()}><Upload size={16}/>{busy?text('Подготовка…','Підготовка…','Preparing…'):text('Выбрать фото, GIF или видео','Обрати фото, GIF або відео','Choose photo, GIF or video')}</button>
     <input ref={input} hidden type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" aria-label={text('Изображение фона','Зображення фону','Background image')} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void pick(file)}}/>
     <p>{text('Фото до 15 МБ оптимизируется до 1920 px. GIF и MP4/WebM: до 20 МБ, 3840 × 2160, видео до 2 минут. Анимация сохраняется отдельным файлом без перекодирования, включая его метаданные. Звук не воспроизводится.','Фото до 15 МБ оптимізується до 1920 px. GIF і MP4/WebM: до 20 МБ, 3840 × 2160, відео до 2 хвилин. Анімація зберігається окремим файлом без перекодування, включно з метаданими. Звук не відтворюється.','Photos up to 15 MB are optimized to 1920 px. GIF and MP4/WebM: 20 MB, 3840 × 2160, video up to 2 minutes. Animation is kept as a separate original file, including metadata. Audio never plays.')}</p>
     {error&&<div className="dashboard-background-error" role="alert">{error}</div>}
     <WallpaperFiles userId={profileId} language={language} disabled={busy} onChoose={file=>void pick(file)}/>
     {draft.kind!=='none'&&<>
      {['gif','video','live-aurora'].includes(draft.kind)&&<><label className="dashboard-background-readability"><input type="checkbox" checked={draft.animate!==false} onChange={e=>update({animate:e.target.checked})}/>{text('Воспроизводить анимацию','Відтворювати анімацію','Play animation')}</label><p>{text('Пауза при скрытой вкладке или свёрнутом окне. «Уменьшить анимации» в приложении или системе показывает статичный кадр.','Пауза за прихованої вкладки або згорнутого вікна. «Зменшити анімації» у застосунку чи системі показує статичний кадр.','Paused while hidden or minimized. Reduced motion in the app or system shows a still frame.')}</p></>}
      {['image','gif','video'].includes(draft.kind)&&<label className="dashboard-background-control">{text('Заполнение','Заповнення','Image fit')}<select value={draft.fit} onChange={e=>update({fit:e.target.value as Background['fit']})}><option value="cover">{text('Заполнить экран','Заповнити екран','Fill screen')}</option><option value="contain">{text('Показать целиком','Показати повністю','Show entire image')}</option></select></label>}
      {ranges.filter(([key])=>['image','gif','video'].includes(draft.kind)||!['positionX','positionY'].includes(key)).map(([key,label,min,max,unit])=><label key={key} className="dashboard-background-control"><span>{label}<output>{draft[key]} {unit}</output></span><input aria-label={label} type="range" min={min} max={max} value={draft[key]} onChange={e=>update({[key]:Number(e.target.value)})}/></label>)}
      <label className="dashboard-background-readability"><input type="checkbox" checked={draft.readable} onChange={e=>update({readable:e.target.checked})}/>{text('Защищать читаемость карточек','Захищати читабельність карток','Protect card readability')}</label>
      <p>{text('Приглушает обои. Выбранная вручную прозрачность карточек и текста не меняется.','Приглушує шпалери. Обрана вручну прозорість карток і тексту не змінюється.','Dims the wallpaper without changing your chosen card or text opacity.')}</p>
      <p>{text('Добавляет минимум 80% подложки прозрачным блокам и не даёт их содержимому стать почти невидимым. Сохранённый стиль блока не меняется.','Додає щонайменше 80% підкладки прозорим блокам і не дає вмісту стати майже невидимим. Збережений стиль блока не змінюється.','Adds at least an 80% backing to transparent blocks and keeps their contents visible. Saved block styles are unchanged.')}</p>
     </>}
    </div>
   </div></div>
   <footer className="dashboard-background-footer"><button type="button" className="secondary-button" onClick={close}>{text('Отмена','Скасувати','Cancel')}</button><button type="button" className="primary-button" disabled={busy||disabled} onClick={()=>void apply()}>{text('Применить к холсту','Застосувати до полотна','Apply to canvas')}</button></footer>
  </Modal>
 </>
}
