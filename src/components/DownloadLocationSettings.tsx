import {useEffect,useState} from 'react'
import {FolderOpen,RotateCcw} from 'lucide-react'
import type {Language} from '../types'
import './DownloadLocationSettings.css'
import {HostedWebFeature} from './HostedWebFeature'

export function DownloadLocationSettings({language}:{language:Language}){
 const ru=language==='ru',bridge=window.studyFlowDesktop?.downloads
 const [state,setState]=useState<{directory:string;custom:boolean;available:boolean}>(),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 useEffect(()=>{let active=true;void bridge?.getLocation?.().then(value=>{if(active)setState(value)}).catch(reason=>{if(active)setError(String(reason))});return()=>{active=false}},[bridge])
 const change=async(reset=false)=>{setBusy(true);setError('');try{const next=await(reset?bridge?.resetLocation?.():bridge?.chooseLocation?.());if(next)setState(next)}catch(reason){setError(String(reason))}finally{setBusy(false)}}
 return <section className="data-action-group download-location-settings" data-testid="download-location-settings">
  <h3><FolderOpen size={18}/> {ru?'Папка сохранения':'Папка збереження'}</h3>
  {!bridge&&<HostedWebFeature feature="files"/>}
  <p>{ru?'PDF, резервные копии, экспорт и новые загрузки сохраняются в выбранную папку. Уже сохранённые файлы не перемещаются. Это настройка данного компьютера, а не перенос базы профилей.':'PDF, резервні копії, експорт і нові завантаження зберігаються в обрану папку. Наявні файли не переміщуються. Це налаштування цього комп’ютера, а не перенесення бази профілів.'}</p>
  {state?<><p className="download-location-path">{state.directory}</p>{!state.available&&<p role="alert">{ru?'Папка недоступна. Выбери другую перед сохранением.':'Папка недоступна. Обери іншу перед збереженням.'}</p>}<div className="settings-actions"><button type="button" className="secondary-button" disabled={busy} onClick={()=>void change()}><FolderOpen size={16}/>{ru?'Выбрать папку':'Обрати папку'}</button><button type="button" className="secondary-button" disabled={busy||!state.custom} onClick={()=>void change(true)}><RotateCcw size={16}/>{ru?'Вернуть «Загрузки»':'Повернути «Завантаження»'}</button></div></>:<p>{bridge?.getLocation?(ru?'Загрузка…':'Завантаження…'):ru?'Доступно в обновлённом Windows-приложении. В браузере папку выбирают в настройках самого браузера.':'Доступно в оновленому Windows-застосунку. У браузері папку обирають у налаштуваннях самого браузера.'}</p>}
  {error&&<p role="alert">{error}</p>}
 </section>
}
