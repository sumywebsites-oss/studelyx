import type {CSSProperties} from 'react'
import type {DashboardBackground,UserSettings} from '../types/index.ts'

// Embedded, bounded raster assets keep a canvas portable and usable offline.
export const MAX_BACKGROUND_DATA_LENGTH=360_000
export const MAX_CANVAS_DOCUMENT_LENGTH=480_000
export const MAX_CANVAS_FILE_BYTES=600_000
export const MAX_WALLPAPER_FILE_BYTES=20*1024*1024
export const MAX_ANIMATED_CANVAS_BYTES=30*1024*1024
export const BACKGROUND_PRESETS={
 aurora:'radial-gradient(ellipse at 15% 15%, #3a9e9670, transparent 60%), radial-gradient(ellipse at 80% 75%, #7554be99, transparent 65%), linear-gradient(135deg, #132735, #1c233f)',
 dusk:'radial-gradient(ellipse at 85% 10%, #ffcc8766, transparent 55%), linear-gradient(150deg, #253454, #81587b 60%, #c28a74)',
 paper:'repeating-linear-gradient(0deg, transparent 0 27px, #95846926 27px 28px), linear-gradient(115deg, #e4dbc7, #faf4e6)',
} as const
const bound=(v:unknown,fallback:number,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.round(Math.min(max,Math.max(min,v))):fallback
export function validBackgroundImage(v:unknown):v is string {
 if(typeof v!=='string'||v.length>MAX_BACKGROUND_DATA_LENGTH)return false
 // No URLs, SVG, HTML or arbitrary CSS. Verify a raster signature as well as MIME.
 const match=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(v)
 if(!match||match[2].length%4!==0)return false
 const bytes=atob(match[2].slice(0,48))
 return match[1]==='jpeg'?bytes.startsWith('\xff\xd8\xff'):match[1]==='png'?bytes.startsWith('\x89PNG\r\n\x1a\n'):bytes.startsWith('RIFF')&&bytes.slice(8,12)==='WEBP'
}
export function normalizeDashboardBackground(value:unknown):DashboardBackground {
 const v=value&&typeof value==='object'?value as Partial<DashboardBackground>:{}
 const media=(v.kind==='gif'||v.kind==='video')&&typeof v.mediaId==='string'&&/^wallpaper-[a-zA-Z0-9_-]{1,180}$/.test(v.mediaId)&&validBackgroundImage(v.poster)
 const kind=media?v.kind!:v.kind==='image'&&validBackgroundImage(v.image)?'image':v.kind==='live-aurora'?'live-aurora':v.kind&&Object.hasOwn(BACKGROUND_PRESETS,v.kind)?v.kind:'none'
 return {kind,...(kind==='image'?{image:v.image}:{}),...(media?{mediaId:v.mediaId,poster:v.poster}:{}),scope:v.scope==='app'?'app':'home',animate:v.animate!==false,fit:v.fit==='contain'?'contain':'cover',positionX:bound(v.positionX,50,0,100),positionY:bound(v.positionY,50,0,100),scale:bound(v.scale,100,100,200),blur:bound(v.blur,0,0,24),dim:bound(v.dim,15,0,85),brightness:bound(v.brightness,100,40,160),saturation:bound(v.saturation,100,0,200),overlay:bound(v.overlay,15,0,90),readable:v.readable!==false}
}
export function backgroundVisualStyle(value:DashboardBackground):CSSProperties {
 const b=normalizeDashboardBackground(value)
 return {objectFit:b.fit,objectPosition:`${b.positionX}% ${b.positionY}%`,backgroundImage:b.kind==='live-aurora'?BACKGROUND_PRESETS.aurora:b.kind in BACKGROUND_PRESETS?BACKGROUND_PRESETS[b.kind as keyof typeof BACKGROUND_PRESETS]:undefined,filter:`blur(${b.blur}px) brightness(${b.brightness}%) saturate(${b.saturation}%)`,transform:`scale(${b.scale/100})`,transformOrigin:`${b.positionX}% ${b.positionY}%`}
}
export function wallpaperFileIds(settings:Partial<UserSettings>|undefined):string[]{
 const backgrounds=[settings?.dashboardCanvas?.background,...(settings?.dashboardLayoutTemplates??[]).map(t=>t.layout.canvas?.background),...(settings?.dashboardLayoutHistory??[]).map(t=>t.layout.canvas?.background)]
 return [...new Set(backgrounds.map(b=>normalizeDashboardBackground(b).mediaId).filter((id):id is string=>!!id))]
}
/** Settings-only files deliberately carry a still frame, never a foreign file reference. */
export function stillWallpaper(background:DashboardBackground):DashboardBackground {
 const b=normalizeDashboardBackground(background)
 return b.mediaId?normalizeDashboardBackground({...b,kind:'image',image:b.poster}):b
}
