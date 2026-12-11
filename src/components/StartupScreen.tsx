import { useEffect, useId, useRef, useState } from 'react'
import { AlertCircle, ArrowUpRight, BookOpen, CalendarDays, Check, Download, RotateCw, Sparkles } from 'lucide-react'
import type { Language } from '../types'
import './StartupScreen.css'

export type StartupProgress = { data: boolean; interface: boolean; profile: boolean }
const emptyProgress: StartupProgress = {data: false, interface: false, profile: false}
const copy = {
  uk: {
    space: 'Твій навчальний простір', tagline: 'Усе для навчання — на своєму місці.',
    data: 'Локальні дані', interface: 'Інтерфейс', profile: 'Профіль',
    loadingData: 'Готуємо твої матеріали', loadingInterface: 'Збираємо навчальний простір', loadingProfile: 'Відкриваємо твій профіль', ready: 'Усе готово',
    done: 'Готово', loading: 'Завантаження', waiting: 'Далі', stages: 'Етапи запуску',
    slow: 'Запуск триває довше, ніж зазвичай. Після оновлення підготовка даних може зайняти більше часу.',
    retry: 'Спробувати ще раз', error: 'Не вдалося завершити запуск', errorHint: 'Спробуй перезапустити застосунок. Повідомлення про помилку можна зберегти для перевірки.',
    details: 'Технічні подробиці', logs: 'Зберегти діагностику', recovery: 'Додаткове відновлення', reset: 'Скинути локальні дані',
    resetHint: 'Видалить локальні профілі та їхні дані на цьому пристрої. Спочатку переконайся, що маєш резервну копію.',
    confirm: 'Видалити всі локальні дані Studelyx на цьому пристрої? Без резервної копії їх не можна буде відновити.',
    working: 'Зачекай…', footer: 'Навчання поруч', schedule: 'Розклад', books: 'Матеріали', focus: 'Твій ритм',
  },
  ru: {
    space: 'Твоё учебное пространство', tagline: 'Всё для учёбы — на своём месте.',
    data: 'Локальные данные', interface: 'Интерфейс', profile: 'Профиль',
    loadingData: 'Готовим твои материалы', loadingInterface: 'Собираем учебное пространство', loadingProfile: 'Открываем твой профиль', ready: 'Всё готово',
    done: 'Готово', loading: 'Загрузка', waiting: 'Далее', stages: 'Этапы запуска',
    slow: 'Запуск занимает больше времени, чем обычно. После обновления подготовка данных может занять немного дольше.',
    retry: 'Попробовать снова', error: 'Не удалось завершить запуск', errorHint: 'Попробуй перезапустить приложение. Сообщение об ошибке можно сохранить для проверки.',
    details: 'Технические подробности', logs: 'Сохранить диагностику', recovery: 'Дополнительное восстановление', reset: 'Сбросить локальные данные',
    resetHint: 'Удалит локальные профили и их данные на этом устройстве. Сначала убедись, что у тебя есть резервная копия.',
    confirm: 'Удалить все локальные данные Studelyx на этом устройстве? Без резервной копии восстановить их не получится.',
    working: 'Подожди…', footer: 'Учёба рядом', schedule: 'Расписание', books: 'Материалы', focus: 'Твой ритм',
  },
  en: {
    space: 'Your learning space', tagline: 'Everything for learning, in its place.',
    data: 'Local data', interface: 'Interface', profile: 'Profile',
    loadingData: 'Preparing your materials', loadingInterface: 'Putting your space together', loadingProfile: 'Opening your profile', ready: 'All ready',
    done: 'Ready', loading: 'Loading', waiting: 'Up next', stages: 'Startup stages',
    slow: 'Startup is taking longer than usual. Preparing your data after an update can take a little longer.',
    retry: 'Try again', error: 'Could not finish starting', errorHint: 'Try restarting the app. You can save the error message for troubleshooting.',
    details: 'Technical details', logs: 'Save diagnostics', recovery: 'Advanced recovery', reset: 'Reset local data',
    resetHint: 'Deletes local profiles and their data on this device. Make sure you have a backup first.',
    confirm: 'Delete all local Studelyx data on this device? Without a backup, it cannot be restored.',
    working: 'Please wait…', footer: 'Learning, close at hand', schedule: 'Schedule', books: 'Materials', focus: 'Your rhythm',
  },
}

/** Progress comes from completed startup tasks, never from a timer or fake percentage. */
export function StartupScreen({language = 'uk', completed = emptyProgress, reducedMotion = false, error, onRetry, onExportLogs, onReset}: {
  language?: Language; completed?: StartupProgress; reducedMotion?: boolean; error?: Error | null;
  onRetry?: () => void; onExportLogs?: () => void; onReset?: () => Promise<void>;
}) {
  const c = copy[language === 'ru' || language === 'uk' ? language : 'en'], headingId = useId()
  const [slow, setSlow] = useState(false), [resetting, setResetting] = useState(false), [actionError, setActionError] = useState('')
  const pending = useRef(false)
  useEffect(() => {
    if (error) return
    const timer = window.setTimeout(() => setSlow(true), 12000)
    return () => window.clearTimeout(timer)
  }, [error])
  const status = !completed.data ? c.loadingData : !completed.interface ? c.loadingInterface : !completed.profile ? c.loadingProfile : c.ready
  const stages = (['data', 'interface', 'profile'] as const).map(key => ({key, label: c[key], state: completed[key] ? 'done' : key === 'profile' && (!completed.data || !completed.interface) ? 'waiting' : 'loading'}))
  const reset = async () => {
    if (pending.current || !onReset || !confirm(c.confirm)) return
    pending.current = true; setResetting(true); setActionError('')
    try { await onReset() } catch (reason) { setActionError(reason instanceof Error ? reason.message : String(reason)) }
    finally { pending.current = false; setResetting(false) }
  }
  return <main className="startup-screen" data-state={error ? 'error' : 'loading'} data-reduced-motion={reducedMotion} aria-labelledby={headingId}>
    <div className="startup-atmosphere" aria-hidden="true"><div className="startup-glow startup-glow-one"/><div className="startup-glow startup-glow-two"/><div className="startup-grid"/></div>
    <header className="startup-header"><span><i/>STUDELYX</span><span>{c.space}</span></header>
    <div className="startup-center">
      <div className="startup-emblem" aria-hidden="true">
        <div className="startup-orbit startup-orbit-outer"/><div className="startup-orbit startup-orbit-inner"/>
        <span className="startup-satellite startup-satellite-calendar"><CalendarDays size={20}/><span>{c.schedule}</span></span>
        <span className="startup-satellite startup-satellite-book"><BookOpen size={20}/><span>{c.books}</span></span>
        <span className="startup-satellite startup-satellite-spark"><Sparkles size={18}/></span>
        <div className="startup-logo-mount"><img src={`${import.meta.env.BASE_URL}studelyx-logo.png`} width="92" height="92" alt="" fetchPriority="high" draggable={false}/></div>
        <span className="startup-orbit-point"/>
      </div>
      <h1 id={headingId} className="startup-wordmark">Studelyx<span>.</span></h1>
      <p className="startup-tagline">{c.tagline}</p>
      {error ? <section className="startup-error">
        <h2><AlertCircle size={20}/>{c.error}</h2><p>{c.errorHint}</p>
        <div className="startup-actions">{onRetry && <button type="button" className="startup-primary" disabled={resetting} onClick={onRetry}><RotateCw size={16}/>{c.retry}</button>}{onExportLogs && <button type="button" onClick={() => {try {onExportLogs()} catch (reason) {setActionError(String(reason))}}}><Download size={16}/>{c.logs}</button>}</div>
        <details><summary>{c.details}</summary><pre>{error.message}</pre></details>
        {onReset && <details className="startup-recovery"><summary>{c.recovery}</summary><p>{c.resetHint}</p><button type="button" className="startup-danger" disabled={resetting} onClick={() => void reset()}>{resetting ? c.working : c.reset}</button></details>}
        {actionError && <p role="alert">{actionError}</p>}
      </section> : <section className="startup-progress" aria-label={c.stages}>
        <p className="startup-status" role="status" aria-live="polite" aria-atomic="true"><span className="startup-pulse" aria-hidden="true"/>{status}<span className="startup-ellipsis" aria-hidden="true">…</span></p>
        <div className="startup-track" aria-hidden="true"><i/></div>
        <ol>{stages.map(stage => <li key={stage.key} data-stage={stage.key} data-state={stage.state}><span className="startup-step-icon" aria-hidden="true">{stage.state === 'done' ? <Check size={13}/> : <i/>}</span><span>{stage.label}<small>{stage.state === 'done' ? c.done : stage.state === 'loading' ? c.loading : c.waiting}</small></span></li>)}</ol>
        <div className="startup-delay">{slow && <><p>{c.slow}</p>{onRetry && <button type="button" onClick={onRetry}>{c.retry}<ArrowUpRight size={14}/></button>}</>}</div>
      </section>}
    </div>
    <footer className="startup-footer"><span>{c.footer}</span><span><i/>{c.focus}</span></footer>
  </main>
}
