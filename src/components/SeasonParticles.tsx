import {useEffect,useRef,useSyncExternalStore} from 'react'
import {createPortal} from 'react-dom'
import type {CalendarSeason} from '../services/seasons'
import {advanceSeasonParticle,makeSeasonParticle,repelSeasonParticle} from '../services/seasonParticles'
import './SeasonParticles.css'
import { currentWeather, subscribeWeather, weatherAtmosphere } from '../services/weatherAtmosphere'

/** Pointer-transparent decoration: pointer motion influences particles without capturing clicks. */
export function SeasonParticles({season:calendar,reducedMotion=false,now=new Date()}:{season:CalendarSeason;reducedMotion?:boolean;now?:Date}) {
 const weather=useSyncExternalStore(subscribeWeather,currentWeather)
 const atmosphere=weatherAtmosphere(calendar,weather,now),season=atmosphere.effect as CalendarSeason|'rain'|'thunder'|'fog'|'stars'
 const ref=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
  const canvas=ref.current,ctx=canvas?.getContext('2d');if(!canvas||!ctx)return
  const reduce=matchMedia('(prefers-reduced-motion: reduce)'),contrast=matchMedia('(forced-colors: active)')
  let frame=0,last=0,width=innerWidth,height=innerHeight,dpr=1,prev={x:-999,y:-999},deflections=0
  let particles=Array.from({length:innerWidth<600?12:26},()=>{const p=makeSeasonParticle(width,height);return season==='stars'?{...p,vy:0,size:1+Math.random()*1.7}:p})
  const disabled=()=>reducedMotion||reduce.matches||contrast.matches||document.hidden
  const resize=()=>{width=innerWidth;height=innerHeight;dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);particles=particles.map(p=>({...p,x:Math.min(p.x,width),y:Math.min(p.y,height)}))}
  const draw=(time:number)=>{
   if(disabled()){canvas.dataset.running='false';ctx.clearRect(0,0,canvas.width,canvas.height);return}
   frame=requestAnimationFrame(draw)
   if(time-last<32)return
   const dt=last?(time-last)/1000:0;last=time
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height)
   if(season==='thunder'){
    // Slow, local cloud-light glow, never a full-screen flash or strobe.
    ctx.save();ctx.globalAlpha=.06+(.5+.5*Math.sin(time/4500))*.1;ctx.strokeStyle='#b7c9ed';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(width*.82,20);ctx.lineTo(width*.80,58);ctx.lineTo(width*.825,54);ctx.lineTo(width*.805,99);ctx.stroke();ctx.restore()
   }
   for(const p of particles){
    advanceSeasonParticle(p,dt,width,height,season)
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.globalAlpha=season==='summer'?.55:.65
    ctx.fillStyle=season==='autumn'?['#c47739','#dca84e','#b66049'][p.shade]:season==='spring'?['#e8a3ba','#f0c2ce','#cb95b6'][p.shade]:season==='winter'?'#b1cee8':'#dbc975'
    ctx.strokeStyle=season==='winter'?'#a8c7e8':'#945a32';ctx.lineWidth=1
    if(season==='stars'){
     ctx.globalAlpha=.18+(.5+.5*Math.sin(time/1800+p.shade*2+p.x))*.27;ctx.fillStyle='#c7daff';ctx.beginPath();ctx.arc(0,0,p.size,0,Math.PI*2);ctx.fill()
     if(p.shade===0){ctx.strokeStyle='#c7daff';ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(-p.size*2,0);ctx.lineTo(p.size*2,0);ctx.moveTo(0,-p.size*2);ctx.lineTo(0,p.size*2);ctx.stroke()}
    }else if(season==='rain'||season==='thunder'){
     ctx.rotate(-p.angle);ctx.globalAlpha=.24;ctx.strokeStyle='#93bad8';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-3,22);ctx.stroke()
    }else if(season==='fog'){
     ctx.globalAlpha=.03;ctx.fillStyle='#b2cad4';ctx.beginPath();ctx.ellipse(0,0,p.size*18,p.size*3,0,0,Math.PI*2);ctx.fill()
    }else if(season==='winter'){
     for(let i=0;i<3;i++){ctx.rotate(Math.PI/3);ctx.beginPath();ctx.moveTo(-p.size,0);ctx.lineTo(p.size,0);ctx.stroke()}
    }else if(season==='summer'){
     ctx.beginPath();ctx.ellipse(0,0,p.size*.32,p.size*.65,0,0,Math.PI*2);ctx.fill()
    }else{
     ctx.beginPath();ctx.moveTo(0,-p.size);ctx.bezierCurveTo(p.size*1.2,-p.size*.4,p.size*.8,p.size*.6,0,p.size);ctx.bezierCurveTo(-p.size*.8,p.size*.5,-p.size,-p.size*.5,0,-p.size);ctx.fill()
     if(season==='autumn'){ctx.beginPath();ctx.moveTo(0,-p.size*.65);ctx.lineTo(0,p.size*1.25);ctx.stroke()}
    }
    ctx.restore()
   }
  }
  const restart=()=>{cancelAnimationFrame(frame);ctx.clearRect(0,0,canvas.width,canvas.height);last=0;canvas.dataset.running=String(!disabled());if(!disabled())frame=requestAnimationFrame(draw)}
  const move=(event:globalThis.PointerEvent)=>{
   if(disabled()||document.querySelector('[aria-modal=true]'))return
   const dx=Math.max(-50,Math.min(50,event.clientX-prev.x)),dy=Math.max(-50,Math.min(50,event.clientY-prev.y))
   for(const p of particles)if(repelSeasonParticle(p,event.clientX,event.clientY,dx,dy))deflections++
   prev={x:event.clientX,y:event.clientY};canvas.dataset.deflections=String(deflections)
  }
  resize();restart();window.addEventListener('resize',resize);window.addEventListener('pointermove',move,{passive:true});document.addEventListener('visibilitychange',restart);reduce.addEventListener('change',restart);contrast.addEventListener('change',restart)
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',resize);window.removeEventListener('pointermove',move);document.removeEventListener('visibilitychange',restart);reduce.removeEventListener('change',restart);contrast.removeEventListener('change',restart)}
 },[season,reducedMotion])
 return createPortal(<canvas ref={ref} className="season-particles" data-season={season} aria-hidden="true"/>,document.body)
}
