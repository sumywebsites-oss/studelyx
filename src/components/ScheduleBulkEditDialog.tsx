import { useState } from 'react'
import { Modal } from './Modal'
import { subjectName, useTranslation } from '../i18n'
import type { Book, ScheduleLesson, Subject } from '../types'

const labels={teacher:'Учитель',classroom:'Кабінет',color:'Колір',onlineUrl:'Онлайн-посилання',book:'Підручник'} as const
type Field=keyof typeof labels
export function ScheduleBulkEditDialog({lessons,subjects,books,busy,error,onClose,onSave}:{lessons:ScheduleLesson[];subjects:Subject[];books:Book[];busy:boolean;error:string;onClose:()=>void;onSave:(patch:Partial<ScheduleLesson>)=>void}) {
  const {language}=useTranslation()
  const [enabled,setEnabled]=useState<Field[]>([])
  const [values,setValues]=useState<Record<Field,string>>({teacher:'',classroom:'',color:'#7669f3',onlineUrl:'',book:''})
  const book=books.find(b=>b.id===values.book)
  const valueLabel=(field:Field,value:string)=>field==='book'?books.find(b=>b.id===value)?.titleUk||'Без підручника':value||'—'
  return <Modal className="schedule-dialog" open title="Масова зміна уроків" wide onClose={()=>!busy&&onClose()}><form className="form-grid" onSubmit={e=>{
    e.preventDefault();if(busy||!enabled.length||!lessons.length)return
    const patch:Partial<ScheduleLesson>={}
    for(const field of enabled)if(field!=='book')patch[field]=values[field]
    if(enabled.includes('onlineUrl'))patch.online=!!values.onlineUrl
    if(enabled.includes('book')){patch.replaceSubjectMaterials=true;patch.materials=book?[{id:crypto.randomUUID(),title:book.titleUk,bookId:book.id}]:[]}
    onSave(patch)
  }}>
    <p className="span-2">Уроків: {lessons.length}. Зміняться лише позначені поля. Перевір «до → після»; усю дію можна скасувати одним натисканням.</p>
    {Object.entries(labels).map(([key,label])=>{const field=key as Field;return <div className="schedule-bulk-field" key={field}><label className="check-field"><input type="checkbox" aria-label={label} checked={enabled.includes(field)} disabled={busy} onChange={e=>setEnabled(v=>e.target.checked?[...v,field]:v.filter(k=>k!==field))}/>{label}</label>{field==='book'?<select aria-label={label} disabled={!enabled.includes(field)||busy} value={values.book} onChange={e=>setValues(v=>({...v,book:e.target.value}))}><option value="">Без підручника</option>{books.map(b=><option key={b.id} value={b.id}>{b.titleUk}</option>)}</select>:<input aria-label={label} type={field==='color'?'color':field==='onlineUrl'?'url':'text'} disabled={!enabled.includes(field)||busy} value={values[field]} onChange={e=>setValues(v=>({...v,[field]:e.target.value}))}/>}</div>})}
    {enabled.includes('book')&&<p className="span-2">Власні матеріали цих уроків буде замінено. Спільні матеріали предмета не видаляються, але для вибраних уроків використовуватиметься лише цей підручник.</p>}
    {enabled.length>0&&<div className="schedule-share-preview span-2 schedule-bulk-preview"><table><caption>Попередній перегляд змін</caption><thead><tr><th>Урок</th><th>Поле</th><th>До</th><th>Після</th></tr></thead><tbody>{lessons.flatMap(lesson=>enabled.map(field=><tr key={lesson.id+field}><td>{subjectName(subjects.find(s=>s.id===lesson.subjectId),language)} · день {lesson.dayOfWeek}, № {lesson.lessonNumber}</td><td>{labels[field]}</td><td>{field==='book'?(lesson.materials?.map(m=>m.title||books.find(b=>b.id===m.bookId)?.titleUk).filter(Boolean).join(', ')||'Матеріали предмета / немає власних'):lesson[field]||'—'}</td><td>{valueLabel(field,values[field])}</td></tr>))}</tbody></table></div>}
    {error&&<p role="alert" className="schedule-error span-2">{error}</p>}
    <div className="form-actions span-2"><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Скасувати</button><button className="primary-button" disabled={busy||!enabled.length||!lessons.length}>Застосувати до {lessons.length}</button></div>
  </form></Modal>
}
