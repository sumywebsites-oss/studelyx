import { Monitor } from 'lucide-react'
import { HOSTED_WEB, explainDesktopFeature } from '../services/hostedWeb'
import { useAppStore } from '../store/useAppStore'

export function HostedWebFeature({ feature = 'overview' }: { feature?: string }) {
  const language = useAppStore(state => state.language)
  if (!HOSTED_WEB) return null
  return <button type="button" className="secondary-button hosted-web-feature" onClick={() => explainDesktopFeature(feature)}><Monitor size={17}/>{language==='ru'?'Что доступно в Windows':language==='uk'?'Що доступно у Windows':'Explore Windows features'}</button>
}

export function HostedServiceNotice() {
  const language = useAppStore(state => state.language)
  return <section className="page-panel" style={{padding:32,display:'grid',gap:20}}>
    <h1>{language==='ru'?'Веб-версия · локальный профиль':language==='uk'?'Вебверсія · локальний профіль':'Web edition · local profile'}</h1>
    <p>{language==='ru'?'Облачный вход, синхронизация и подключение сервисов на этом домене пока не настроены. Расписание, свои PDF, задания и редактор работают в браузере. Данные Windows автоматически сюда не переносятся.':language==='uk'?'Хмарний вхід, синхронізація та підключення сервісів на цьому домені поки не налаштовані. Розклад, власні PDF, завдання й редактор працюють у браузері. Дані Windows автоматично сюди не переносяться.':'Cloud sign-in, syncing and connected services are not configured on this domain yet. Your timetable, imported PDFs, tasks and editor run in this browser. Windows data is not transferred automatically.'}</p>
    <HostedWebFeature/>
  </section>
}
