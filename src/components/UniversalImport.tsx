import {useRef,useState} from 'react'
import {Download,Upload} from 'lucide-react'
import type {Language,UserSettings} from '../types'
import {SETTINGS_GROUPS,settingsFile,settingsSources,transferableSettings,type SettingsGroup} from '../services/settingsTransferModel'
import {importSelectedSettings} from '../services/settingsTransfer'
import {ScheduleShareDialog} from './ScheduleShareDialog'
import {validateSchedulePackage,MAX_PACKAGE_BYTES,type TimetablePackage} from '../../shared/schedulePackage'
import './UniversalImport.css'
const labels:Record<SettingsGroup,[string,string]>={general:['Общие','Загальні'],appearance:['Внешний вид','Вигляд'],schedule:['Параметры расписания','Параметри розкладу'],notifications:['Уведомления и звуки','Сповіщення й звуки'],layout:['Навигация и режим отображения','Навігація й режим відображення']}
export function UniversalImport({userId,settings,language,onRestore,onBackup}:{userId:string;settings:UserSettings;language:Language;onRestore:(file:File)=>Promise<void>;onBackup?:()=>Promise<unknown>}) {
 const ru=language==='ru',input=useRef<HTMLInputElement>(null),pending=useRef(false)
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[confirmed,setConfirmed]=useState(false)
 const [sources,setSources]=useState<ReturnType<typeof settingsSources>>([]),[sourceId,setSourceId]=useState(''),[file,setFile]=useState<File>(),[schedule,setSchedule]=useState<TimetablePackage>()
 const [selected,setSelected]=useState<SettingsGroup[]>([...SETTINGS_GROUPS]),[full,setFull]=useState(false),[isBackup,setIsBackup]=useState(false)
 const [exportScope,setExportScope]=useState('settings')
 const source=sources.find(s=>s.id===sourceId),preview=transferableSettings(source?.settings??settings)
 const available=SETTINGS_GROUPS.filter(g=>Object.keys(preview.groups[g]).length>0)
 const run=async(action:()=>Promise<void>)=>{if(pending.current)return;pending.current=true;setBusy(true);setError('');setMessage('');try{await action()}catch(e){setError(e instanceof Error?e.message:String(e))}finally{pending.current=false;setBusy(false)}}
 const choose=(picked:File)=>void run(async()=>{
  setFile(undefined);setSources([]);setSchedule(undefined);setConfirmed(false);setFull(false);setIsBackup(false)
  if(picked.size>256*1024*1024)throw new Error(ru?'Файл больше 256 МБ. Для переноса настроек экспортируйте отдельный файл настроек.':'Файл більший за 256 МБ. Для перенесення налаштувань експортуйте окремий файл налаштувань.')
  const value=JSON.parse(await picked.text())
  if(value?.format==='studelyx-schedule'){
   if(picked.size>MAX_PACKAGE_BYTES)throw new Error(ru?'Расписание больше 256 КБ':'Розклад більший за 256 КБ')
   setSchedule(validateSchedulePackage(value));setFile(picked);return
  }
  const profiles=settingsSources(value)
  if(!profiles.length)throw new Error(ru?'В файле нет настроек профилей':'У файлі немає налаштувань профілів')
  setSources(profiles);setSourceId(profiles[0].id);setSelected(SETTINGS_GROUPS.filter(g=>Object.keys(transferableSettings(profiles[0].settings).groups[g]).length));setFile(picked);setIsBackup(value.format!=='studelyx-settings')
 })
 const exportSettings=()=>void run(async()=>{
  const value=settingsFile(settings,selected),url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='Studelyx-settings.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 })
 return <section className="universal-import" aria-label={ru?'Единый импорт':'Єдиний імпорт'}><header><Upload size={21}/><div><h3>{ru?'Импорт и экспорт данных':'Імпорт та експорт даних'}</h3><p>{ru?'Настройки, расписание или полная копия — выбери нужный состав. Импорт сначала показывает, что будет изменено.':'Налаштування, розклад або повна копія — обери потрібний склад. Імпорт спочатку показує, що буде змінено.'}</p></div></header>
  <fieldset disabled={busy}><button className="primary-button" type="button" onClick={()=>input.current?.click()}><Upload size={16}/>{ru?'Выбрать файл для импорта':'Обрати файл для імпорту'}</button><input ref={input} hidden type="file" accept=".json,.studelyx-settings,.studelyx-schedule,.studelyx-bells,.studelyx-class" onChange={e=>{const picked=e.currentTarget.files?.[0];e.currentTarget.value='';if(picked)choose(picked)}}/>
  <small>{ru?'Настройки Studelyx, резервная копия или файл расписания и звонков.':'Налаштування Studelyx, резервна копія або файл розкладу й дзвінків.'}</small>
  {file&&<strong className="import-filename">{file.name}</strong>}
  {sources.length>1&&<label>{ru?'Профиль в файле':'Профіль у файлі'}<select value={sourceId} onChange={e=>{const id=e.currentTarget.value;setSourceId(id);setSelected(SETTINGS_GROUPS.filter(g=>Object.keys(transferableSettings(sources.find(s=>s.id===id)?.settings??{}).groups[g]).length));setConfirmed(false)}}>{sources.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
  {!file&&<label className="transfer-scope"><span>{ru?'Что экспортировать':'Що експортувати'}</span><select aria-label={ru?'Состав экспорта':'Склад експорту'} value={exportScope} onChange={e=>setExportScope(e.target.value)}><option value="settings">{ru?'Выбранные настройки':'Обрані налаштування'}</option><option value="schedule">{ru?'Расписание и звонки':'Розклад і дзвінки'}</option><option value="full">{ru?'Все данные и файлы':'Усі дані та файли'}</option></select></label>}
  {!file&&exportScope==='full'&&<><p>{ru?'Полная копия всех локальных профилей, заданий, книг, тетрадей и файлов. Храни её в безопасном месте.':'Повна копія всіх локальних профілів, завдань, книжок, зошитів і файлів. Зберігай її у безпечному місці.'}</p><button type="button" className="secondary-button" disabled={!onBackup} onClick={()=>void run(async()=>{await onBackup?.()})}><Download size={16}/>{ru?'Скачать полную копию':'Завантажити повну копію'}</button></>}
  {!schedule&&(!!file||exportScope==='settings')&&<><div className="import-sections">{SETTINGS_GROUPS.map(group=><label key={group}><input type="checkbox" disabled={!available.includes(group)||full} checked={selected.includes(group)&&available.includes(group)} onChange={e=>{setSelected(e.currentTarget.checked?[...selected,group]:selected.filter(g=>g!==group));setConfirmed(false)}}/><span>{labels[group][ru?0:1]}<small>{Object.keys(preview.groups[group]).length} {ru?'параметров':'параметрів'}</small></span></label>)}</div>
  <p>{ru?'Переносятся выбранные параметры. Сами уроки, ДЗ, книги, файлы шрифтов и свободный макет главной не входят в этот перенос настроек. Для уроков выберите файл расписания; для всех данных — полную копию.':'Переносяться обрані параметри. Самі уроки, ДЗ, книжки, файли шрифтів та вільний макет головної не входять у це перенесення налаштувань. Для уроків оберіть файл розкладу; для всіх даних — повну копію.'}</p>
  {preview.skipped.length>0&&<p role="status">{ru?'Пропущены несовместимые параметры: ':'Пропущено несумісні параметри: '}{preview.skipped.join(', ')}</p>}
  {!source&&<button type="button" className="secondary-button" disabled={!selected.some(g=>available.includes(g))} onClick={exportSettings}><Download size={16}/>{ru?'Экспорт выбранных настроек':'Експорт обраних налаштувань'}</button>}
  {source&&<>{isBackup&&<label className="import-full-choice"><input type="checkbox" checked={full} onChange={e=>{setFull(e.currentTarget.checked);setConfirmed(false)}}/>{ru?'Вместо настроек восстановить ВСЕ данные из копии':'Замість налаштувань відновити ВСІ дані з копії'}</label>}
  <p className={full?'schedule-error':''}>{full?(ru?'Будут заменены ВСЕ локальные профили, задания, файлы и настройки.':'Буде замінено ВСІ локальні профілі, завдання, файли й налаштування.'):(ru?'Изменятся только выбранные параметры текущего профиля. Остальные разделы останутся как есть.':'Зміняться лише обрані параметри поточного профілю. Решта розділів залишиться як є.')}</p>
  <label className="import-confirm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.currentTarget.checked)}/>{ru?'Я проверил выбор и подтверждаю изменения':'Я перевірив вибір і підтверджую зміни'}</label><button className="primary-button" type="button" disabled={!confirmed||(!full&&!selected.some(g=>available.includes(g)))} onClick={()=>void run(async()=>{if(full&&file){await onRestore(file)}else{await importSelectedSettings(userId,source.settings,selected.filter(g=>available.includes(g)));setMessage(ru?'Выбранные настройки применены':'Обрані налаштування застосовано')}setConfirmed(false)})}>{full?(ru?'Восстановить все данные':'Відновити всі дані'):(ru?'Применить выбранные настройки':'Застосувати обрані налаштування')}</button></>}
  </>}
  </fieldset>{(schedule||(!file&&exportScope==='schedule'))&&<ScheduleShareDialog key={file?.name??'export'} embedded open unifiedImport userId={userId} onClose={()=>{}} initialPackage={schedule}/>}
  {file&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>{setFile(undefined);setSources([]);setSchedule(undefined);setConfirmed(false);setFull(false);setMessage('');setError('')}}>{ru?'Выбрать другой файл или экспорт':'Обрати інший файл або експорт'}</button>}
  {busy&&<p role="status">{ru?'Обработка…':'Обробка…'}</p>}{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
 </section>
}
