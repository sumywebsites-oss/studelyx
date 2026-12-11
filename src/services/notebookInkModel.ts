export type InkTool = 'pen' | 'marker' | 'line' | 'rectangle' | 'ellipse' | 'erase' | 'fill'
export interface NotebookStroke { id: string; tool: InkTool; color: string; width: number; points: { x: number; y: number }[]; layerId?:string; fill?:string; image?:string }
export interface NotebookLayer {id:string;name:string;hidden?:boolean;locked?:boolean}
export interface NotebookTextStyle { font: 'sans' | 'serif' | 'mono'; size: number; bold: boolean; italic: boolean; color: string }
export interface NotebookTextRun {text:string;style:NotebookTextStyle}
export interface NotebookContent { text: string; ink: NotebookStroke[]; textStyle: NotebookTextStyle; layers?:NotebookLayer[]; runs?:NotebookTextRun[] }
export function notebookLayers(layers?:NotebookLayer[]):NotebookLayer[]{return layers?.length?layers:[{id:'base',name:'1'}]}
export function textRuns(text:string,runs:NotebookTextRun[]|undefined,style:NotebookTextStyle):NotebookTextRun[]{
 if(!Array.isArray(runs)||runs.length>10000||runs.some(r=>!r||typeof r.text!=='string')||runs.map(r=>r.text).join('')!==text)return [{text,style:textStyle(style)}]
 return runs.map(r=>({text:r.text,style:textStyle(r.style)}))
}
export const DEFAULT_TEXT_STYLE: NotebookTextStyle = { font: 'sans', size: 16, bold: false, italic: false, color: '' }
export function textStyle(value?: Partial<NotebookTextStyle>): NotebookTextStyle {
  return { font: ['sans','serif','mono'].includes(value?.font ?? '') ? value!.font! : 'sans', size: [14,16,20,24,32].includes(value?.size ?? 0) ? value!.size! : 16, bold: value?.bold === true, italic: value?.italic === true, color: /^#[a-f0-9]{6}$/i.test(value?.color ?? '') ? value!.color! : '' }
}
export function validStroke(s: NotebookStroke) {
  return !!s && typeof s.id === 'string' && s.id.length > 0 && s.id.length < 100 && ['pen','marker','line','rectangle','ellipse','erase','fill'].includes(s.tool) && /^#[a-f0-9]{6}$/i.test(s.color) && (!s.fill||/^#[a-f0-9]{6}$/i.test(s.fill)) && (!s.layerId||typeof s.layerId==='string'&&s.layerId.length<100) && (s.tool!=='fill'||typeof s.image==='string'&&s.image.length<4000000&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(s.image)) && Number.isFinite(s.width) && s.width >= 1 && s.width <= 100 && Array.isArray(s.points) && s.points.length > 0 && s.points.length <= 4000 && s.points.every(p => !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.x <= 1000 && p.y >= 0 && p.y <= 1300)
}
export function validateContent(c: NotebookContent) {
  if (typeof c.text !== 'string' || c.text.length > 100000 || !Array.isArray(c.ink) || c.ink.length > 1000 || c.ink.some(s => !validStroke(s))) throw new Error('Слишком большая или повреждённая страница / Завелика або пошкоджена сторінка')
  const layers=notebookLayers(c.layers)
  if(layers.length>20||layers.some(l=>!l||typeof l.id!=='string'||!l.id||l.id.length>99||typeof l.name!=='string'||l.name.length>80)||new Set(layers.map(l=>l.id)).size!==layers.length||c.ink.some(s=>!layers.some(l=>l.id===(s.layerId??'base'))))throw new Error('Некорректные слои / Некоректні шари')
  return { text: c.text, ink: c.ink, textStyle: textStyle(c.textStyle), layers, runs:textRuns(c.text,c.runs,textStyle(c.textStyle)) }
}
export function strokeHit(s: NotebookStroke, p: {x:number;y:number}) {
  const first=s.points[0],last=s.points.at(-1)!,pad=12+s.width/2
  if(s.tool==='erase')return false
  if(s.tool==='fill')return p.x>=first.x&&p.y>=first.y&&p.x<=last.x&&p.y<=last.y
  const segment=(a:typeof p,b:typeof p)=>{const dx=b.x-a.x,dy=b.y-a.y,d=dx*dx+dy*dy,t=d?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/d)):0;return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)<=pad}
  if(s.tool==='rectangle') {
    if(s.fill&&p.x>=Math.min(first.x,last.x)&&p.x<=Math.max(first.x,last.x)&&p.y>=Math.min(first.y,last.y)&&p.y<=Math.max(first.y,last.y))return true
    const a={x:last.x,y:first.y},b={x:first.x,y:last.y}
    return segment(first,a)||segment(a,last)||segment(last,b)||segment(b,first)
  }
  if(s.tool==='ellipse') {
    const rx=Math.abs(last.x-first.x)/2,ry=Math.abs(last.y-first.y)/2,cx=(first.x+last.x)/2,cy=(first.y+last.y)/2
    if(rx<1||ry<1)return segment(first,last)
    if(s.fill&&((p.x-cx)/rx)**2+((p.y-cy)/ry)**2<=1)return true
    // Approximate the outline, not its bounding box or filled interior.
    let a={x:cx+rx,y:cy}
    for(let i=1;i<=96;i++){const angle=i*Math.PI/48,b={x:cx+rx*Math.cos(angle),y:cy+ry*Math.sin(angle)};if(segment(a,b))return true;a=b}
    return false
  }
  return s.points.length===1?segment(first,first):s.points.slice(1).some((b,i)=>segment(s.points[i],b))
}
