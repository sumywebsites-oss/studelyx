export type PdfPoint = {x: number; y: number}
export type PdfMark = {
 id: string; page: number; kind: 'pen' | 'marker' | 'text' | 'highlight'; color: string; width: number;
 points: PdfPoint[]; text?: string; rects?: Array<{x:number;y:number;width:number;height:number}>;
}
export type PdfMarkChange = {add: PdfMark[]; remove: string[]}
export type PdfAnnotationTarget = {userId: string; kind: 'book' | 'notebook'; id: string; fileId?: string; sourceUrl?: string}
export const pdfUnit = (value: number) => Math.max(0, Math.min(1, value))
export function validPdfMark(mark: PdfMark) {
 const unit=(n:number)=>Number.isFinite(n)&&n>=0&&n<=1
 return !!mark && typeof mark.id==='string' && mark.id.length>0 && mark.id.length<100 && Number.isInteger(mark.page)&&mark.page>0&&mark.page<=100000
  && ['pen','marker','text','highlight'].includes(mark.kind) && /^#[\da-f]{6}$/i.test(mark.color)
  && Number.isFinite(mark.width)&&mark.width>=1&&mark.width<=40
  && Array.isArray(mark.points)&&mark.points.length>0&&mark.points.length<=10000&&mark.points.every(p=>unit(p.x)&&unit(p.y))
  && (mark.kind!=='text'||(typeof mark.text==='string'&&mark.text.trim().length>0&&mark.text.length<=2000))
  && (mark.kind!=='highlight'||(Array.isArray(mark.rects)&&mark.rects.length>0&&mark.rects.length<=1000&&mark.rects.every(r=>unit(r.x)&&unit(r.y)&&unit(r.width)&&unit(r.height))))
}
/** Apply only the affected IDs, preserving marks added by another open window. */
export function applyPdfMarkChange(current: PdfMark[], change: PdfMarkChange) {
 if(change.add.some(mark=>!validPdfMark(mark)))throw new Error('Некорректная пометка / Некоректна позначка')
 const removed=new Set(change.remove), added=new Set(change.add.map(mark=>mark.id))
 const next=[...current.filter(mark=>!removed.has(mark.id)&&!added.has(mark.id)),...change.add]
 if(next.length>10000)throw new Error('Слишком много пометок в документе / Забагато позначок у документі')
 return next
}
