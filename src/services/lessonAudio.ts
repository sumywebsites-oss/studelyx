import type {LessonSoundId,LessonSoundPreferences} from '../types'
import {normalizeLessonSounds} from './lessonSoundModel'
let context:AudioContext|undefined,version=0
const active=new Set<AudioScheduledSourceNode>()
let cached:{url:string;buffer:AudioBuffer}|undefined
export function stopLessonAudio(){version++;for(const node of active){try{node.stop()}catch{/* already ended */}}active.clear();cached=undefined}
export async function unlockLessonAudio(){
 context??=new AudioContext()
 if(context.state==='suspended')await context.resume()
 return context
}
export function watchLessonAudioUnlock(){
 const unlock=()=>{void unlockLessonAudio().catch(()=>undefined)}
 document.addEventListener('pointerdown',unlock);document.addEventListener('keydown',unlock)
 return()=>{document.removeEventListener('pointerdown',unlock);document.removeEventListener('keydown',unlock);stopLessonAudio();const old=context;context=undefined;void old?.close().catch(()=>undefined)}
}
export async function readLessonSound(file:File):Promise<NonNullable<LessonSoundPreferences['custom']>>{
 if(file.size>2_000_000)throw Error('Аудіо має бути до 2 МБ та 15 секунд.')
 if(!/^audio\/(mpeg|mp3|wav|x-wav|ogg|webm|mp4|x-m4a)$/.test(file.type))throw Error('Обери аудіофайл MP3, WAV, OGG, M4A або WebM.')
 const audioContext=new AudioContext()
 try{const decoded=await audioContext.decodeAudioData(await file.arrayBuffer());if(decoded.duration>15||decoded.duration<=0)throw Error('Звук має тривати від 0 до 15 секунд.')}finally{await audioContext.close()}
 const dataUrl=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(Error('Не вдалося прочитати файл.'));r.readAsDataURL(file)})
 return {name:file.name.slice(0,150),mime:file.type,dataUrl}
}
/** Preview is an explicit gesture. Automatic bells never bypass autoplay restrictions. */
export async function playLessonSound(id:LessonSoundId,prefs:LessonSoundPreferences,preview=false){
 const p=normalizeLessonSounds(prefs)
 if(id==='off'||p.volume===0)return false
 const ctx=preview?await unlockLessonAudio():context
 if(!ctx||ctx.state!=='running')return false
 const ticket=version
 const gain=ctx.createGain();gain.gain.value=p.volume/100*.22;gain.connect(ctx.destination)
 let sources=0
 const track=(node:AudioScheduledSourceNode)=>{sources++;active.add(node);node.onended=()=>{active.delete(node);node.disconnect();if(--sources===0)gain.disconnect()}}
 try{
  if(id==='custom'){
   if(!p.custom){gain.disconnect();return false}
   if(cached?.url!==p.custom.dataUrl){const raw=atob(p.custom.dataUrl.split(',')[1]),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));const buffer=await ctx.decodeAudioData(bytes.buffer);if(buffer.duration>15)throw Error('Звук має бути до 15 секунд.');if(ticket!==version){gain.disconnect();return false}cached={url:p.custom.dataUrl,buffer}}
   const node=ctx.createBufferSource();node.buffer=cached.buffer;node.connect(gain);track(node);node.start();return true
  }
  const notes=id==='bell'?[880,660,880]:id==='chime'?[659,880]:[523]
  notes.forEach((frequency,i)=>{const node=ctx.createOscillator(),envelope=ctx.createGain(),at=ctx.currentTime+i*.22;node.frequency.value=frequency;node.connect(envelope);envelope.connect(gain);envelope.gain.setValueAtTime(.001,at);envelope.gain.exponentialRampToValueAtTime(1,at+.02);envelope.gain.exponentialRampToValueAtTime(.001,at+.4);track(node);node.start(at);node.stop(at+.45)})
  return true
 }catch(error){gain.disconnect();if(preview)throw error;return false}
}
