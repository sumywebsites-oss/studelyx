import {useState} from 'react'
import {Award,MessageSquareText,RotateCcw,Sparkles} from 'lucide-react'
import type {Language} from '../types'
import {makeLessonReview,type LessonReview,type LessonReviewTarget} from '../services/lessonReviewModel'
import {LessonReviewEditor} from './LessonReviewPanel'
import './LessonReviewTestBench.css'

/** Same editor and validation as real lessons; persistence is deliberately in memory. */
export function LessonReviewTestBench({language}:{language:Language}){
 const ru=language==='ru', [row,setRow]=useState<LessonReview>(),[editing,setEditing]=useState(false),[key,setKey]=useState(0)
 const [target]=useState<LessonReviewTarget>(()=>{const now=new Date();return {userId:'local-review-preview',lessonId:'preview',date:`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`,subjectId:'algebra',subjectName:ru?'Алгебра · пример':'Алгебра · приклад',teacher:ru?'Тестовый учитель':'Тестовий учитель',lessonNumber:2,startTime:'00:00',endTime:'00:45'}})
 const increment=(field:'answers'|'praise')=>setRow(previous=>makeLessonReview(target,{answers:previous?.answers??'',praise:previous?.praise??'',note:previous?.note??'',[field]:Math.min(1000,(previous?.[field]??0)+1)},previous))
 return <section className="card lesson-review-test-bench" data-testid="lesson-review-test-bench">
  <header><Sparkles size={23}/><div><h2>{ru?'Интерактивный итог урока':'Інтерактивний підсумок уроку'}</h2><p>{ru?'Пробный урок: Алгебра · № 2':'Пробний урок: Алгебра · № 2'}</p></div></header>
  <p className="lesson-review-test-safety">{ru?'Только тест. Эти нажатия не меняют расписание, оценки, статистику или облачные данные. Пример сбросится при выходе из раздела.':'Лише тест. Ці натискання не змінюють розклад, оцінки, статистику або хмарні дані. Приклад скинеться після виходу з розділу.'}</p>
  <div className="lesson-review-test-counts"><span><MessageSquareText size={18}/>{ru?'Ответов':'Відповідей'}: <b data-review-answers>{row?.answers??'—'}</b></span><span><Award size={18}/>{ru?'Похвал':'Похвали'}: <b data-review-praise>{row?.praise??'—'}</b></span></div>
  {row?.note&&<p className="lesson-review-saved-note">{row.note}</p>}
  {editing?<LessonReviewEditor key={key} target={target} record={row} language={language} onClose={()=>setEditing(false)} onSave={async draft=>{setRow(makeLessonReview(target,draft,row))}} onDelete={async()=>setRow(undefined)}/>:<div className="lesson-review-actions">
   <button className="secondary-button" onClick={()=>increment('answers')}><MessageSquareText size={16}/>{ru?'+1 ответ':'+1 відповідь'}</button>
   <button className="secondary-button" onClick={()=>increment('praise')}><Award size={16}/>{ru?'+1 похвала':'+1 похвала'}</button>
   <button className="primary-button" onClick={()=>{setKey(v=>v+1);setEditing(true)}}>{ru?'Открыть настоящую форму':'Відкрити справжню форму'}</button>
   <button className="secondary-button" onClick={()=>setRow(undefined)}><RotateCcw size={16}/>{ru?'Сбросить пример':'Скинути приклад'}</button>
  </div>}
  <small>{ru?'В обычном приложении: открой текущий или прошедший урок → «Итог урока». История находится в статистике уроков.':'У звичайному застосунку: відкрий поточний або минулий урок → «Підсумок уроку». Історія розташована у статистиці уроків.'}</small>
 </section>
}
