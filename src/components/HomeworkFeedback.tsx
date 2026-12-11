import { Check, Clock3, RotateCcw, X } from 'lucide-react'
import { useEffect } from 'react'
import type { HomeworkStatus, Language } from '../types'
import './HomeworkFeedback.css'

export interface HomeworkFeedbackValue { key: string; id: string; title: string; status: HomeworkStatus }
export function HomeworkFeedback({ value, language, onDismiss }: { value?: HomeworkFeedbackValue; language: Language; onDismiss: () => void }) {
  useEffect(() => {
    if (!value) return
    const timer = window.setTimeout(onDismiss, 6500)
    return () => window.clearTimeout(timer)
  }, [value, onDismiss])
  if (!value) return null
  const ru = language === 'ru', done = value.status === 'done', progress = value.status === 'progress'
  return <div className="hw-save-feedback" data-status={value.status} key={value.key}>
    <span className="hw-feedback-icon">{done ? <Check size={21}/> : progress ? <Clock3 size={21}/> : <RotateCcw size={21}/>}</span>
    <span role="status" aria-live="polite"><strong>{done ? (ru ? 'Задание выполнено' : 'Завдання виконано') : progress ? (ru ? 'В процессе — статус сохранён' : 'У процесі — статус збережено') : (ru ? 'Статус задания сохранён' : 'Статус завдання збережено')}</strong><small>{value.title}</small></span>
    <button className="icon-button" aria-label={ru ? 'Скрыть подтверждение' : 'Приховати підтвердження'} onClick={onDismiss}><X size={16}/></button>
  </div>
}
