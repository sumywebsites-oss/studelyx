import { Cake, LockKeyhole } from 'lucide-react'
import { useId, useState } from 'react'
import { ageCategoryLabel, EDUCATION_AGE_CATEGORIES, educationAgeCategory } from '../services/profile'
import { dateKey } from '../services/academicYear'
import type { EducationAgeCategory, Language } from '../types'
import './ProfileEducation.css'

export function ProfileAgeFields({ birthDate: initialDate = '', ageCategory: initialCategory, language, onChange }: {
  birthDate?: string; ageCategory?: EducationAgeCategory; language: Language;
  onChange?: (date: string, category: EducationAgeCategory | undefined) => void;
}) {
  const [date, setDate] = useState(initialDate)
  const [category, setCategory] = useState(initialCategory)
  const ru = language === 'ru', hintId = useId()
  const resolved = educationAgeCategory({ birthDate: date, ageCategory: category })
  return <div className="profile-age-fields">
    <div className="profile-age-inputs">
      <label><span><Cake size={15} />{ru ? 'Дата рождения · необязательно' : 'Дата народження · необов’язково'}</span>
        <input name="birthDate" type="date" value={date} max={dateKey()} aria-describedby={hintId} onChange={event => {
          setDate(event.target.value); setCategory(undefined); onChange?.(event.target.value, undefined)
        }} />
      </label>
      <label><span>{ru ? 'Возрастная группа' : 'Вікова група'}</span>
        <select name="ageCategory" value={resolved ?? ''} disabled={Boolean(date)} aria-describedby={hintId} onChange={event => {
          const value = (event.target.value || undefined) as EducationAgeCategory | undefined
          setCategory(value); onChange?.(date, value)
        }}>
          <option value="">{ru ? 'Не указывать' : 'Не вказувати'}</option>
          {EDUCATION_AGE_CATEGORIES.map(value => <option key={value} value={value}>{ageCategoryLabel(value, ru)}</option>)}
        </select>
      </label>
    </div>
    <p id={hintId}><LockKeyhole size={14} />{date
      ? (ru ? 'Группа определяется по дате рождения. Класс выбирается независимо от возраста.' : 'Група визначається за датою народження. Клас обирається незалежно від віку.')
      : (ru ? 'Можно выбрать только группу, без точной даты. Класс от неё не зависит.' : 'Можна обрати лише групу, без точної дати. Клас від неї не залежить.')}</p>
    <small>{ru ? 'Приватные данные профиля: не показываются в сообществе; могут входить в вашу облачную резервную копию. Это не проверка возраста и не согласие родителя.' : 'Приватні дані профілю: не показуються у спільноті; можуть входити до вашої хмарної резервної копії. Це не перевірка віку й не згода батьків.'}</small>
  </div>
}
