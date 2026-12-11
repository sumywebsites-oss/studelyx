import { AlertCircle, CalendarClock, Clock3 } from 'lucide-react'
import type { Homework, Language } from '../types'
import { homeworkUrgency, homeworkUrgencyLabel } from '../services/homeworkUrgency'
import { homeworkDebtAge } from '../services/homeworkModel'
import './HomeworkDebt.css'

export function HomeworkUrgencyPill({item, now, language}: {item:Homework; now:Date; language:Language}) {
  const level = homeworkUrgency(item, now)
  if (!level) return null
  const Icon = level === 'old' || level === 'late' ? AlertCircle : level === 'today' ? CalendarClock : Clock3
  const overdue = ['overdue', 'late', 'old'].includes(level), age = homeworkDebtAge(item, now), ru = language === 'ru'
  const explanation = overdue ? (ru ? 'Просрочено полных дней: ' : 'Прострочено повних днів: ') + age : level === 'soon' ? (ru ? 'До срока не больше 24 часов' : 'До терміну не більше 24 годин') : (ru ? 'Срок задания в течение сегодняшнего дня' : 'Термін завдання протягом сьогоднішнього дня')
  return <span className={'hw-urgency '+(overdue?'overdue-pill':'')} data-urgency={level} title={explanation} aria-label={homeworkUrgencyLabel(level,language)+'. '+explanation}><Icon size={13}/>{homeworkUrgencyLabel(level,language)}{level==='overdue'&&age>0?' · '+age+' дн.':''}</span>
}
