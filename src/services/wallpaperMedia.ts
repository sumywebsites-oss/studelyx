import {db} from '../database/db'
import {useAppStore} from '../store/useAppStore'
import type {DashboardLayoutDocument} from '../types'
import {MAX_WALLPAPER_FILE_BYTES,normalizeDashboardBackground,validBackgroundImage} from './dashboardBackground'
import {dashboardCanvasFile,readDashboardCanvasFile} from './dashboardTemplatesModel'

export type PreparedWallpaper={file:File;poster:string;kind:'gif'|'video'}
export async function wallpaperMime(blob:Blob):Promise<string|null>{
 const bytes=new Uint8Array(await blob.slice(0,16).arrayBuffer()),str=(a:number,b:number)=>String.fromCharCode(...bytes.slice(a,b))
 if(blob.type==='image/gif'&&['GIF87a','GIF89a'].includes(str(0,6)))return 'image/gif'
 if(blob.type==='video/mp4'&&str(4,8)==='ftyp')return 'video/mp4'
 if(blob.type==='video/webm'&&bytes[0]===0x1a&&bytes[1]===0x45&&bytes[2]===0xdf&&bytes[3]===0xa3)return 'video/webm'
 return null
}
function posterFor(source:CanvasImageSource,width:number,height:number){
 const ratio=Math.min(1,960/Math.max(width,height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(width*ratio));c.height=Math.max(1,Math.round(height*ratio))
 const ctx=c.getContext('2d');if(!ctx)throw Error('decode');ctx.drawImage(source,0,0,c.width,c.height)
 const poster=c.toDataURL('image/webp',.6);if(!validBackgroundImage(poster))throw Error('size');return poster
}
export async function prepareWallpaperMedia(file:File):Promise<PreparedWallpaper>{
 if(!file.size||file.size>MAX_WALLPAPER_FILE_BYTES)throw Error('size')
 const type=await wallpaperMime(file);if(!type)throw Error('format')
 if(type==='image/gif'){
  const bytes=new Uint8Array(await file.slice(0,10).arrayBuffer()),width=bytes[6]+bytes[7]*256,height=bytes[8]+bytes[9]*256
  if(!width||!height||width>3840||height>2160)throw Error('dimensions')
  const bitmap=await createImageBitmap(file)
  try{return {file,kind:'gif',poster:posterFor(bitmap,bitmap.width,bitmap.height)}}finally{bitmap.close()}
 }
 const url=URL.createObjectURL(file),video=document.createElement('video');video.muted=true;video.playsInline=true;video.preload='auto'
 try {
  await new Promise<void>((resolve,reject)=>{const timer=window.setTimeout(()=>finish(Error('decode')),12_000);const finish=(error?:Error)=>{clearTimeout(timer);video.onloadeddata=null;video.onerror=null;if(error)reject(error);else resolve()};video.onloadeddata=()=>finish();video.onerror=()=>finish(Error('decode'));video.src=url;video.load()})
  // Some locally recorded WebM clips omit the duration header. Seeking forces
  // the browser to discover the end; still reject genuinely unbounded media.
  if(video.duration===Infinity){
   const seek=(time:number)=>new Promise<void>((resolve,reject)=>{const timer=window.setTimeout(()=>finish(Error('decode')),8000);const finish=(error?:Error)=>{clearTimeout(timer);video.onseeked=null;video.onerror=null;if(error)reject(error);else resolve()};video.onseeked=()=>finish();video.onerror=()=>finish(Error('decode'));video.currentTime=time})
   await seek(1e10);await seek(0)
  }
  if(!Number.isFinite(video.duration)||video.duration>120||video.duration<=0||video.videoWidth>3840||video.videoHeight>2160)throw Error('dimensions')
  return {file,kind:'video',poster:posterFor(video,video.videoWidth,video.videoHeight)}
 }finally{video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(url)}
}
export async function storeWallpaperMedia(userId:string,media:PreparedWallpaper):Promise<string>{
 if(useAppStore.getState().userId!==userId)throw Error('Профиль изменился / Профіль змінився')
 if(!await wallpaperMime(media.file)||media.file.size>MAX_WALLPAPER_FILE_BYTES||!validBackgroundImage(media.poster))throw Error('format')
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await media.file.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')
 const id=`wallpaper-${userId}-${hash}`
 await db.transaction('rw',db.files,db.settings,async()=>{
  if(useAppStore.getState().userId!==userId||!await db.settings.where('userId').equals(userId).first())throw Error('Профиль изменился / Профіль змінився')
  const existing=await db.files.get(id)
  if(existing){if(existing.userId!==userId)throw Error('owner');return}
  const current=await db.files.where('userId').equals(userId).filter(f=>f.id.startsWith('wallpaper-')).toArray()
  if(current.reduce((sum,f)=>sum+f.size,0)+media.file.size>100*1024*1024)throw Error('Обои занимают более 100 МБ. Удали ненужные в разделе «Файлы обоев» ниже. / Шпалери займають понад 100 МБ. Видали непотрібні в розділі «Файли шпалер» нижче.')
  const extension=media.file.type==='image/gif'?'gif':media.file.type==='video/mp4'?'mp4':'webm'
  await db.files.put({id,userId,name:`Studelyx wallpaper ${hash.slice(0,8)}.${extension}`,type:media.file.type,size:media.file.size,data:media.file,createdAt:new Date().toISOString()})
  if(useAppStore.getState().userId!==userId)throw Error('Профиль изменился / Профіль змінився')
 })
 return id
}
const dataUrl=(blob:Blob)=>new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob)})
export async function exportWallpaperCanvas(userId:string|undefined,name:string,layout:DashboardLayoutDocument){
 const file=dashboardCanvasFile(name,layout),b=file.layout.canvas?.background
 if(!b?.mediaId)return file
 const asset=await db.files.get(b.mediaId)
 if(!userId||asset?.userId!==userId||useAppStore.getState().userId!==userId||asset.data.size>MAX_WALLPAPER_FILE_BYTES||!await wallpaperMime(asset.data))throw Error('Файл обоев недоступен. Выбери его заново. / Файл шпалер недоступний. Обери його знову.')
 return {...file,version:2,layout:{...file.layout,canvas:{...file.layout.canvas!,background:{...b,mediaId:'wallpaper-exported'}}},asset:await dataUrl(asset.data)}
}
export async function importWallpaperCanvas(userId:string|undefined,value:unknown){
 if(!value||typeof value!=='object')throw Error('format')
 const source=value as {version?:number;asset?:unknown}
 const file=readDashboardCanvasFile(source.version===2?{...source,version:1}:source)
 const b=normalizeDashboardBackground(file.layout.canvas?.background)
 if(!b.mediaId)return file
 if(source.version!==2||!userId||typeof source.asset!=='string')throw Error('В файле нет самих обоев. Экспортируй холст заново. / У файлі немає шпалер. Експортуй полотно знову.')
 // Decode only a bounded, explicit local data URL; never fetch an imported URL.
 const comma=source.asset.indexOf(','),meta=source.asset.slice(0,comma),encoded=source.asset.slice(comma+1)
 if(comma<0||!/^data:(image\/gif|video\/(mp4|webm));base64$/.test(meta)||encoded.length>Math.ceil(MAX_WALLPAPER_FILE_BYTES/3)*4||/[^A-Za-z0-9+/=]/.test(encoded))throw Error('format')
 const binary=atob(encoded),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0)),type=meta.slice(5,-7)
 const media=await prepareWallpaperMedia(new File([bytes],'wallpaper',{type}))
 const mediaId=await storeWallpaperMedia(userId,media)
 return {...file,layout:{...file.layout,canvas:{...file.layout.canvas!,background:{...b,kind:media.kind,mediaId,poster:media.poster}}}}
}
