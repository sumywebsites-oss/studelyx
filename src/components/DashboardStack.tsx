import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {ChevronLeft,ChevronRight,Layers,Pause,Play} from 'lucide-react'
import type {DashboardCollection,DashboardSlotTarget,DashboardWidgetSize,Language} from '../types'
import {normalizeStackOptions} from '../services/dashboardStack'
import {dashboardCapacity} from '../services/dashboardDetail'
import {isDesktopWindowHidden} from '../services/desktopBackground'
import './DashboardCollections.css'

export function DashboardStack({collection,items,language,preview,title,render,relevant}: {
 collection:DashboardCollection;items:DashboardSlotTarget[];language:Language;preview?:boolean;
 title:(id:DashboardSlotTarget)=>string;render:(id:DashboardSlotTarget,capacity:DashboardWidgetSize)=>ReactNode;relevant?:DashboardSlotTarget
}){
 const [chosen,setChosen]=useState<DashboardSlotTarget|undefined>(collection.activeItem),[hover,setHover]=useState(false),[focus,setFocus]=useState(false),[paused,setPaused]=useState(false),[hidden,setHidden]=useState(document.hidden)
 const header=useRef<HTMLElement>(null),manualUntil=useRef(0),wheelAt=useRef(0),gesture=useRef<{x:number;y:number;id:number}|undefined>(undefined),options=normalizeStackOptions(collection.stack)
 const content=useRef<HTMLDivElement>(null),[capacity,setCapacity]=useState<DashboardWidgetSize>('small')
 const ru=language==='ru',uk=language==='uk',text=(r:string,u:string,e:string)=>ru?r:uk?u:e
 useEffect(()=>setChosen(collection.activeItem),[collection.activeItem])
 useEffect(()=>{const update=()=>setHidden(document.hidden||isDesktopWindowHidden());update();document.addEventListener('visibilitychange',update);window.addEventListener('studelyx:desktop-visibility',update);return()=>{document.removeEventListener('visibilitychange',update);window.removeEventListener('studelyx:desktop-visibility',update)}},[])
 const active=[preview?collection.activeItem:chosen,...items].find(id=>id&&items.includes(id))!,index=items.indexOf(active),key=items.join('|')
 useLayoutEffect(()=>{const node=content.current;if(!node)return;const measure=()=>{const font=(parseFloat(getComputedStyle(document.documentElement).fontSize)||16)/16;setCapacity(dashboardCapacity(active==='focus'?'homework':active,node.clientWidth/font,node.clientHeight/font))};const observer=new ResizeObserver(measure);observer.observe(node);const probe=node.querySelector('.dashboard-font-probe');if(probe)observer.observe(probe);measure();return()=>observer.disconnect()},[active])
 const choose=(id:DashboardSlotTarget)=>{manualUntil.current=Date.now()+60000;setChosen(id)}
 const move=(delta:number)=>choose(items[(index+delta+items.length)%items.length])
 const suspended=preview||hover||focus||paused||hidden
 useEffect(()=>{
  if(suspended||options.mode==='manual'||items.length<2)return
  const sequence=key.split('|') as DashboardSlotTarget[]
  const tick=()=>{
   if(Date.now()<manualUntil.current)return
   if(options.mode==='smart'){if(relevant&&sequence.includes(relevant))setChosen(relevant);return}
   setChosen(current=>sequence[(Math.max(0,sequence.indexOf(current??sequence[0]))+1)%sequence.length])
  }
  if(options.mode==='smart')tick()
  const timer=setInterval(tick,options.mode==='smart'?1000:options.interval*1000);return()=>clearInterval(timer)
 },[suspended,options.mode,options.interval,key,items.length,relevant])
 useEffect(()=>{
  const node=header.current;if(!node||preview||items.length<2)return
  const wheel=(e:WheelEvent)=>{
   if(e.ctrlKey||e.metaKey||(e.target as Element).closest('select,input,button'))return
   const delta=options.direction==='vertical'?e.deltaY:Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
   if(Math.abs(delta)<4)return
   e.preventDefault();if(Date.now()-wheelAt.current<500)return
   wheelAt.current=Date.now();move(delta>0?1:-1)
  }
  node.addEventListener('wheel',wheel,{passive:false});return()=>node.removeEventListener('wheel',wheel)
 })
 return <section className="dashboard-stack" data-dashboard-stack={collection.id} data-dynamic-slot={collection.kind==='dynamic'||undefined} data-stack-direction={options.direction} data-stack-animation={options.animation} aria-label={collection.name||text('Стек карточек','Стек карток','Card stack')} onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocusCapture={()=>setFocus(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocus(false)}}>
  <header ref={header} className="dashboard-stack-tabs" title={text('Свайп или колесо по заголовку — сменить карточку','Свайп або колесо на заголовку — змінити картку','Swipe or scroll the header to change card')} onPointerDown={e=>{if(preview||items.length<2||(e.target as Element).closest('button,select,input'))return;gesture.current={x:e.clientX,y:e.clientY,id:e.pointerId};e.currentTarget.setPointerCapture(e.pointerId)}} onPointerUp={e=>{const g=gesture.current;gesture.current=undefined;if(!g||g.id!==e.pointerId)return;const dx=e.clientX-g.x,dy=e.clientY-g.y,delta=options.direction==='vertical'?dy:dx,other=options.direction==='vertical'?dx:dy;if(Math.abs(delta)>=40&&Math.abs(delta)>Math.abs(other)*1.2)move(delta<0?1:-1)}} onPointerCancel={()=>{gesture.current=undefined}}>
   <Layers size={16}/><div><strong>{collection.name||text('Стек','Стек','Stack')}</strong><select aria-label={text('Карточка в стеке','Картка у стеку','Stack card')} value={active} disabled={preview} onChange={e=>choose(e.target.value as DashboardSlotTarget)}>{items.map(id=><option key={id} value={id}>{title(id)}</option>)}</select></div><span>{index+1}/{items.length}</span><button type="button" aria-label={text('Предыдущая карточка','Попередня картка','Previous card')} disabled={preview||items.length<2} onClick={()=>move(-1)}><ChevronLeft size={16}/></button><button type="button" aria-label={text('Следующая карточка','Наступна картка','Next card')} disabled={preview||items.length<2} onClick={()=>move(1)}><ChevronRight size={16}/></button>
  </header>
  <div ref={content} className="dashboard-stack-content" data-stack-active={active} key={active}><span className="dashboard-font-probe" aria-hidden="true"/>{render(active,capacity)}</div>
  {(options.indicators||options.mode!=='manual')&&<footer className="dashboard-stack-footer">{options.indicators&&<div className="dashboard-stack-dots" aria-label={text('Карточки стека','Картки стека','Stack pages')}>{items.map(id=><button type="button" key={id} disabled={preview} aria-label={title(id)} aria-current={active===id?'true':undefined} onClick={()=>choose(id)}><i/></button>)}</div>}{options.mode!=='manual'&&<button type="button" className="dashboard-stack-pause" disabled={preview} aria-pressed={paused} aria-label={text('Пауза автосмены','Пауза автозміни','Pause auto changes')} onClick={()=>setPaused(v=>!v)}>{paused?<Play size={14}/>:<Pause size={14}/>}</button>}</footer>}
 </section>
}
