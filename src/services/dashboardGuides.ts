/** Geometry in unscaled canvas pixels, including the cards' visible inset. */
export interface GuideRect { x:number; y:number; w:number; h:number }
export interface CanvasGuide { axis:'x'|'y'; at:number; from:number; to:number; kind:'align'|'gap'|'size'; label?:number }
type Candidate={delta:number;priority:number;guides:CanvasGuide[]}
export interface GuideOptions {
 rect:GuideRect; others:GuideRect[]; bounds:GuideRect; mode:'move'|'resize'; threshold:number;
 minimum?:{w:number;h:number};
}
const end=(r:GuideRect,a:'x'|'y')=>r[a]+r[a==='x'?'w':'h']
const valid=(r:GuideRect)=>[r.x,r.y,r.w,r.h].every(Number.isFinite)&&r.w>0&&r.h>0
const overlap=(a:GuideRect,b:GuideRect,axis:'x'|'y')=>Math.min(end(a,axis),end(b,axis))-Math.max(a[axis],b[axis])>0
const epsilon=.001

/** No mutation or cumulative deltas: each frame is derived from the drag origin.
 * Locked neighbours remain useful anchors; the caller omits hidden/group members.
 */
export function snapDashboardRect({rect,others,bounds,mode,threshold,minimum={w:1,h:1}}:GuideOptions){
 const result={...rect},guides:CanvasGuide[]=[],snapped={x:false,y:false}
 if(!valid(rect)||!valid(bounds)||!Number.isFinite(threshold)||threshold<0)return {rect:result,guides,snapped}
 const anchors=others.filter(valid)
 for(const axis of ['x','y'] as const){
  const size=axis==='x'?'w':'h',cross=axis==='x'?'y':'x',crossSize=axis==='x'?'h':'w',candidates:Candidate[]=[]
  const add=(delta:number,priority:number,lines:CanvasGuide[])=>{
   const start=mode==='move'?rect[axis]+delta:rect[axis],length=rect[size]+(mode==='resize'?delta:0)
   if(!Number.isFinite(delta)||Math.abs(delta)>threshold+epsilon||length<minimum[size]-epsilon||start<bounds[axis]-epsilon||start+length>end(bounds,axis)+epsilon)return
   candidates.push({delta,priority,guides:lines})
  }
  const movingPoints=mode==='move'?[rect[axis],rect[axis]+rect[size]/2,end(rect,axis)]:[end(rect,axis)]
  // Edges and centre of both the workspace and neighbouring rectangles.
  for(const anchor of [bounds,...anchors]){
   for(const [targetIndex,at] of [anchor[axis],anchor[axis]+anchor[size]/2,end(anchor,axis)].entries())for(const [pointIndex,point] of movingPoints.entries()){
    // At the workspace centre align centres, not an unrelated card edge.
    // Otherwise its inset competes with a nearby, exact neighbour alignment.
    if(anchor===bounds&&mode==='move'&&targetIndex!==pointIndex)continue
    if(mode==='move'&&(targetIndex===1)!==(pointIndex===1))continue
    add(at-point,0,[{axis,at,from:Math.min(rect[cross],anchor[cross]),to:Math.max(end(rect,cross),end(anchor,cross)),kind:'align'}])
   }
   if(mode==='resize'&&anchor!==bounds){
    const targetEnd=rect[axis]+anchor[size]
    add(anchor[size]-rect[size],1,[
     {axis:cross,at:rect[cross]+rect[crossSize]/2,from:rect[axis],to:targetEnd,kind:'size',label:anchor[size]},
     {axis:cross,at:anchor[cross]+anchor[crossSize]/2,from:anchor[axis],to:end(anchor,axis),kind:'size',label:anchor[size]},
    ])
   }
  }
  if(mode==='move'){
   const peers=anchors.filter(a=>overlap(a,rect,cross)).sort((a,b)=>a[axis]-b[axis])
   const gapLine=(from:number,to:number,at:number):CanvasGuide=>({axis:cross,at,from,to,kind:'gap',label:to-from})
   for(let i=0;i<peers.length;i++)for(let j=i+1;j<peers.length;j++){
    const a=peers[i],b=peers[j],space=b[axis]-end(a,axis)
    if(space<0||!overlap(a,b,cross)||peers.some(p=>p!==a&&p!==b&&p[axis]>=end(a,axis)&&end(p,axis)<=b[axis]))continue
    const lineAt=rect[cross]+rect[crossSize]/2
    // Put the moving block between neighbours, with equal free space either side.
    if(space>=rect[size]){
     const gap=(space-rect[size])/2,target=end(a,axis)+gap
     add(target-rect[axis],2,[gapLine(end(a,axis),target,lineAt),gapLine(target+rect[size],b[axis],lineAt)])
    }
    // Continue an existing rhythm before/after a pair of adjacent neighbours.
    const before=a[axis]-space-rect[size],after=end(b,axis)+space
    add(before-rect[axis],2,[gapLine(before+rect[size],a[axis],lineAt),gapLine(end(a,axis),b[axis],lineAt)])
    add(after-rect[axis],2,[gapLine(end(a,axis),b[axis],lineAt),gapLine(end(b,axis),after,lineAt)])
   }
  }
  candidates.sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta)||a.priority-b.priority)
  const best=candidates[0]
  if(!best)continue
  snapped[axis]=true
  if(mode==='move')result[axis]+=best.delta;else result[size]+=best.delta
  // Show equal-distance/size dimensions too when they describe the same snap.
  const coincident=candidates.filter(c=>Math.abs(c.delta-best.delta)<epsilon)
  const dimensions=coincident.filter(c=>c.guides.some(g=>g.kind!=='align')).slice(0,1)
  guides.push(...(dimensions.length?dimensions:[best]).flatMap(c=>c.guides))
 }
 // A second axis may change the extent of a dimension line. Measurements are
 // geometric guides, not an overlay that receives events or stores page data.
 return {rect:result,guides,snapped}
}
