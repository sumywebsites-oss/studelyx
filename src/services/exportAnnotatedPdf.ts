import type {PDFDocumentProxy} from 'pdfjs-dist'
import type {PdfMark} from './pdfAnnotationsModel'

/** Preserve original pages/text; flatten only our transparent annotation overlay. */
export async function exportAnnotatedPdf(pdf:PDFDocumentProxy,marks:PdfMark[],signal:AbortSignal,onProgress:(done:number,total:number)=>void){
 const {PDFDocument,PDFSignature,pushGraphicsState,popGraphicsState,concatTransformationMatrix,drawObject}=await import('pdf-lib')
 signal.throwIfAborted()
 const doc=await PDFDocument.load(await pdf.getData()),pages=[...new Set(marks.map(m=>m.page))].filter(n=>n>=1&&n<=pdf.numPages).sort((a,b)=>a-b)
 if(doc.getForm().getFields().some(field=>field instanceof PDFSignature))throw new Error('PDF с цифровой подписью не изменяется. Используй неподписанную копию. / PDF із цифровим підписом не змінюється. Використай непідписану копію.')
 await document.fonts.ready
 for(let index=0;index<pages.length;index++){
  signal.throwIfAborted();const number=pages[index],source=await pdf.getPage(number),viewport=source.getViewport({scale:1}),page=doc.getPage(number-1)
  const scale=Math.min(2.5,4096/Math.max(viewport.width,viewport.height)),canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width*scale);canvas.height=Math.ceil(viewport.height*scale)
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas unavailable')
  // Same 1000-unit coordinate system and typography as the reader's SVG layer.
  const h=1000*viewport.height/viewport.width;ctx.scale(canvas.width/1000,canvas.height/h)
  for(const m of marks.filter(m=>m.page===number)){
   ctx.save();ctx.fillStyle=m.color;ctx.strokeStyle=m.color;ctx.lineWidth=m.width;ctx.lineCap='round';ctx.lineJoin='round'
   if(m.kind==='highlight'){ctx.globalAlpha=.32;for(const r of m.rects??[])ctx.fillRect(r.x*1000,r.y*h,r.width*1000,r.height*h)}
   else if(m.kind==='text'){const size=Math.max(18,m.width*8);ctx.font=`${size}px Inter, system-ui, sans-serif`;ctx.textBaseline='top';for(const [i,line] of (m.text??'').split('\n').entries())ctx.fillText(line,m.points[0].x*1000,m.points[0].y*h+i*size*1.2)}
   else {ctx.globalAlpha=m.kind==='marker'?.3:1;const first=m.points[0];ctx.beginPath();if(m.points.length===1){ctx.arc(first.x*1000,first.y*h,m.width/2,0,Math.PI*2);ctx.fill()}else{ctx.moveTo(first.x*1000,first.y*h);for(const p of m.points.slice(1))ctx.lineTo(p.x*1000,p.y*h);ctx.stroke()}}
   ctx.restore()
  }
  const png=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('PNG export failed')),'image/png'));signal.throwIfAborted()
  const embedded=await doc.embedPng(await png.arrayBuffer()),name=page.node.newXObject('StudelyxMarks',embedded.ref)
  // PDF.js inverse viewport handles rotated pages and nonzero CropBox offsets.
  const bl=viewport.convertToPdfPoint(0,viewport.height),br=viewport.convertToPdfPoint(viewport.width,viewport.height),tl=viewport.convertToPdfPoint(0,0)
  page.pushOperators(pushGraphicsState(),concatTransformationMatrix(br[0]-bl[0],br[1]-bl[1],tl[0]-bl[0],tl[1]-bl[1],bl[0],bl[1]),drawObject(name),popGraphicsState())
  canvas.width=0;canvas.height=0;onProgress(index+1,pages.length)
  await new Promise<void>(resolve=>setTimeout(resolve,0))
 }
 signal.throwIfAborted();const bytes=await doc.save();signal.throwIfAborted();return new Blob([new Uint8Array(bytes)],{type:'application/pdf'})
}
