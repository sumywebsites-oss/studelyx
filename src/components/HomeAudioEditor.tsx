import {useEffect,useRef,useState} from 'react';
import {ChevronDown,Music2,Upload} from 'lucide-react';
import {Switch} from './Switch';
import type {Language} from '../types';
import {normalizeHomeAudio,type HomeAudioSettings} from '../services/homeAudio';
import {AMBIENT_TRACKS} from '../services/gameAudio';
import {importHomeMusic,discardSoundUploads} from '../services/appearanceAssets';
import {useAppStore} from '../store/useAppStore';
export function HomeAudioEditor({userId,value,language,onChange,onUpload}:{userId:string;value:HomeAudioSettings;language:Language;onChange:(v:HomeAudioSettings)=>void;onUpload:(id:string)=>void}) {
 const v=normalizeHomeAudio(value),ru=language==='ru',text=(r:string,u:string)=>ru?r:u;
 const input=useRef<HTMLInputElement>(null),alive=useRef(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 const update=(patch:Partial<HomeAudioSettings>)=>onChange({...v,...patch});
 return <details className="appearance-studio-section appearance-music-editor appearance-fold" data-sound-hover="off">
  <summary><Music2 size={17}/>{text('Музыка главной','Музика головної')}<ChevronDown size={15}/></summary>
  <div className="appearance-fold-content">
   <label className="setting-row"><span>{text('Фоновое аудио','Фонове аудіо')}</span><Switch disabled={busy} checked={v.enabled} onChange={e=>update({enabled:e.target.checked})}/></label>
   <p>{text('Только на главной. Останавливается при уходе со страницы и сворачивании. В браузере для запуска может понадобиться нажатие ▶.','Лише на головній. Зупиняється при виході зі сторінки й згортанні. У браузері для запуску може знадобитися натискання ▶.')}</p>
   <label>{text('Музыка или эмбиент','Музика або ембієнт')}<select aria-label={text('Музыка или эмбиент','Музика або ембієнт')} disabled={busy} value={v.source} onChange={e=>update({source:e.target.value})}>{AMBIENT_TRACKS.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}<option value="custom">{text('Мой файл','Мій файл')}</option></select></label>
   <label>{text('Громкость музыки','Гучність музики')} · {v.volume}%<input type="range" min={0} max={100} disabled={busy} value={v.volume} onChange={e=>update({volume:Number(e.target.value)})}/></label>
   <input ref={input} type="file" hidden accept=".mp3,.wav,.ogg,.m4a,.webm" aria-label={text('Файл музыки','Файл музики')} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;setBusy(true);setError('');void importHomeMusic(userId,file).then(async clip=>{if(alive.current&&useAppStore.getState().userId===userId){onUpload(clip.fileId);update({source:'custom',clip})}else await discardSoundUploads(userId,[clip.fileId])}).catch(e=>{if(alive.current)setError(e instanceof Error?e.message:String(e))}).finally(()=>{if(alive.current)setBusy(false)})}}/>
   <div className="appearance-inline-actions"><button type="button" className="secondary-button" disabled={busy} onClick={()=>input.current?.click()}><Upload size={16}/>{text('Своя музыка','Своя музика')}</button>{v.clip&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>update({clip:undefined,source:'minecraft-rain'})}>{text('Убрать файл','Прибрати файл')}</button>}</div>
   <p>{v.clip?.name}</p><small>MP3, WAV, OGG, M4A, WebM · ≤ 25 MB · ≤ 30 min</small>
   <p>{text('Зациклено. Применится после сохранения оформления.','Зациклено. Застосується після збереження оформлення.')}</p>
   {error&&<p role="alert">{error}</p>}
  </div>
 </details>;
}
