import type {CanvasGuide} from '../services/dashboardGuides'

export function DashboardGuides({guides,zoom}:{guides:CanvasGuide[];zoom:number}){
 return <div className="home-studio-guides" aria-hidden="true">{guides.map((g,index)=>
  <div key={index} data-guide-kind={g.kind} data-guide-axis={g.axis} className={`home-studio-guide is-${g.axis} is-${g.kind}`} style={g.axis==='x'?{left:g.at,top:g.from,height:Math.max(1,g.to-g.from)}:{top:g.at,left:g.from,width:Math.max(1,g.to-g.from)}}>
   {g.kind!=='align'&&<><i/><i/>{g.label!==undefined&&<span style={{transform:`translate(-50%, -50%) scale(${1/zoom})`}}>{Math.round(g.label)} px</span>}</>}
  </div>)}
 </div>
}
