import {floodRegion} from './notebookDrawing'
import type {NotebookStroke} from './notebookInkModel'
export async function fillNotebookRegion(svg:SVGSVGElement,layerId:string,color:string,point:{x:number;y:number}):Promise<NotebookStroke|undefined>{
 const clone=svg.cloneNode(true) as SVGSVGElement;clone.setAttribute('xmlns','http://www.w3.org/2000/svg');clone.setAttribute('width','1000');clone.setAttribute('height','1300')
 clone.querySelectorAll('[data-selection]').forEach(n=>n.remove());clone.querySelectorAll('[data-layer]').forEach(n=>{if(n.getAttribute('data-layer')!==layerId)n.remove()})
 const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)],{type:'image/svg+xml'})),image=new Image(),canvas=document.createElement('canvas');canvas.width=1000;canvas.height=1300
 try{await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(new Error('Fill render failed'));image.src=url});const ctx=canvas.getContext('2d')!;ctx.drawImage(image,0,0);const data=ctx.getImageData(0,0,1000,1300),r=floodRegion(data.data,1000,1300,Math.min(999,Math.floor(point.x)),Math.min(1299,Math.floor(point.y)))
 if(!r.count)return
 const output=document.createElement('canvas');output.width=r.maxX-r.minX+1;output.height=r.maxY-r.minY+1;const target=output.getContext('2d')!,pixels=target.createImageData(output.width,output.height),rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16))
 for(let y=r.minY;y<=r.maxY;y++)for(let x=r.minX;x<=r.maxX;x++)if(r.mask[y*1000+x]===2){const p=((y-r.minY)*output.width+x-r.minX)*4;pixels.data.set([...rgb,255],p)}
 target.putImageData(pixels,0,0);return{id:crypto.randomUUID(),tool:'fill',layerId,color,width:1,points:[{x:r.minX,y:r.minY},{x:r.maxX+1,y:r.maxY+1}],image:output.toDataURL('image/png')}
 }finally{URL.revokeObjectURL(url)}
}
