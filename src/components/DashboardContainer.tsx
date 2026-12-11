import {useLayoutEffect,useRef,useState,type ReactNode,type CSSProperties} from 'react'
import {PanelsTopLeft} from 'lucide-react'
import type {DashboardCanvasSettings,DashboardCollection,DashboardItemId,DashboardWidgetSize} from '../types'
import {normalizeContainerOptions} from '../services/dashboardContainer'
import {dashboardItemVisualStyle} from '../services/dashboardCanvas'
import {DashboardSurface} from './DashboardSurface'
import './DashboardCollections.css'

export function DashboardContainer({collection,items,canvas,render}:{collection:DashboardCollection;items:DashboardItemId[];canvas:DashboardCanvasSettings;render:(id:DashboardItemId,capacity:DashboardWidgetSize)=>ReactNode}){
 const options=normalizeContainerOptions(collection.container),root=useRef<HTMLDivElement>(null),[width,setWidth]=useState(0)
 useLayoutEffect(()=>{const el=root.current;if(!el)return;const measure=()=>setWidth(el.clientWidth);const observer=new ResizeObserver(measure);observer.observe(el);measure();return()=>observer.disconnect()},[])
 const columns=Math.max(1,Math.min(options.columns,Math.floor((width-options.padding*2+options.gap)/(220+options.gap))))
 return <section className="dashboard-container" data-dashboard-container={collection.id} style={collection.background&&!collection.style?{background:`color-mix(in srgb, ${collection.background.color} ${collection.background.opacity}%, transparent)`}:undefined}>
  <header><PanelsTopLeft size={17}/><strong>{collection.name}</strong><span>{items.length}</span></header>
  <div className="dashboard-container-grid" ref={root} style={{gridTemplateColumns:`repeat(${columns},minmax(0,1fr))`,gap:options.gap,padding:options.padding}}>
   {items.map(id=><DashboardSurface key={id} id={id} bounded className="dashboard-container-child dashboard-styled-item" style={{...dashboardItemVisualStyle(id,canvas),gridColumn:`span ${Math.min(columns,options.spans?.[id]??1)}`,height:options.heights?.[id]??240,'--dashboard-rotation':'0deg'} as CSSProperties}>{capacity=>render(id,capacity)}</DashboardSurface>)}
  </div>
 </section>
}
