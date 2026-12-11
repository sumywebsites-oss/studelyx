import {customWidgetVisible,CUSTOM_WIDGET_IDS} from '../services/dashboardCustomWidgets'
import {completeDashboardPlacements,DASHBOARD_ACTIVE_ITEMS} from '../services/dashboardLayout'
import {normalizeDashboardCanvas,resolveDashboardCanvas} from '../services/dashboardCanvas'
import {dashboardSurfaceItems,dashboardCollectionFor} from '../services/dashboardCollections'
import type {DashboardLayoutDocument,Language} from '../types'
import {DashboardBackground} from './DashboardBackground'

/** A data-free preview generated from the saved geometry, never a stale screenshot. */
export function DashboardCanvasThumbnail({layout,language}:{layout:DashboardLayoutDocument;language:Language}){
 const canvas=normalizeDashboardCanvas(layout.canvas)
 const hidden=new Set<string>([...layout.hiddenWidgets,...layout.hiddenSections])
 const dock=(canvas.headerWidgets??[]).filter(id=>!hidden.has(id))
 const visible=DASHBOARD_ACTIVE_ITEMS.filter(id=>customWidgetVisible(id,canvas.customWidgets)&&!hidden.has(id)&&!dock.includes(id as typeof dock[number]))
 const positions={...completeDashboardPlacements(layout.placements),...resolveDashboardCanvas(visible,layout.placements,canvas)},surface=dashboardSurfaceItems(visible,canvas)
 const baseLabels=language==='ru'?{date:'Дата',time:'Часы',weather:'Погода',streak:'Серия',lesson:'Текущий урок',continue:'Продолжить чтение',today:'Сегодня',academic:'Учебный год',homework:'Домашние задания',stats:'Материалы',recent:'Недавнее',favorites:'Избранное'}:{date:'Дата',time:'Годинник',weather:'Погода',streak:'Серія',lesson:'Поточний урок',continue:'Продовжити читання',today:'Сьогодні',academic:'Навчальний рік',homework:'Домашні завдання',stats:'Матеріали',recent:'Нещодавнє',favorites:'Обране'}
 const labels={...baseLabels,...Object.fromEntries(CUSTOM_WIDGET_IDS.map(id=>[id,canvas.customWidgets?.find(w=>w.id===id)?.title||'Моя картка']))} as Record<string,string>
 const height=Math.max(6,...visible.map(id=>positions[id].y+positions[id].h))*76+132
 return <svg className="dashboard-canvas-thumbnail" viewBox={`0 0 1240 ${height}`} aria-hidden="true">
  <rect width="1240" height={height} rx="24" fill="var(--bg)"/>
  {canvas.background?.kind!=='none'&&<foreignObject width="1240" height={height}><div style={{position:'relative',isolation:'isolate',width:'100%',height:'100%',borderRadius:24}}><DashboardBackground value={canvas.background} still/></div></foreignObject>}
  <rect x="20" y="16" width="1200" height="88" rx="16" fill="var(--surface-2)"/>
  <text x="42" y="53" fill="var(--text)" fontSize="27" fontWeight="700">{language==='ru'?'Твой учебный день':'Твій навчальний день'}</text>
  <rect x="42" y="69" width="240" height="8" rx="4" fill="var(--line)"/>
  {dock.map((id,index)=><g key={id}><rect x={685+index*128} y="33" width="116" height="50" rx="10" fill="var(--accent-soft)"/><text x={743+index*128} y="65" textAnchor="middle" fontSize="19" fill="var(--accent-2)">{labels[id]}</text></g>)}
  {canvas.layerOrder.filter(id=>surface.includes(id)).map(id=>{
   const r=positions[id],x=r.x*100+24,y=r.y*76+120,w=r.w*100-8,h=r.h*76-8,style=canvas.styles[id],collection=dashboardCollectionFor(canvas,id)
   return <g key={id} transform={`rotate(${canvas.mode==='free'?style?.rotation??0:0} ${x+w/2} ${y+h/2})`} opacity={Math.max(canvas.background?.kind!=='none'&&canvas.background?.readable?90:0,style?.contentOpacity??100)/100}>
    <rect x={x} y={y} width={w} height={h} rx="14" fill={style?.background||'var(--surface-2)'} fillOpacity={Math.max(canvas.background?.kind!=='none'&&canvas.background?.readable?80:0,style?.backgroundOpacity??100)/100} stroke="var(--line)" strokeWidth="2"/>
    <rect x={x+18} y={y+21} width="8" height="24" rx="4" fill="var(--accent)"/>
    <text x={x+38} y={y+40} fontSize="22" fill="var(--text)" fontWeight="600">{collection?.name||labels[id]}</text>
    {h>115&&collection?.kind==='container'?collection.items.slice(0,4).map((member,i)=><g key={member}><rect x={x+16+(i%2)*(w-24)/2} y={y+60+Math.floor(i/2)*(h-80)/2} width={(w-40)/2} height={(h-104)/2} rx="8" fill="var(--accent-soft)"/><text x={x+23+(i%2)*(w-24)/2} y={y+83+Math.floor(i/2)*(h-80)/2} fontSize="15" fill="var(--text-2)">{labels[member]}</text></g>):h>115&&[0,1,2].map(i=><rect key={i} x={x+20} y={y+67+i*22} width={Math.max(20,(w-48)*(i===1?.6:.82))} height="9" rx="4" fill="var(--line)"/>)}
    {h>220&&<rect x={x+20} y={y+h-40} width={Math.min(140,w-40)} height="16" rx="8" fill="var(--accent-soft)"/>}
   </g>
  })}
 </svg>
}
