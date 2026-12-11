import {useLiveQuery} from 'dexie-react-hooks'
import {Link} from 'react-router-dom'
import {db} from '../database/db'
import {weightedGradeAverage} from '../services/grades'
import type {Language} from '../types'
export function BestSubjectSummary({userId,language}:{userId:string;language:Language}) {
 const best=useLiveQuery(async()=>{
  const grades=await db.grades.where('userId').equals(userId).toArray()
  return (await db.subjects.toArray()).filter(s=>!s.userId||s.userId===userId).map(subject=>{
   const entries=grades.filter(g=>g.subjectId===subject.id)
   return {subject,count:entries.length,average:weightedGradeAverage(entries)}
  }).filter(s=>s.count>0).sort((a,b)=>b.average-a.average||b.count-a.count||a.subject.id.localeCompare(b.subject.id))[0]??null
 },[userId])
 if(!best)return null
 const ru=language==='ru'
 return <aside className="best-subject-summary"><div><small>{ru?'Лучший средний балл в этом профиле':'Найкращий середній бал у цьому профілі'}</small><strong>{ru?best.subject.nameRu:best.subject.nameUk} · {best.average.toFixed(1)} / 12</strong><span>{ru?'Оценок: ':'Оцінок: '}{best.count} · {ru?'Личная статистика, не публичная карточка':'Особиста статистика, не публічна картка'}</span></div><Link to={'/subjects?subject='+encodeURIComponent(best.subject.id)+'&journal=1'}>{ru?'Дневник':'Щоденник'}</Link></aside>
}
