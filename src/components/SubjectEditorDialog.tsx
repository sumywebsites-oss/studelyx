import {useRef, useState} from 'react'
import {Save, Check} from 'lucide-react'
import {Modal} from './Modal'
import {SubjectIcon, subjectIconNames} from './SubjectIcon'
import type {Language, Subject} from '../types'
import './SubjectWorkspace.css'

export type SubjectDraft = Pick<Subject,'nameUk'|'nameRu'|'color'|'icon'>
export function SubjectEditorDialog({subject,language,onClose,onSave}:{subject?:Subject;language:Language;onClose:()=>void;onSave:(value:SubjectDraft)=>Promise<void>}) {
 const ru=language==='ru'
 const initial=useRef<SubjectDraft>({nameUk:subject?.nameUk??'',nameRu:subject?.nameRu??'',color:subject?.color??'#6284fa',icon:subject?.icon??'BookOpenText'})
 const [draft,setDraft]=useState<SubjectDraft>(initial.current)
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const change=(patch:Partial<SubjectDraft>)=>setDraft(value=>({...value,...patch}))
 const close=()=>{if(!busy&&(JSON.stringify(draft)===JSON.stringify(initial.current)||confirm(ru?'Закрыть без сохранения изменений?':'Закрити без збереження змін?')))onClose()}
 return <Modal open wide className="subject-editor-dialog" title={subject?(ru?'Редактировать предмет':'Редагувати предмет'):(ru?'Новый предмет':'Новий предмет')} onClose={close}>
  <form className="subject-editor-form" onSubmit={event=>{event.preventDefault();if(busy)return;setBusy(true);setError('');void onSave({...draft,nameUk:draft.nameUk.trim()||draft.nameRu.trim(),nameRu:draft.nameRu.trim()||draft.nameUk.trim()}).then(onClose).catch(reason=>setError(reason instanceof Error?reason.message:String(reason))).finally(()=>setBusy(false))}}>
   <div className="subject-editor-preview" style={{borderColor:draft.color}}><span style={{color:draft.color}}><SubjectIcon name={draft.icon} size={32}/></span><div><strong>{(ru?draft.nameRu:draft.nameUk)||draft.nameUk||draft.nameRu||(ru?'Название предмета':'Назва предмета')}</strong><small>{ru?'Так предмет будет выглядеть в карточках':'Так предмет виглядатиме у картках'}</small></div></div>
   <fieldset disabled={busy}><label>{ru?'Название':'Назва'}<input name={ru?'nameRu':'nameUk'} required maxLength={100} value={ru?draft.nameRu:draft.nameUk} onChange={e=>change(ru?{nameRu:e.target.value}:{nameUk:e.target.value})}/></label>
    <details><summary>{ru?'Название на украинском':'Назва російською'}</summary><label>{ru?'Українська назва':'Русское название'}<input name={ru?'nameUk':'nameRu'} maxLength={100} value={ru?draft.nameUk:draft.nameRu} onChange={e=>change(ru?{nameUk:e.target.value}:{nameRu:e.target.value})}/></label></details>
    <div className="subject-color-field"><label>{ru?'Цвет предмета':'Колір предмета'}<input type="color" name="color" value={draft.color} onChange={e=>change({color:e.target.value})}/></label><span>{draft.color.toUpperCase()}</span></div>
    <div className="subject-icon-options"><strong>{ru?'Значок':'Піктограма'}</strong><div>{subjectIconNames.map(icon=><button type="button" key={icon} aria-label={icon} aria-pressed={draft.icon===icon} onClick={()=>change({icon})}><SubjectIcon name={icon} size={22}/>{draft.icon===icon&&<Check size={12}/>}</button>)}</div></div>
   </fieldset>
   {error&&<p role="alert" className="form-error">{error}</p>}
   <footer><button type="button" disabled={busy} className="secondary-button" onClick={close}>{ru?'Отмена':'Скасувати'}</button><button disabled={busy} className="primary-button"><Save size={17}/>{busy?(ru?'Сохранение…':'Збереження…'):(ru?'Сохранить':'Зберегти')}</button></footer>
  </form>
 </Modal>
}
