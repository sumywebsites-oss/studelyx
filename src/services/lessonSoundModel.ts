import type {LessonSoundId,LessonSoundPreferences} from '../types/index.ts'
export const defaultLessonSounds:LessonSoundPreferences={start:'bell',end:'soft',break:'chime',volume:40,quiet:false,quietHours:false,quietStart:'22:00',quietEnd:'07:00'}
const ids:LessonSoundId[]=['bell','chime','soft','custom','off']
const time=(v:unknown)=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v)
export function normalizeLessonSounds(value?:Partial<LessonSoundPreferences>):LessonSoundPreferences{
 const p={...defaultLessonSounds,...value}
 for(const key of ['start','end','break'] as const)if(!ids.includes(p[key]))p[key]=defaultLessonSounds[key]
 p.volume=Number.isFinite(p.volume)?Math.min(100,Math.max(0,p.volume)):40
 p.quiet=p.quiet===true;p.quietHours=p.quietHours===true
 if(!time(p.quietStart))p.quietStart=defaultLessonSounds.quietStart
 if(!time(p.quietEnd))p.quietEnd=defaultLessonSounds.quietEnd
 if(p.custom&&(!/^data:audio\/(mpeg|mp3|wav|x-wav|ogg|webm|mp4|x-m4a);base64,[A-Za-z0-9+/=]+$/.test(p.custom.dataUrl)||p.custom.dataUrl.length>2_800_000))p.custom=undefined
 return p
}
/** Local wall time, including a quiet interval spanning midnight. Equal endpoints mean all day. */
export function lessonSignalsQuiet(value:Partial<LessonSoundPreferences>|undefined,at:Date){
 if(value?.quiet===true)return true
 if(value?.quietHours!==true)return false
 // This runs every second: never scan a multi-megabyte audio data URL here.
 const p={quietStart:time(value.quietStart)?value.quietStart!:defaultLessonSounds.quietStart,quietEnd:time(value.quietEnd)?value.quietEnd!:defaultLessonSounds.quietEnd}
 const current=String(at.getHours()).padStart(2,'0')+':'+String(at.getMinutes()).padStart(2,'0')
 return p.quietStart===p.quietEnd|| (p.quietStart<p.quietEnd?current>=p.quietStart&&current<p.quietEnd:current>=p.quietStart||current<p.quietEnd)
}
