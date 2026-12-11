import { useState } from 'react'
import { CalendarDays, Timer } from 'lucide-react'
import { androidWidgets } from '../services/androidWidgets'
import type { Language } from '../types'

export function PhoneWidgetsCard({language}: {language:Language}) {
  const [hint,setHint] = useState('')
  const ru = language === 'ru'
  const uk = language === 'uk'
  async function pin(kind: 'countdown'|'schedule') {
    setHint('')
    const result = await androidWidgets.pin({kind}).catch(() => ({requested:false}))
    if (!result.requested) setHint(ru ? 'Удерживай свободное место на главном экране телефона и выбери «Виджеты» → Studelyx.' : uk ? 'Утримуй вільне місце на головному екрані телефона й обери «Віджети» → Studelyx.' : 'Touch and hold the home screen and choose Widgets → Studelyx.')
  }
  return <section className="settings-card card" style={{padding:16}}>
    <h3>{ru ? 'Виджеты на главный экран' : uk ? 'Віджети на головний екран' : 'Home screen widgets'}</h3>
    <div className="settings-actions"><button type="button" className="secondary-button" onClick={()=>void pin('countdown')}><Timer size={16}/>{ru?'Добавить отсчёт':uk?'Додати відлік':'Add countdown'}</button>
      <button type="button" className="secondary-button" onClick={()=>void pin('schedule')}><CalendarDays size={16}/>{ru?'Добавить расписание':uk?'Додати розклад':'Add timetable'}</button></div>
    {hint && <p role="status">{hint}</p>}
  </section>
}
