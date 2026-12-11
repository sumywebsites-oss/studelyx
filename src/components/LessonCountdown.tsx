import { Timer } from 'lucide-react'
import { formatLessonCountdown,countdownSeconds } from '../services/schedule'
import type { Language } from '../types'

/** Visual clock is compact; the accessible label retains explicit hours/minutes/seconds. */
export function LessonCountdown({minutes,language,caption}:{minutes:number;language:Language;caption:string}) {
  const total=countdownSeconds(minutes)
  const hours=Math.floor(total/3600),mins=Math.floor(total%3600/60),seconds=String(total%60).padStart(2,'0')
  const major=hours?hours+':'+String(mins).padStart(2,'0'):String(mins).padStart(2,'0')
  const full=formatLessonCountdown(minutes,language,true)
  return <div className="countdown lesson-countdown" role="timer" aria-live="off" aria-label={caption+': '+full} title={full}><Timer size={16} aria-hidden="true"/><strong aria-hidden="true"><span className="countdown-major" style={{width:major.length+'ch'}}>{major}</span><span className="countdown-seconds">:{seconds}</span></strong><span className="countdown-caption" aria-hidden="true">{caption}</span></div>
}
