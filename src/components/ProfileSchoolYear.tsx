import { CalendarDays } from 'lucide-react'
import { academicYearStartForDate, canStartNextAcademicYear } from '../services/academicYear'
import type { Language, User, UserSettings } from '../types'
import './ProfileEducation.css'

export function ProfileSchoolYear({ user, settings, language }: { user: User; settings: UserSettings; language: Language }) {
  const ru = language === 'ru'
  const year = settings.academicYearStartYear ?? academicYearStartForDate()
  const available = canStartNextAcademicYear(year)
  return <div className="profile-school-year">
    <header><CalendarDays size={19} /><strong>{ru ? 'Учебный год' : 'Навчальний рік'} · {year}/{year + 1} · {user.grade}{user.classLetter ? `-${user.classLetter}` : ''} {ru ? 'класс' : 'клас'}</strong></header>
    <p>{ru ? 'В новом учебном году можно перейти в следующий класс или остаться в том же. Возраст не меняет класс автоматически.' : 'У новому навчальному році можна перейти до наступного класу або залишитися в тому самому. Вік не змінює клас автоматично.'}</p>
    <button type="button" className="secondary-button" disabled={!available} onClick={() => window.dispatchEvent(new CustomEvent('studyflow:open-grade-transition'))}>{ru ? 'Настроить следующий учебный год' : 'Налаштувати наступний навчальний рік'}</button>
    {!available && <small>{ru ? `Доступно с 1 июня ${year + 1}.` : `Доступно з 1 червня ${year + 1}.`}</small>}
    {!!user.academicYearHistory?.length && <details><summary>{ru ? 'История учебных лет · только для вас' : 'Історія навчальних років · лише для вас'}</summary><ol>{[...user.academicYearHistory].reverse().map(item => <li key={item.id}>
      {item.toYear}/{item.toYear + 1} · {item.toGrade} {ru ? 'класс' : 'клас'} · {item.mode === 'repeat' ? (ru ? 'тот же класс' : 'той самий клас') : (ru ? 'следующий класс' : 'наступний клас')}
      <small>{new Date(item.recordedAt).toLocaleString(ru ? 'ru-RU' : 'uk-UA')}</small>
    </li>)}</ol></details>}
  </div>
}
