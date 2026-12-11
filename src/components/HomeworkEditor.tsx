import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { loadHomeworkSchedule } from '../services/homeworkScheduleData'
import { findHomeworkLesson } from '../services/homeworkLessonDeadline'
import { Plus, Trash2 } from 'lucide-react'
import { Modal } from './Modal'
import { HomeworkAttachmentPicker } from './HomeworkAttachments'
import { saveHomeworkDraft } from '../services/homeworkEditing'
import { homeworkPages, type HomeworkDraft } from '../services/homeworkModel'
import { localDateKey } from '../services/schedule'
import { subjectName, useTranslation } from '../i18n'
import type { Book, Homework, Subject } from '../types'
import './HomeworkWorkspace.css'
import { FormSections, FormStepActions, useFormSections } from './FormSections'

export function HomeworkEditor({userId,item,subjects,books,defaultSubject,onClose,onSaved}:{userId:string;item?:Homework;subjects:Subject[];books:Book[];defaultSubject?:string;onClose:()=>void;onSaved:(item:Homework)=>void}) {
  const {language,t}=useTranslation(),ru=language==='ru',teams=item?.origin==='microsoft-teams'
  const { section, setSection, revealInvalid } = useFormSections()
  const [files,setFiles]=useState<File[]>([]),[links,setLinks]=useState(item?.links || [])
  const [subject,setSubject]=useState(item?.subjectId || defaultSubject || subjects[0]?.id || '')
  const [book,setBook]=useState(item?.bookId || ''),[busy,setBusy]=useState(false),[error,setError]=useState('')
  const [filesBusy,setFilesBusy]=useState(false)
  const [deadlineMode,setDeadlineMode]=useState<'fixed'|'next-lesson'>(item?.dueRule?'next-lesson':'fixed')
  const [assignedDate,setAssignedDate]=useState(item?.assignedDate||localDateKey())
  const [anchor,setAnchor]=useState(item?.dueRule?.after||new Date().toISOString())
  const [rebind,setRebind]=useState(!item?.dueRule)
  const schedule=useLiveQuery(()=>deadlineMode==='next-lesson'?loadHomeworkSchedule(userId):Promise.resolve(undefined),[userId,deadlineMode])
  const after=new Date(Math.max(Date.parse(anchor)||Date.now(),new Date(assignedDate+'T00:00:00').getTime()||0)).toISOString()
  const nextLesson=rebind?(schedule?findHomeworkLesson(subject,after,schedule):undefined):item?.dueRule
  const recalculate=()=>{setAnchor(new Date().toISOString());setRebind(true);dirty.current=true}

  const dirty=useRef(false),pending=useRef(false)
  const errorRef=useRef<HTMLParagraphElement>(null)
  useEffect(()=>{if(error)errorRef.current?.scrollIntoView({block:'nearest'})},[error])
  const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1)
  const close=()=>{if(!pending.current&&(!dirty.current||confirm(ru?'Закрыть без сохранения изменений?':'Закрити без збереження змін?')))onClose()}
  const save=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();if(pending.current||filesBusy)return
    const values=new FormData(e.currentTarget),text=(key:string)=>String(values.get(key) ?? '')
    const draft:HomeworkDraft={subjectId:subject,bookId:book,title:text('title'),description:teams?item!.description:text('description'),pages:text('pages'),paragraphs:text('paragraphs'),exercise:text('exercise'),assignedDate:teams?item!.assignedDate:text('assignedDate'),dueDate:teams?item!.dueDate:text('dueDate'),dueTime:teams?item!.dueTime||'':text('dueTime'),kind:text('kind')==='classwork'?'classwork':'homework',status:text('status') as Homework['status'],personalNote:text('personalNote'),links,deadlineMode:teams?undefined:deadlineMode,nextLesson:deadlineMode==='next-lesson'&&rebind?nextLesson:undefined}
    pending.current=true;setBusy(true);setError('')
    try{const saved=await saveHomeworkDraft(userId,draft,files,item);dirty.current=false;onSaved(saved)}
    catch(reason){setError(reason instanceof Error?reason.message:String(reason))}
    finally{pending.current=false;setBusy(false)}
  }
  return <Modal open onClose={close} title={item?(ru?'Редактировать задание':'Редагувати завдання'):t('homework.add')} wide className="homework-dialog"><form className="hw-editor" onSubmit={save} onInvalidCapture={revealInvalid} onChange={()=>{dirty.current=true}}>
    <FormSections value={section} onChange={setSection} disabled={busy} labels={ru?['Задание','Срок','Материалы','Дополнительно']:['Завдання','Термін','Матеріали','Додатково']}/>
    {error&&<p ref={errorRef} className="hw-error" role="alert">{error}</p>}
    {teams&&<p className="hw-notice">{ru?'Описание, предмет и срок приходят из Teams. Здесь можно дополнить задание; это не изменит и не сдаст работу в Teams.':'Опис, предмет і термін надходять із Teams. Тут можна доповнити завдання; це не змінить і не здасть роботу в Teams.'}</p>}
    <fieldset disabled={busy} className="hw-fields">
      <div className="hw-fields hw-span" data-form-section="0" hidden={section!==0}>
      <label>{t('books.subject')}<select name="subjectId" value={subject} disabled={teams} onChange={e=>{setSubject(e.currentTarget.value);setBook('');setRebind(true);setAnchor(new Date().toISOString())}}>{subjects.map(s=><option value={s.id} key={s.id}>{subjectName(s,language)}</option>)}</select></label>
      <label>{ru?'Тип работы':'Тип роботи'}<select name="kind" defaultValue={item?.kind||'homework'}><option value="homework">{ru?'Домашнее задание':'Домашнє завдання'}</option><option value="classwork">{ru?'Классная работа':'Класна робота'}</option></select></label>
      <label className="hw-span">{ru?'Название / тема':'Назва / тема'}<input name="title" defaultValue={item?.title||''} maxLength={200} placeholder={ru?'Например, строение клетки':'Наприклад, будова клітини'}/></label>
      <label className="hw-span">{t('homework.description')} · {ru?'необязательно':'необов’язково'}<textarea name="description" defaultValue={item?.description||''} readOnly={teams} maxLength={30000} rows={5} placeholder={ru?'Можно оставить пустым и добавить только номер упражнения, страницы или фото.':'Можна залишити порожнім і додати лише номер вправи, сторінки або фото.'}/></label>
      </div><div className="hw-fields hw-span" data-form-section="2" hidden={section!==2}>
      <label>{ru?'Параграфы':'Параграфи'}<input name="paragraphs" defaultValue={item?.paragraphs||''} maxLength={300} placeholder="§4–6, §9"/></label>
      <label>{ru?'Страницы':'Сторінки'}<input name="pages" defaultValue={item?homeworkPages(item):''} maxLength={300} placeholder="32–38, 42, 47–50"/></label>
      <label>{t('homework.exercise')}<input name="exercise" defaultValue={item?.exercise||''} maxLength={1000}/></label>
      <label>{ru?'Учебник':'Підручник'}<select name="bookId" value={book} onChange={e=>setBook(e.currentTarget.value)}><option value="">—</option>{books.filter(b=>b.subjectId===subject||b.id===book).map(b=><option key={b.id} value={b.id}>{ru?b.titleRu:b.titleUk}</option>)}</select></label>
      </div><div className="hw-fields hw-span" data-form-section="1" hidden={section!==1}>
      <label>{t('homework.assigned')}<input type="date" name="assignedDate" value={assignedDate} onChange={e=>setAssignedDate(e.currentTarget.value)} readOnly={teams} required/></label>
      {!teams&&<label>{ru?'Как определить срок':'Як визначити термін'}<select name="deadlineMode" value={deadlineMode} onChange={e=>{setDeadlineMode(e.currentTarget.value as typeof deadlineMode);if(e.currentTarget.value==='next-lesson')recalculate()}}><option value="fixed">{ru?'Дата и время':'Дата й час'}</option><option value="next-lesson">{ru?'К следующему уроку':'До наступного уроку'}</option></select></label>}
      {(teams||deadlineMode==='fixed')&&<><label>{t('homework.due')}<input type="date" name="dueDate" defaultValue={item?.dueDate||localDateKey(tomorrow)} readOnly={teams} required/></label>
      <label>{ru?'Время сдачи':'Час здачі'}<input name="dueTime" type="time" defaultValue={item?.dueTime||''} readOnly={teams}/><small>{ru?'Без времени — до конца дня':'Без часу — до кінця дня'}</small></label></>}
      {!teams&&deadlineMode==='next-lesson'&&<section className="hw-span hw-next-lesson"><strong data-next-deadline>{nextLesson?new Date(nextLesson.date+'T'+nextLesson.time).toLocaleString(ru?'ru-RU':'uk-UA',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}):schedule?(ru?'Урок не найден на год вперёд. Укажите дату вручную.':'Урок не знайдено на рік уперед. Вкажіть дату вручну.'):(ru?'Проверяем расписание…':'Перевіряємо розклад…')}</strong><p>{ru?'Сохраняется конкретный срок. После изменения расписания новый срок нужно подтвердить в карточке ДЗ; просрочка сама не исчезает.':'Зберігається конкретний термін. Після зміни розкладу новий термін треба підтвердити в картці ДЗ; прострочення саме не зникає.'}</p><button type="button" className="secondary-button" onClick={recalculate}>{ru?'Найти ближайший урок от сегодня':'Знайти найближчий урок від сьогодні'}</button></section>}
      </div><div className="hw-fields hw-span" data-form-section="3" hidden={section!==3}>
      <label>{t('homework.status')}<select name="status" defaultValue={item?.status||'pending'}>{(['pending','progress','done','none'] as const).map(s=><option value={s} key={s}>{t('homework.'+s)}</option>)}<option value="archived">{ru?'Архив':'Архів'}</option></select></label>
      </div><div className="hw-fields hw-span" data-form-section="2" hidden={section!==2}>
      <section className="hw-span hw-form-section"><header><h3>{ru?'Ссылки':'Посилання'}</h3><button type="button" className="secondary-button" disabled={links.length>=12} onClick={()=>{dirty.current=true;setLinks([...links,{id:crypto.randomUUID(),title:'',url:''}])}}><Plus size={15}/>{ru?'Ссылка':'Посилання'}</button></header>{links.map((link,i)=><div className="hw-link-editor" key={link.id}><input aria-label={(ru?'Название ссылки ':'Назва посилання ')+(i+1)} placeholder={ru?'Название':'Назва'} value={link.title} maxLength={160} onChange={e=>setLinks(links.map((l,j)=>j===i?{...l,title:e.currentTarget.value}:l))}/><input aria-label={'URL '+(i+1)} placeholder="https://…" value={link.url} maxLength={2048} onChange={e=>setLinks(links.map((l,j)=>j===i?{...l,url:e.currentTarget.value}:l))}/><button type="button" className="icon-button" aria-label={(ru?'Убрать ссылку ':'Прибрати посилання ')+(i+1)} onClick={()=>{dirty.current=true;setLinks(links.filter((_,j)=>j!==i))}}><Trash2 size={15}/></button></div>)}</section>
      <section className="hw-span hw-form-section"><h3>{ru?'Вложения':'Вкладення'}</h3>{!!item?.attachments?.length&&<p className="hw-notice">{ru?'Сохранённые файлы останутся в задании: ':'Збережені файли залишаться в завданні: '}{item.attachments.length}</p>}<HomeworkAttachmentPicker existingCount={item?.attachments?.length||0} onBusyChange={setFilesBusy} language={language} files={files} onChange={next=>{dirty.current=true;setFiles(next)}}/></section>
      </div><div className="hw-fields hw-span" data-form-section="3" hidden={section!==3}>
      <label className="hw-span">{t('homework.personalNote')}<textarea name="personalNote" defaultValue={item?.personalNote||''} maxLength={30000} rows={3}/></label>
      </div>
    </fieldset>
    <footer className="hw-dialog-footer"><button type="button" className="secondary-button" disabled={busy} onClick={close}>{t('common.cancel')}</button><FormStepActions section={section} count={4} onChange={setSection} disabled={busy} ru={ru}/><button className={section<3?'secondary-button':'primary-button'} disabled={busy||filesBusy||(!teams&&deadlineMode==='next-lesson'&&!nextLesson)}>{busy?(ru?'Сохранение…':'Збереження…'):filesBusy?(ru?'Подготовка файлов…':'Підготовка файлів…'):t('common.save')}</button></footer>
  </form></Modal>
}
