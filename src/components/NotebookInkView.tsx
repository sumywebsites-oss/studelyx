import {useId,type ReactNode} from 'react'
import {notebookLayers,type NotebookLayer,type NotebookStroke} from '../services/notebookInkModel'
export function InkShape({stroke:s}:{stroke:NotebookStroke}){
 const p=s.points[0],q=s.points.at(-1)!,props={stroke:s.color,strokeWidth:s.width,fill:s.fill??'none',opacity:s.tool==='marker'?.32:1,strokeLinecap:'round' as const,strokeLinejoin:'round' as const,'data-ink-id':s.id}
 if(s.tool==='fill')return <image data-ink-id={s.id} href={s.image} x={p.x} y={p.y} width={q.x-p.x} height={q.y-p.y}/>
 if(s.tool==='rectangle')return <rect {...props} x={Math.min(p.x,q.x)} y={Math.min(p.y,q.y)} width={Math.abs(p.x-q.x)} height={Math.abs(p.y-q.y)}/>
 if(s.tool==='ellipse')return <ellipse {...props} cx={(p.x+q.x)/2} cy={(p.y+q.y)/2} rx={Math.abs(p.x-q.x)/2} ry={Math.abs(p.y-q.y)/2}/>
 if(s.points.length===1)return <circle {...props} cx={p.x} cy={p.y} r={s.width/2} fill={s.color}/>
 return <polyline {...props} points={s.points.map(p=>`${p.x},${p.y}`).join(' ')}/>
}
export function NotebookInkView({ink,layers}:{ink:NotebookStroke[];layers?:NotebookLayer[]}){
 const prefix=useId().replace(/[^a-z0-9]/gi,'')
 return <>{notebookLayers(layers).filter(l=>!l.hidden).map(layer=>{
   let nodes:ReactNode[]=[];const defs:ReactNode[]=[]
   for(const s of ink.filter(s=>(s.layerId??'base')===layer.id)){
     if(s.tool==='erase'){const id=prefix+s.id;defs.push(<mask key={id} id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1300"><rect width="1000" height="1300" fill="white"/><InkShape stroke={{...s,color:'#000000',fill:undefined}}/></mask>);nodes=[<g key={id} mask={`url(#${id})`}>{nodes}</g>]}
     else nodes.push(<InkShape key={s.id} stroke={s}/>)
   }
   return <g key={layer.id} data-layer={layer.id}><defs>{defs}</defs>{nodes}</g>
 })}</>
}
