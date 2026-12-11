import { Switch } from './Switch'
import { useEffect, useState } from 'react'
import { AuthProviderLogo } from './AuthProviderLogo'

type State = { supported: boolean; enabled: boolean; connected: boolean; reason: string }

export function DiscordPresenceCard({ enabled, privateMode, ru, onChange }: { enabled: boolean; privateMode: boolean; ru: boolean; onChange: (enabled: boolean) => Promise<unknown> }) {
  const api = window.studyFlowDesktop?.discordPresence
  const [state, setState] = useState<State>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { if (api) void api.status().then(setState).catch(() => undefined) }, [api, enabled, privateMode])
  const toggle = async (value: boolean) => {
    setBusy(true); setError('')
    try { await onChange(value); if (api) setState(await api.update({ enabled: value && !privateMode, details: ru ? 'Использует Studelyx' : 'Користується Studelyx', state: ru ? 'Учёба и планирование' : 'Навчання і планування' })) }
    catch(reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { setBusy(false) }
  }
  const description = !api
    ? (ru ? 'Работает только в Windows-приложении.' : 'Працює лише у Windows-застосунку.')
    : privateMode && enabled
      ? (ru ? 'Скрыто режимом призрака.' : 'Приховано режимом привида.')
      : state?.connected
        ? (ru ? 'Discord подключён — текущий раздел виден в профиле.' : 'Discord підключено — поточний розділ видно у профілі.')
        : enabled
          ? (ru ? 'Запусти настольный Discord — подключение появится автоматически при следующем переходе.' : 'Запусти настільний Discord — підключення з’явиться автоматично під час наступного переходу.')
          : (ru ? 'Выключено. Ничего не отправляется в Discord.' : 'Вимкнено. Нічого не надсилається у Discord.')
  return <div className="discord-presence-setting">
    <span><AuthProviderLogo provider="discord" size={20} /></span>
    <div><strong>{ru ? 'Показывать Studelyx в статусе Discord' : 'Показувати Studelyx у статусі Discord'}</strong><small>{ru ? 'В профиле Discord будет виден текущий раздел: учебники, расписание или домашние задания. Тексты заданий, оценки и ответы не передаются. Для работы нужны запущенные приложения Studelyx и Discord на Windows; вход через Discord не требуется.' : 'У профілі Discord буде видно поточний розділ: підручники, розклад або домашні завдання. Тексти завдань, оцінки та відповіді не передаються. Потрібні запущені застосунки Studelyx і Discord у Windows; вхід через Discord не потрібен.'}</small><small>{description}</small>{error&&<small role="alert">{error}</small>}</div>
    <Switch aria-label={ru?'Показывать активность Studelyx в Discord':'Показувати активність Studelyx у Discord'} checked={enabled} disabled={busy || !api} onChange={(event) => void toggle(event.target.checked)} />
  </div>
}
