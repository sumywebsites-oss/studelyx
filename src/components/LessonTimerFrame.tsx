import type {CSSProperties,ReactNode} from 'react'
import type {LessonCountdownStyle} from '../types'
import {lessonProgressValue} from '../services/dashboardCardAppearance'
import './LessonTimerStyles.css'

export function LessonTimerFrame({style='classic',progress,label,tone='',children}:{style?:LessonCountdownStyle;progress?:number;label:string;tone?:string;children:ReactNode}){
 const value=lessonProgressValue(progress),ring=style==='ring'
 const attributes=value===undefined?{'aria-hidden':true as const}:{role:'progressbar','aria-label':label,'aria-valuemin':0,'aria-valuemax':100,'aria-valuenow':Math.round(value)}
 return <div className={`lesson-clock ${tone}`} data-countdown-style={style}>
  <div className="lesson-timer-face">
   {ring&&<svg className="lesson-progress-ring" viewBox="0 0 200 200" {...attributes}><circle className="lesson-ring-track" cx="100" cy="100" r="91"/>{value!==undefined&&<circle className="lesson-ring-value" cx="100" cy="100" r="91" pathLength="100" strokeDasharray="100" strokeDashoffset={100-value} transform="rotate(-90 100 100)"/>}</svg>}
   <div className="lesson-clock-digits">{children}</div>
  </div>
  {!ring&&value!==undefined&&<div className="lesson-clock-progress" {...attributes}><span style={{width:value+'%'} as CSSProperties}/></div>}
 </div>
}
