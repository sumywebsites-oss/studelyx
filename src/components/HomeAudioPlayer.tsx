import {useEffect,useRef,useState} from 'react';
import {Music2,Pause,Play} from 'lucide-react';
import type {Language} from '../types';
import {db} from '../database/db';
import {useAppStore} from '../store/useAppStore';
import {normalizeHomeAudio,type HomeAudioSettings} from '../services/homeAudio';
import {AMBIENT_TRACKS} from '../services/gameAudio';
import './HomeAudioPlayer.css';

/** One route/profile owns playback and object URLs. No background playback after unmount. */
export function HomeAudioPlayer({userId,value,language,paused=false}:{userId:string;value?:HomeAudioSettings;language:Language;paused?:boolean}) {
 const config=normalizeHomeAudio(value),ru=language==='ru';
 const audio=useRef<HTMLAudioElement>(null),[url,setUrl]=useState(''),[wanted,setWanted]=useState(true),[playing,setPlaying]=useState(false),[error,setError]=useState('');
 const [visible,setVisible]=useState(()=>!document.hidden&&document.hasFocus());
 const track=AMBIENT_TRACKS.find(t=>t.id===config.source);
 const clipId=config.clip?.fileId;
 useEffect(()=>{
  const update=()=>setVisible(!document.hidden&&document.hasFocus());
  document.addEventListener('visibilitychange',update);window.addEventListener('blur',update);window.addEventListener('focus',update);
  return()=>{document.removeEventListener('visibilitychange',update);window.removeEventListener('blur',update);window.removeEventListener('focus',update)};
 },[]);
 useEffect(()=>{
  let alive=true,objectUrl='';setUrl('');setError('');
  if(!config.enabled)return;
  if(track){setUrl(`${import.meta.env.BASE_URL}${track.path}`);return}
  void (async()=>{try{
    const file=clipId?await db.files.get(clipId):undefined;
    if(!alive||useAppStore.getState().userId!==userId)return;
    if(!file||file.userId!==userId||file.size>25*1024*1024)throw Error('missing');
    objectUrl=URL.createObjectURL(file.data);setUrl(objectUrl);
   }catch{if(alive)setError(ru?'Файл недоступен — выбери музыку заново':'Файл недоступний — обери музику знову')}})();
  return()=>{alive=false;if(objectUrl)URL.revokeObjectURL(objectUrl)};
 },[userId,config.enabled,clipId,track,ru]);
 useEffect(()=>{
  const el=audio.current;if(!el)return;let active=true;el.volume=config.volume/100;
  if(!url||!wanted||!visible||paused||!config.enabled||config.volume===0)el.pause();
  else void el.play().catch(()=>{if(active){setWanted(false);setPlaying(false)}});
  return()=>{active=false;el.pause()};
 },[url,wanted,visible,paused,config.enabled,config.volume]);
 if(!config.enabled)return null;
 return <section className="home-audio-bar" aria-label={ru?'Музыка главной':'Музика головної'} data-sound-click="off" data-sound-hover="off">
  <audio ref={audio} src={url||undefined} loop preload="metadata" onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onError={()=>setError(ru?'Не удалось воспроизвести аудио':'Не вдалося відтворити аудіо')}/>
  <Music2 size={17}/><span><strong>{track?.name||config.clip?.name||(ru?'Своя музыка':'Своя музика')}</strong><small>{error||`${ru?'Только на главной · пауза при сворачивании':'Лише на головній · пауза при згортанні'} · ${config.volume}%`}</small></span>
  <button className="secondary-button" disabled={!url||!!error||config.volume===0||paused} aria-label={wanted&&playing?(ru?'Приостановить музыку':'Призупинити музику'):(ru?'Включить музыку':'Увімкнути музику')} onClick={()=>setWanted(v=>!v)}>{wanted&&playing?<Pause size={17}/>:<Play size={17}/>}</button>
 </section>;
}
