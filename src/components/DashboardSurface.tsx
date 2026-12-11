import {useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import type {DashboardItemId,DashboardWidgetSize} from '../types'
import {dashboardCapacity} from '../services/dashboardDetail'

export function DashboardSurface({id,className,style,children,bounded}:{id:DashboardItemId;className:string;style:CSSProperties;children:(capacity:DashboardWidgetSize)=>ReactNode;bounded?:boolean}){
 const root=useRef<HTMLDivElement>(null),[capacity,setCapacity]=useState<DashboardWidgetSize>('small')
 const scale=Math.min(1.5,Math.max(.75,Number((style as Record<string,unknown>)['--dashboard-content-scale'])||1))
 useLayoutEffect(()=>{
  const node=root.current;if(!node)return
  const measure=()=>{const font=(parseFloat(getComputedStyle(document.documentElement).fontSize)||16)/16;setCapacity(dashboardCapacity(id,node.clientWidth/font/scale,node.clientHeight/font/scale,bounded??getComputedStyle(node).position==='absolute'))}
  const observer=new ResizeObserver(measure);observer.observe(node);observer.observe(document.documentElement);const probe=node.querySelector('.dashboard-font-probe');if(probe)observer.observe(probe);measure()
  return()=>observer.disconnect()
 },[id,scale,bounded])
 return <div ref={root} className={className} style={style} data-dashboard-item={id} data-dashboard-capacity={capacity} data-content-scaled={scale!==1}><span className="dashboard-font-probe" aria-hidden="true"/>{children(capacity)}</div>
}
