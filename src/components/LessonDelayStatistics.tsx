import {useState} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {db} from '../database/db'
import {lessonDelayStatistics} from '../services/lessonTimingModel'
import {localDateKey} from '../services/schedule'
import {subjectName,useTranslation} from '../i18n'
import './LessonExperience.css'
export function LessonDelayStatistics({userId}:{userId:string}){
 const {language}=useTranslation(),[period,setPeriod]=useState('30')
 const data=useLiveQuery(async()=>({records:await db.scheduleExceptions.where('userId').equals(userId).toArray(),subjects:await db.subjects.toArray()}),[userId])
 const since=new Date();since.setDate(since.getDate()-Number(period))
 const rows=lessonDelayStatistics((data?.records??[]).filter(r=>period==='0'||r.date>=localDateKey(since)))
 const ru=language==='ru',en=language==='en'
 return <section className="card lesson-delay-stats"><header><div><h2>{en?'Lesson timing':ru?'Время уроков':'Час уроків'}</h2><p>{en?'Only confirmed endings. Your personal statistics, not shared with classmates.':ru?'Только подтверждённое завершение. Личная статистика, одноклассникам не передаётся.':'Лише підтверджене завершення. Особиста статистика, не передається однокласникам.'}</p></div><select aria-label="Період статистики уроків" value={period} onChange={e=>setPeriod(e.target.value)}><option value="7">7 днів</option><option value="30">30 днів</option><option value="0">Увесь час</option></select></header>
 {!data?<p>Завантаження…</p>:!rows.length?<p className="lesson-delay-empty">Підтвердь фактичний час у картці уроку — тут з’являться підсумки.</p>:<div className="lesson-delay-grid">{rows.map(row=><article key={row.subjectId}><h3>{subjectName(data.subjects.find(s=>s.id===row.subjectId),language)||'Предмет'}</h3><strong>{Number(row.averageDelay.toFixed(1))} хв <small>середня затримка</small></strong><dl><div><dt>Підтверджено</dt><dd>{row.count}</dd></div><div><dt>Із затримкою</dt><dd>{row.late} · {row.delayMinutes} хв</dd></div><div><dt>Відпустили раніше</dt><dd>{row.early} · {row.earlyMinutes} хв</dd></div><div><dt>Затримка початку</dt><dd>{row.startDelayMinutes} хв</dd></div></dl></article>)}</div>}
 </section>
}
