import type {NotebookStroke,NotebookTextRun,NotebookTextStyle} from './notebookInkModel'
export function inkBounds(s:NotebookStroke){const xs=s.points.map(p=>p.x),ys=s.points.map(p=>p.y);return {x:Math.min(...xs),y:Math.min(...ys),width:Math.max(1,Math.max(...xs)-Math.min(...xs)),height:Math.max(1,Math.max(...ys)-Math.min(...ys))}}
export function translateInk(strokes:NotebookStroke[],ids:string[],dx:number,dy:number){
 const selected=strokes.filter(s=>ids.includes(s.id));if(!selected.length)return strokes
 const bounds=selected.reduce((b,s)=>s.points.reduce((b,p)=>({minX:Math.min(b.minX,p.x),minY:Math.min(b.minY,p.y),maxX:Math.max(b.maxX,p.x),maxY:Math.max(b.maxY,p.y)}),b),{minX:1000,minY:1300,maxX:0,maxY:0})
 dx=Math.max(-bounds.minX,Math.min(dx,1000-bounds.maxX));dy=Math.max(-bounds.minY,Math.min(dy,1300-bounds.maxY))
 return strokes.map(s=>ids.includes(s.id)?{...s,points:s.points.map(p=>({x:p.x+dx,y:p.y+dy}))}:s)
}
export function formatTextRuns(runs:NotebookTextRun[],start:number,end:number,patch:Partial<NotebookTextStyle>){
 let offset=0;const result:NotebookTextRun[]=[]
 for(const r of runs){const from=Math.max(0,start-offset),to=Math.min(r.text.length,end-offset);if(to>from){if(from>0)result.push({...r,text:r.text.slice(0,from)});result.push({text:r.text.slice(from,to),style:{...r.style,...patch}});if(to<r.text.length)result.push({...r,text:r.text.slice(to)})}else result.push(r);offset+=r.text.length}
 return mergeTextRuns(result)
}
export function mergeTextRuns(runs:NotebookTextRun[]){const result:NotebookTextRun[]=[];for(const run of runs){const last=result.at(-1);if(!run.text)continue;if(last&&JSON.stringify(last.style)===JSON.stringify(run.style))last.text+=run.text;else result.push({...run})}return result}
/** Four-connected flood fill. The visited bitmap bounds both time and queue size. */
export function floodRegion(data:Uint8ClampedArray,width:number,height:number,x:number,y:number,tolerance=24){
 const mask=new Uint8Array(width*height),queue=new Int32Array(width*height),target=(y*width+x)*4,rgba=data.slice(target,target+4);let head=0,tail=0,minX=width,minY=height,maxX=0,maxY=0
 const visit=(i:number)=>{if(mask[i])return;mask[i]=1;const p=i*4;if(Math.abs(data[p+3]-rgba[3])>tolerance)return;if(rgba[3]>0&&[0,1,2].some(c=>Math.abs(data[p+c]-rgba[c])>tolerance))return;mask[i]=2;queue[tail++]=i}
 visit(y*width+x)
 while(head<tail){const i=queue[head++],px=i%width,py=Math.floor(i/width);minX=Math.min(minX,px);maxX=Math.max(maxX,px);minY=Math.min(minY,py);maxY=Math.max(maxY,py);if(px>0)visit(i-1);if(px+1<width)visit(i+1);if(py>0)visit(i-width);if(py+1<height)visit(i+width)}
 return {mask,minX,minY,maxX,maxY,count:tail}
}
