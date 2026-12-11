import { Activity, Radio, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { subscribeLiveActivity, type LiveActivityState } from '../services/liveActivity'
import './DesktopBackgroundCard.css'

export function LiveActivityCard({ ru }: { ru: boolean }) {
  const [state, setState] = useState<LiveActivityState>({ count: null, status: 'loading', updatedAt: 0 })
  const [retry, setRetry] = useState(0)
  useEffect(() => subscribeLiveActivity(setState), [retry])
  return <LiveActivityView ru={ru} state={state} onRetry={() => setRetry((value) => value + 1)} />
}

export function LiveActivityView({ ru, state, onRetry }: { ru: boolean; state: LiveActivityState; onRetry: () => void }) {
  const label = state.status === 'live' ? (ru ? 'Обновляется автоматически' : 'Оновлюється автоматично')
    : state.status === 'offline' ? (ru ? 'Нет сети · данные недоступны' : 'Немає мережі · дані недоступні')
    : state.status === 'error' ? (ru ? 'Нет доступа или ошибка подключения' : 'Немає доступу або помилка підключення')
    : (ru ? 'Подключение к серверу…' : 'Підключення до сервера…')
  return <section className="live-activity-card card" aria-label={ru ? 'Пользователи сейчас' : 'Користувачі зараз'}>
    <header><Activity size={21} /><div><h2>{ru ? 'Пользуются приложением сейчас' : 'Користуються застосунком зараз'}</h2><p>{ru ? 'Уникальные облачные аккаунты с активностью за последние 2 минуты' : 'Унікальні хмарні акаунти з активністю за останні 2 хвилини'}</p></div></header>
    <div className="live-activity-value"><strong aria-live="polite">{state.status === 'live' ? state.count ?? '—' : '—'}</strong><span className={'live-activity-status is-' + state.status}><Radio size={15} />{label}</span>{state.status === 'error' && <button type="button" className="secondary-button" onClick={onRetry}><RefreshCw size={15} />{ru ? 'Повторить' : 'Повторити'}</button>}</div>
    <p>{ru ? 'Приблизительный счётчик, включая работу в фоне. Гости и офлайн-профили не учитываются. Имена и скрытые статусы не показываются. После закрытия приложения аккаунт исчезнет из числа в течение 2 минут.' : 'Приблизний лічильник, включно з роботою у фоні. Гості й офлайн-профілі не враховуються. Імена та приховані статуси не показуються. Після закриття застосунку акаунт зникне з числа протягом 2 хвилин.'}</p>
    {state.updatedAt > 0 && <small>{ru ? 'Получено с сервера: ' : 'Отримано із сервера: '}{new Date(state.updatedAt).toLocaleTimeString(ru ? 'ru-RU' : 'uk-UA')}</small>}
  </section>
}
