import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpen, Download } from 'lucide-react'
import { Link } from 'react-router-dom'
import { db } from '../database/db'
import { downloadLessonBook, lessonMaterials } from '../services/scheduleMaterials'
import type { ScheduleLesson, UserSettings } from '../types'
import { subjectName, useTranslation } from '../i18n'

export function ScheduleMaterialsToday({ lessons, settings }: { lessons: ScheduleLesson[]; settings: UserSettings }) {
  const {language}=useTranslation(),ru=language==='ru'
  const [status,setStatus]=useState(''),[busy,setBusy]=useState(false),abort=useRef<AbortController | undefined>(undefined)
  useEffect(()=>()=>abort.current?.abort(),[])
  const books=useLiveQuery(()=>db.books.where('userId').equals(settings.userId).toArray(),[settings.userId],[])
  const files=useLiveQuery(async()=>(await db.files.where('userId').equals(settings.userId).primaryKeys()).map(String),[settings.userId],[] as string[])
  const subjectIds=[...new Set(lessons.map(l=>l.subjectId))]
  const subjects=useLiveQuery(()=>db.subjects.bulkGet(subjectIds),[subjectIds.join('|')],[])
  const materials=lessons.flatMap(l=>lessonMaterials(l,settings)),ids=new Set(materials.map(m=>m.bookId))
  const needed=books.filter(b=>ids.has(b.id)),missing=needed.filter(b=>!b.fileId||!files.includes(b.fileId))
  return <section className="schedule-materials-today" aria-label={ru?'Книги ко всем урокам сегодня':'Книжки до всіх уроків сьогодні'}>
    <h3>{ru?'Книги на весь учебный день':'Книжки на весь навчальний день'}</h3>
    <p className="schedule-materials-summary">{ru?'Всего книг':'Усього книжок'}: {needed.length} · {ru?'Без файла':'Без файлу'}: {missing.length}</p>
    {needed.length>0&&subjectIds.map(subjectId=>{
      const group=lessons.filter(l=>l.subjectId===subjectId),bookIds=new Set(group.flatMap(l=>lessonMaterials(l,settings)).map(m=>m.bookId)),groupBooks=needed.filter(b=>bookIds.has(b.id))
      return <section className="schedule-material-subject" key={subjectId}>
        <h4>{subjectName(subjects.find(s=>s?.id===subjectId),language)}<small>Урок № {group.map(l=>l.lessonNumber).sort((a,b)=>a-b).join(', ')}</small></h4>
        {groupBooks.length?groupBooks.map(b=><Link className="lesson-material-card" key={b.id} to={`/books/${b.id}`}><BookOpen size={20}/><span><strong>{ru?b.titleRu||b.titleUk:b.titleUk}</strong><small>{missing.some(x=>x.id===b.id)?(ru?'Нужно загрузить / добавить файл':'Потрібно завантажити / додати файл'):'Готово офлайн'}</small></span></Link>):<p className="schedule-materials-summary">{ru?'Книги к этому предмету не прикреплены':'Книжки до цього предмета не прикріплені'}</p>}
      </section>
    })}
    {!needed.length&&<div className="schedule-dialog-empty"><BookOpen size={28}/><strong>{lessons.length?(ru?'Книги к урокам ещё не добавлены':'Книжок до уроків ще не додано'):(ru?'Сегодня уроков нет':'Сьогодні уроків немає')}</strong><p>{lessons.length?(ru?'Прикрепи книгу к предмету или уроку — она появится здесь.':'Прикріпи книжку до предмета або уроку — вона з’явиться тут.'):(ru?'Материалы появятся, когда в расписании будут занятия.':'Матеріали з’являться, коли в розкладі будуть заняття.')}</p></div>}
    {missing.length>0&&<button disabled={busy} className="secondary-button" onClick={()=>{setBusy(true);const controller=new AbortController();abort.current=controller;void(async()=>{const failures:string[]=[];for(const b of missing){if(controller.signal.aborted)break;const title=ru?b.titleRu||b.titleUk:b.titleUk;setStatus(`${ru?'Загрузка':'Завантаження'}: ${title}`);try{await downloadLessonBook(b,AbortSignal.any([controller.signal,AbortSignal.timeout(60000)]),n=>setStatus(`${title}: ${n||'…'}%`))}catch(e){failures.push(`${title}: ${e instanceof Error?e.message:(ru?'ошибка':'помилка')}`)}}setStatus(controller.signal.aborted?(ru?'Загрузка остановлена. Сохранённые файлы остаются.':'Завантаження зупинено. Уже збережені файли залишаються.'):failures.length?failures.join('\n'):(ru?'Готово. Файлы сохранены на этом устройстве.':'Готово. Файли збережено на цьому пристрої.'))})().finally(()=>setBusy(false))}}><Download size={16}/>{ru?'Загрузить недостающие PDF':'Завантажити відсутні PDF'}</button>}
    {busy&&<button className="secondary-button" onClick={()=>abort.current?.abort()}>{ru?'Остановить':'Зупинити'}</button>}{status&&<p role="status" style={{whiteSpace:'pre-wrap'}}>{status}</p>}
  </section>
}
