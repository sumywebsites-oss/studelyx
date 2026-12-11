import {AMBIENT_TRACKS} from './gameAudio.ts';
import type {SoundClip} from './soundSets';
export type HomeAudioSettings = {enabled:boolean;volume:number;source:string;clip?:SoundClip};
export function normalizeHomeAudio(value?:Partial<HomeAudioSettings>):HomeAudioSettings {
 const clip=value?.clip;
 const valid=clip && typeof clip.fileId==='string' && clip.fileId.length<=120 && typeof clip.name==='string' && Number.isFinite(clip.duration) && clip.duration>0 && clip.duration<=1800;
 return {enabled:value?.enabled===true,volume:typeof value?.volume==='number' && Number.isFinite(value.volume)?Math.min(100,Math.max(0,value.volume)):15,
  source:value?.source==='custom'||AMBIENT_TRACKS.some(t=>t.id===value?.source)?value!.source!:'minecraft-rain',
  clip:valid?{fileId:clip.fileId,name:clip.name.slice(0,120),duration:clip.duration}:undefined};
}
