import { Switch } from './Switch'
import { BellOff, ChevronDown, EyeOff, Ghost, Shield, UserRoundX } from 'lucide-react'
import { useId, useState } from 'react'
import { defaultGhostMode } from '../services/ghostMode'
import type { User } from '../types'
import './SocialPrivacy.css'

export function GhostModeFields({ user, ru }: { user: User; ru: boolean }) {
  const [value, setValue] = useState({ ...defaultGhostMode, ...user.ghostMode })
  const [expanded, setExpanded] = useState(false)
  const panelId = useId()
  const fields = [
    ['hideStatus', EyeOff, ru ? 'Скрывать статус и время посещения' : 'Приховувати статус і час відвідування'],
    ['hideStatistics', Shield, ru ? 'Скрывать учебную статистику' : 'Приховувати навчальну статистику'],
    ['hideProfile', Ghost, ru ? 'Скрывать профиль и поиск по имени' : 'Приховувати профіль і пошук за ім’ям'],
    ['blockRequests', UserRoundX, ru ? 'Не принимать новые запросы в друзья' : 'Не приймати нові запити у друзі'],
    ['hideNotificationText', BellOff, ru ? 'Скрывать содержание всплывающих уведомлений' : 'Приховувати зміст спливних сповіщень'],
  ] as const
  return <fieldset className="ghost-mode-fields">
    <legend className="sr-only">{ru ? 'Режим призрака' : 'Режим привида'}</legend>
    <div className="ghost-mode-heading"><button type="button" aria-expanded={expanded} aria-controls={panelId} onClick={() => setExpanded(!expanded)}><Ghost size={19} /><strong>{ru ? 'Режим призрака' : 'Режим привида'}</strong><span>{fields.filter(([key]) => value[key]).length}/{fields.length}</span><ChevronDown size={17} className={expanded ? 'expanded' : ''} /></button><label><span className="sr-only">{ru ? 'Включить режим призрака' : 'Увімкнути режим привида'}</span><Switch name="ghost-enabled"  checked={value.enabled} onChange={e => setValue({ ...value, enabled: e.target.checked })} /></label></div>
    <div className="ghost-mode-options" id={panelId} hidden={!expanded}>
      <p>{ru ? 'Выбери, что скрывать. После выключения вернутся обычные настройки ниже. Режим не делает тебя анонимным для сервера и не отменяет модерацию социальных публикаций.' : 'Обери, що приховувати. Після вимкнення повернуться звичайні налаштування нижче. Режим не робить тебе анонімним для сервера й не скасовує модерацію соціальних публікацій.'}</p>
      {fields.map(([key, Icon, title]) => <label key={key}><Icon size={17} /><span>{title}</span><Switch name={'ghost-' + key} checked={value[key]} onChange={e => setValue({ ...value, [key]: e.target.checked })} /></label>)}
    </div>
  </fieldset>
}
