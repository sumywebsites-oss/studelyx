import {useLiveQuery} from 'dexie-react-hooks'
import {db} from '../database/db'
import {useAppStore} from '../store/useAppStore'
import type {Language} from '../types'
import {useState} from 'react'

export function WallpaperFiles({userId,language,disabled,onChoose}:{userId?:string;language:Language;disabled:boolean;onChoose:(file:File)=>void}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false)
 const files=useLiveQuery(async()=>userId?(await db.files.where('userId').equals(userId).filter(f=>f.id.startsWith('wallpaper-')).toArray()).map(({data:_data,...metadata})=>metadata):[],[userId])??[]
 const text=(r:string,u:string,e:string)=>language==='ru'?r:language==='uk'?u:e
 if(!files.length)return null
 return <details className="wallpaper-files"><summary>{text('Файлы обоев','Файли шпалер','Wallpaper files')} · {files.length}</summary>
 <p>{text('Файлы остаются доступны после смены фона, для истории и шаблонов. Удаление файла заменит анимацию статичным кадром во всех использующих его холстах.','Файли залишаються після зміни фону, для історії та шаблонів. Видалення файла замінить анімацію статичним кадром у всіх полотнах, які його використовують.','Files remain for history and templates after changing backgrounds. Deleting one leaves a still frame in any canvas that uses it.')}</p>
 {files.map(file=><div key={file.id}><span>{file.type==='image/gif'?'GIF':file.type==='video/mp4'?'MP4':'WebM'} · {(file.size/1024/1024).toFixed(1)} MB<br/><small>{file.id.slice(-8)}</small></span><button type="button" className="secondary-button" disabled={disabled||busy} onClick={()=>void (async()=>{setError('');const current=await db.files.get(file.id);if(current&&current.userId===userId&&useAppStore.getState().userId===userId)onChoose(new File([current.data],current.name,{type:current.type}))})().catch(e=>setError(String(e)))}>{text('Выбрать','Обрати','Use')}</button><button type="button" className="secondary-button danger-soft" disabled={disabled||busy} onClick={()=>{
  if(!window.confirm(text('Удалить этот файл обоев? Во всех холстах останется статичный кадр. Для возврата анимации понадобится исходный файл или резервная копия.','Видалити цей файл шпалер? У всіх полотнах залишиться статичний кадр. Для повернення анімації знадобиться оригінал або резервна копія.','Delete this wallpaper file? Canvases will keep a still frame. You will need the original file or a backup to restore animation.')))return
  setBusy(true);void db.transaction('rw',db.files,async()=>{const current=await db.files.get(file.id);if(current?.userId!==userId||useAppStore.getState().userId!==userId)throw Error('Profile changed');await db.files.delete(file.id)}).catch(e=>setError(String(e))).finally(()=>setBusy(false))
 }}>{text('Удалить','Видалити','Delete')}</button></div>)}{error&&<p role="alert">{error}</p>}
 </details>
}
