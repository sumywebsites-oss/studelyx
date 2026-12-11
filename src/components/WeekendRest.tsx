import {useEffect,useState} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {Link} from 'react-router-dom'
import {db} from '../database/db'
import {homeworkOverdue} from '../services/homeworkOverview'
import {weekendCountdown} from '../services/weekendRest'
import type {Language} from '../types'
import './WeekendRest.css'
export function WeekendRest({userId,language}:{userId:string;language:Language}) {
 const [now,setNow]=useState(()=>new Date())
 useEffect(()=>{const timer=setInterval(()=>setNow(new Date()),1000);return()=>clearInterval(timer)},[])
 const tasks=useLiveQuery(()=>db.homework.where('userId').equals(userId).toArray(),[userId])
 const countdown=weekendCountdown(now),ru=language==='ru',en=!['ru','uk'].includes(language)
 if(!countdown)return null
 const debts=(tasks??[]).filter(task=>homeworkOverdue(task,now)).length
 return <div className="weekend-rest"><h2>{en?'Time to rest':ru?'Время отдохнуть':'Час відпочити'}</h2><p>{en?'No lessons today. Enjoy your weekend.':ru?'Сегодня уроков нет. Хороших выходных!':'Сьогодні уроків немає. Гарних вихідних!'}</p><div className="weekend-countdown"><span>{en?'Until Monday':ru?'До понедельника':'До понеділка'}</span><strong>{countdown.days} {en?'d':'д'} · {String(countdown.hours).padStart(2,'0')}:{String(countdown.minutes).padStart(2,'0')}:{String(countdown.seconds).padStart(2,'0')}</strong><small>{en?'days · hours : minutes : seconds':ru?'дни · часы : минуты : секунды':'дні · години : хвилини : секунди'}</small></div>{debts>0&&<Link to="/homework?filter=overdue">{en?`${debts} overdue tasks. You can start with just one.`:ru?`Осталось долгов: ${debts}. Можно начать с одного задания.`:`Залишилося боргів: ${debts}. Можна почати з одного завдання.`}</Link>}</div>
}
