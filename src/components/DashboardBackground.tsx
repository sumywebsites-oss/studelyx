import {memo,useEffect,useMemo,useRef,useState,type CSSProperties} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {db} from '../database/db'
import {useAppStore} from '../store/useAppStore'
import {isDesktopWindowHidden} from '../services/desktopBackground'
import type {DashboardBackground as Background} from '../types'
import {backgroundVisualStyle,normalizeDashboardBackground} from '../services/dashboardBackground'
import './DashboardBackground.css'

export const DashboardBackground=memo(function DashboardBackground({value,still=false,source}:{value?:Background;still?:boolean;source?:Blob}){
 const b=useMemo(()=>normalizeDashboardBackground(value),[value]),uid=useAppStore(s=>s.userId)
 const root=useRef<HTMLDivElement>(null),video=useRef<HTMLVideoElement>(null)
 const media=useLiveQuery(async()=>{
  if(still||source||!b.mediaId||!uid)return undefined
  const file=await db.files.get(b.mediaId)
  return file?.userId===uid&&(b.kind==='gif'?file.type==='image/gif':['video/mp4','video/webm'].includes(file.type))?{id:file.id,userId:file.userId,blob:file.data}:undefined
 },[b.mediaId,b.kind,uid,source,still])
 const [url,setUrl]=useState<{blob:Blob;value:string}|null>(null)
 const blob=source??(media?.id===b.mediaId&&media?.userId===uid?media?.blob:undefined)
 useEffect(()=>{if(!blob||still){setUrl(null);return}const value=URL.createObjectURL(blob);setUrl({blob,value});return()=>URL.revokeObjectURL(value)},[blob,still])
 const [canMove,setCanMove]=useState(false),[inView,setInView]=useState(true),[failed,setFailed]=useState(false)
 useEffect(()=>{setFailed(false)},[b.mediaId,source])
 useEffect(()=>{
  if(still||!['gif','video','live-aurora'].includes(b.kind))return
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const update=()=>setCanMove(!document.hidden&&!isDesktopWindowHidden()&&!reduced.matches&&document.documentElement.dataset.reduceMotion!=='true')
  const observer=new MutationObserver(update);observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-reduce-motion']})
  update();document.addEventListener('visibilitychange',update);reduced.addEventListener('change',update)
  window.addEventListener('studelyx:desktop-visibility',update)
  return()=>{observer.disconnect();document.removeEventListener('visibilitychange',update);reduced.removeEventListener('change',update);window.removeEventListener('studelyx:desktop-visibility',update)}
 },[still,b.kind])
 useEffect(()=>{if(still||!root.current)return;const observer=new IntersectionObserver(entries=>setInView(entries.some(e=>e.isIntersecting)));observer.observe(root.current);return()=>observer.disconnect()},[still,b.kind])
 const active=!still&&b.animate!==false&&canMove&&inView&&!failed
 const src=url?.blob===blob?url?.value:undefined
 useEffect(()=>{const node=video.current;if(!node)return;node.muted=true;node.volume=0;if(active&&src)void node.play().catch(()=>setFailed(true));else node.pause()},[active,src])
 if(b.kind==='none')return null
 const poster=b.kind==='image'?b.image:b.poster
 return <div ref={root} className="dashboard-background" aria-hidden="true" data-background-kind={b.kind} data-background-fit={b.fit} style={{'--wallpaper-bleed':`${b.blur*3}px`} as CSSProperties} data-wallpaper-playing={active} data-wallpaper-missing={!!b.mediaId&&!source&&!still&&!media}>
  {b.kind==='video'?<>
   {poster&&<img className="dashboard-background-art" src={poster} alt="" draggable={false} style={backgroundVisualStyle(b)}/>}
   {src&&!still&&<video ref={video} className="dashboard-background-art" src={src} poster={poster} muted loop playsInline preload="metadata" disablePictureInPicture onError={()=>setFailed(true)} style={{...backgroundVisualStyle(b),visibility:active?'visible':'hidden'}}/>}
  </>:b.kind==='gif'||b.kind==='image'?<img className="dashboard-background-art" src={b.kind==='gif'&&active&&src?src:poster} alt="" draggable={false} onError={()=>setFailed(true)} style={backgroundVisualStyle(b)}/>:<div className={`dashboard-background-art${b.kind==='live-aurora'?' wallpaper-live-aurora':''}`} style={{...backgroundVisualStyle(b),animationPlayState:active?'running':'paused'}}/>}
  <div className="dashboard-background-dim" style={{opacity:b.dim/100}}/>
  <div className="dashboard-background-overlay" style={{opacity:b.overlay/100}}/>
 </div>
})
