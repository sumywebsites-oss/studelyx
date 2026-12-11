import {useEffect,useRef,useState,type RefObject} from 'react'
import {AnatomyScene,type AnatomyTool,type AnatomyView} from '../services/anatomyScene'
import {loadAnatomyAsset} from '../services/anatomyAsset'
import {anatomyPacks,type AnatomyLayer} from '../data/anatomyPacks'
type Status='loading'|'ready'|'error'
interface Options {
 host:RefObject<HTMLDivElement|null>;layer:AnatomyLayer;context:boolean;selectedId:string|null;hidden:Set<string>;tool:AnatomyTool;canvasLabel:string
 onSelect:(id:string)=>void;onHover:(id:string|null)=>void;onViewChange:(view:AnatomyView|'free')=>void
}
const assetUrl=(layer:AnatomyLayer)=>new URL(`${import.meta.env.BASE_URL}content/${anatomyPacks[layer].path}/${anatomyPacks[layer].asset}`,document.baseURI).href
export function useAnatomyScene(options:Options){
 const latest=useRef(options);latest.current=options
 const scene=useRef<AnatomyScene|null>(null),loaded=useRef(new Set<AnatomyLayer>())
 const [base,setBase]=useState<Status>('loading'),[optional,setOptional]=useState<Partial<Record<AnatomyLayer,Status>>>({})
 const [baseProgress,setBaseProgress]=useState(0),[optionalProgress,setOptionalProgress]=useState(0)
 const [baseAttempt,setBaseAttempt]=useState(0),[optionalAttempt,setOptionalAttempt]=useState(0)
 const {host,canvasLabel,layer,context,selectedId,hidden,tool}=options
 useEffect(()=>{
   if(!host.current)return
   let disposed=false,controller:AnatomyScene|null=null
   const abort=new AbortController(),timeout=window.setTimeout(()=>abort.abort(),45000)
   loaded.current.clear();setBase('loading');setBaseProgress(0);setOptional({});setOptionalProgress(0)
   const fail=()=>{if(disposed)return;abort.abort();setBase('error');controller?.dispose();scene.current=null;latest.current.onHover(null)}
   try {
     controller=new AnatomyScene(host.current,{canvasLabel,onSelect:id=>latest.current.onSelect(id),onHover:id=>latest.current.onHover(id),onViewChange:view=>latest.current.onViewChange(view),onContextLost:fail})
     scene.current=controller
     controller.setLayer(latest.current.layer,latest.current.context);controller.setTool(latest.current.tool);controller.sync(latest.current.selectedId,latest.current.hidden)
     void loadAnatomyAsset(assetUrl('skeleton'),anatomyPacks.skeleton,abort.signal,value=>{if(!disposed)setBaseProgress(value)})
       .then(async buffer=>{if(disposed)return;await controller?.setModel(buffer,new Set(anatomyPacks.skeleton.parts.map(p=>p.id)));abort.signal.throwIfAborted();if(!disposed)setBase('ready')})
       .catch(fail).finally(()=>clearTimeout(timeout))
   }catch{clearTimeout(timeout);fail()}
   return()=>{disposed=true;abort.abort();clearTimeout(timeout);controller?.dispose();scene.current=null}
 },[host,canvasLabel,baseAttempt])
 useEffect(()=>{
   if(base!=='ready'||layer==='skeleton'||!scene.current)return
   if(loaded.current.has(layer)){setOptional(current=>({...current,[layer]:'ready'}));return}
   const controller=scene.current,abort=new AbortController(),timeout=window.setTimeout(()=>abort.abort(),45000)
   let disposed=false
   setOptional(current=>({...current,[layer]:'loading'}));setOptionalProgress(0)
   void loadAnatomyAsset(assetUrl(layer),anatomyPacks[layer],abort.signal,value=>{if(!disposed)setOptionalProgress(value)})
     .then(async buffer=>{if(disposed)return;await controller.addModel(buffer,new Set(anatomyPacks[layer].parts.map(p=>p.id)),layer);abort.signal.throwIfAborted();if(!disposed){loaded.current.add(layer);setOptional(current=>({...current,[layer]:'ready'}))}})
     .catch(()=>{if(!disposed)setOptional(current=>({...current,[layer]:'error'}))}).finally(()=>clearTimeout(timeout))
   return()=>{disposed=true;abort.abort();clearTimeout(timeout)}
 },[base,layer,optionalAttempt])
 const status=base!=='ready'?base:layer==='skeleton'?'ready':optional[layer]??'loading'
 useEffect(()=>{scene.current?.setLayer(layer,context);scene.current?.sync(selectedId,hidden)},[layer,context,selectedId,hidden,status])
 useEffect(()=>{scene.current?.setTool(tool)},[tool,status])
 const retry=()=>{if(base==='error')setBaseAttempt(value=>value+1);else setOptionalAttempt(value=>value+1)}
 return {scene,status,loadingLayer:base!=='ready'?'skeleton':layer,progress:base!=='ready'||layer==='skeleton'?baseProgress:optionalProgress,retry}
}
