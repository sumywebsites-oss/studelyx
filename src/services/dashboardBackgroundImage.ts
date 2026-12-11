import {MAX_BACKGROUND_DATA_LENGTH,validBackgroundImage} from './dashboardBackground'

/** Decode locally, resize and re-encode: metadata and original paths never enter settings. */
export async function prepareDashboardBackground(file:File):Promise<string> {
 if(file.size>15*1024*1024)throw Error('size')
 const header=new Uint8Array(await file.slice(0,16).arrayBuffer())
 const ascii=(start:number,end:number)=>String.fromCharCode(...header.slice(start,end))
 const valid=file.type==='image/jpeg'&&header[0]===255&&header[1]===216&&header[2]===255
  ||file.type==='image/png'&&ascii(0,8)==='\x89PNG\r\n\x1a\n'
  ||file.type==='image/webp'&&ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP'
 if(!valid)throw Error('format')
 const bitmap=await createImageBitmap(file)
 try {
  if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>60_000_000)throw Error('size')
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  if(!ctx)throw Error('decode')
  // Reduce dimensions as needed instead of storing a huge photograph in every revision.
  for(const max of [1920,1440,1080,800,640]){
   const ratio=Math.min(1,max/Math.max(bitmap.width,bitmap.height))
   canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio))
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
   for(const quality of [.85,.7,.55]){
    const result=canvas.toDataURL('image/webp',quality)
    if(result.length<=MAX_BACKGROUND_DATA_LENGTH&&validBackgroundImage(result))return result
   }
  }
  throw Error('size')
 }finally{bitmap.close()}
}
