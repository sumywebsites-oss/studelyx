import { Switch } from './Switch'
import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarClock, ChevronLeft, ChevronRight, FlaskConical, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { db } from '../database/db'
import { dateKey } from '../services/academicYear'
import { inspectDateEvents, simulationDate } from '../services/dateEvents'
import { parentalAgePolicy } from '../services/parentalAge'
import { parentalState } from '../services/parentalControl'
import { BirthdayCelebration } from './BirthdayCelebration'
import type { Language } from '../types'
import './DateEventLab.css'

export function DateEventLab({ userId, language }: { userId: string; language: Language }) {
  const ru = language === 'ru'
  const data = useLiveQuery(async () => ({ user: await db.users.get(userId), settings: await db.settings.where('userId').equals(userId).first(), events: await db.schoolEvents.where('userId').equals(userId).toArray(), homework: await db.homework.where('userId').equals(userId).toArray() }), [userId])
  const [value, setValue] = useState(() => dateKey() + 'T12:00')
  const [birth, setBirth] = useState<string | null>(null), [fresh, setFresh] = useState(false), [demo, setDemo] = useState(false), [preview, setPreview] = useState(false)
  const now = simulationDate(value)
  const user = data?.user && { ...data.user, birthDate: birth ?? data.user.birthDate, ...(fresh ? { lastBirthdayCelebratedYear: undefined } : {}), ...(demo ? { birthdayLetter: ru ? 'Тестовое письмо: увидимся в день рождения!' : 'Тестовий лист: побачимось у день народження!', birthdayLetterOpenYear: now?.getFullYear() } : {}) }
  const settings = data?.settings && { ...data.settings, ...(fresh ? { lastVacationCelebratedKey: undefined, lastSemesterCelebratedKey: undefined } : {}) }
  const result = now && data ? inspectDateEvents(user, settings, data.events, data.homework, now) : undefined
  const control = parentalState(userId), age = now ? parentalAgePolicy(control.configured ? control.ageBirthDate : user?.birthDate, now) : undefined
  const change = (next: string) => { setValue(next); setPreview(false) }
  const step = (days: number) => { if (now) { const date = new Date(now); date.setDate(date.getDate() + days); change(dateKey(date) + value.slice(10)) } }
  const status = (yes: boolean) => yes ? (ru ? 'Появится' : 'З’явиться') : (ru ? 'Не появится' : 'Не з’явиться')
  return <section className="card date-event-lab">
    <header><CalendarClock size={25} /><div><h2>{ru ? 'Проверка дат и событий' : 'Перевірка дат і подій'}</h2><p>{ru ? 'Только локальный текущий профиль. Дата телефона/ПК, уведомления, корзина и облако не меняются. Письмо — сообщение себе внутри приложения, не email.' : 'Лише локальний поточний профіль. Дата телефона/ПК, сповіщення, кошик і хмара не змінюються. Лист — повідомлення собі всередині застосунку, не email.'}</p></div></header>
    <div className="date-lab-fields"><label><span>{ru ? 'Тестовые дата и время' : 'Тестові дата й час'}</span><input type="datetime-local" name="simulation-date" value={value} onChange={e => change(e.target.value)} /></label><label><span>{ru ? 'Дата рождения — только для примера' : 'Дата народження — лише для прикладу'}</span><input type="date" name="simulation-birth" value={birth ?? data?.user?.birthDate ?? ''} onChange={e => { setBirth(e.target.value); setPreview(false) }} /></label></div>
    <small>{ru ? 'Часовой пояс устройства: ' : 'Часовий пояс пристрою: '}{Intl.DateTimeFormat().resolvedOptions().timeZone}</small>
    <div className="date-lab-actions"><button type="button" className="secondary-button" onClick={() => step(-1)}><ChevronLeft size={16} />−1 {ru ? 'день' : 'день'}</button><button type="button" className="secondary-button" onClick={() => step(1)}>+1 {ru ? 'день' : 'день'}<ChevronRight size={16} /></button><button type="button" className="secondary-button" onClick={() => { change(dateKey() + 'T12:00'); setBirth(null); setFresh(false); setDemo(false) }}><RotateCcw size={16} />{ru ? 'Сбросить пример' : 'Скинути приклад'}</button></div>
    <label className="date-lab-check"><Switch checked={fresh} onChange={e => { setFresh(e.target.checked); setPreview(false) }} />{ru ? 'В примере считать события ещё не показанными' : 'У прикладі вважати події ще не показаними'}</label>
    <label className="date-lab-check"><Switch checked={demo} onChange={e => { setDemo(e.target.checked); setPreview(false) }} />{ru ? 'Подставить тестовое письмо на выбранный год' : 'Підставити тестовий лист на обраний рік'}</label>
    {!now && <p role="alert">{ru ? 'Укажите существующие дату и время (1900–2200).' : 'Вкажіть наявні дату й час (1900–2200).'}</p>}
    {result && <div className="date-lab-results" aria-live="polite">
      <article><h3>{ru ? 'Поздравление с днём рождения' : 'Привітання з днем народження'}</h3><strong>{status(result.birthday.show)}</strong><p>{!user?.birthDate ? (ru ? 'Нет даты рождения.' : 'Немає дати народження.') : !result.birthday.birthday ? (ru ? 'Не день рождения или дата некорректна.' : 'Не день народження або дата некоректна.') : !result.birthday.show ? (ru ? 'В этом году уже показано.' : 'Цього року вже показано.') : (ru ? 'Возраст: ' : 'Вік: ') + result.birthday.age}</p><button type="button" className="secondary-button" disabled={!result.birthday.show} onClick={() => setPreview(true)}><FlaskConical size={16} />{ru ? 'Открыть настоящее окно' : 'Відкрити справжнє вікно'}</button></article>
      <article><h3>{ru ? 'Письмо себе' : 'Лист собі'}</h3><strong>{status(result.birthday.showLetter)}</strong><p>{!user?.birthdayLetter ? (ru ? 'Письмо не сохранено.' : 'Лист не збережено.') : !result.birthday.letterReady ? (ru ? 'Год открытия ещё не наступил: ' : 'Рік відкриття ще не настав: ') + user.birthdayLetterOpenYear : (ru ? 'Открывается из поздравления в день рождения. Если поздравление уже закрыто, оно повторно не появится.' : 'Відкривається з привітання в день народження. Якщо привітання вже закрито, воно повторно не з’явиться.')}</p></article>
      <article><h3>{ru ? 'Каникулы' : 'Канікули'}</h3><strong>{status(result.vacation.show)}</strong><p>{result.vacation.vacation?.title ?? (ru ? 'Нет каникул на выбранную дату.' : 'Немає канікул на обрану дату.')}{result.birthday.birthday && (ru ? ' День рождения имеет приоритет.' : ' День народження має пріоритет.')}</p></article>
      <article><h3>{ru ? 'Второй семестр' : 'Другий семестр'}</h3><strong>{status(result.semester.show)}</strong><p>{ru ? 'Учитываются каникулы и отметка показа.' : 'Враховано канікули та позначку показу.'}</p></article>
      <article><h3>{ru ? 'Предложение нового учебного года' : 'Пропозиція нового навчального року'}</h3><strong>{status(!!result.transition)}</strong><p>{result.transition?.availableDate ?? (ru ? 'С 1 сентября после сохранённого учебного года.' : 'З 1 вересня після збереженого навчального року.')}</p></article>
      <article><h3>{ru ? 'Родительский контроль' : 'Батьківський контроль'}</h3><strong>{age?.expired ? (ru ? 'Отключён: 13+' : 'Вимкнено: 13+') : age?.age === undefined ? (ru ? 'Точный возраст неизвестен' : 'Точний вік невідомий') : (ru ? 'Возраст младше 13' : 'Вік молодше 13')}</strong><p>{control.configured ? (ru ? 'Используется закреплённая дата контроля, не тестовая дата рождения.' : 'Використовується закріплена дата контролю, не тестова дата народження.') : (ru ? 'Контроль не настроен; показано только возрастное условие.' : 'Контроль не налаштовано; показано лише вікову умову.')}</p></article>
      <article><h3>{ru ? 'Задания на этот день' : 'Завдання на цей день'}</h3><strong>{result.dueToday.length}</strong><p>{ru ? 'Незавершённые задания. Реальные уведомления не отправляются.' : 'Незавершені завдання. Справжні сповіщення не надсилаються.'}</p></article>
      <article><h3>{ru ? 'События календаря' : 'Події календаря'}</h3><strong>{result.activeEvents.length}</strong><p>{result.activeEvents.map(event => event.title).join(' · ') || '—'}</p></article>
    </div>}
    {preview && now && <BirthdayCelebration key={value + String(fresh)} user={user} now={now} preview onPreviewClose={() => setPreview(false)} />}
  </section>
}
