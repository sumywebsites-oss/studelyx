import { Sun } from 'lucide-react'
import type { RotationSpeed } from '../services/atlasRotation'

const words = {
  uk: { light: 'День і ніч', rotation: 'Обертання', off: 'Вимкнено', slow: 'Повільно', normal: 'Звичайно', reduced: 'Обертання призупинено в режимі зменшеного руху', sun: 'Сонце в зеніті', dawn: 'Схід Сонця', dusk: 'Захід Сонця', night: 'Ніч' },
  ru: { light: 'День и ночь', rotation: 'Вращение', off: 'Выключено', slow: 'Медленно', normal: 'Обычно', reduced: 'Вращение приостановлено в режиме уменьшенного движения', sun: 'Солнце в зените', dawn: 'Восход', dusk: 'Закат', night: 'Ночь' },
  en: { light: 'Day and night', rotation: 'Rotation', off: 'Off', slow: 'Slow', normal: 'Normal', reduced: 'Rotation paused for reduced motion', sun: 'Sun overhead', dawn: 'Sunrise', dusk: 'Sunset', night: 'Night' },
}

type Lang = keyof typeof words
export function AtlasSkyControls({ lang, globe, daylight, speed, reduced, toggle, setSpeed }: {
  lang: Lang; globe: boolean; daylight: boolean; speed: RotationSpeed; reduced: boolean
  toggle: () => void; setSpeed: (speed: RotationSpeed) => void
}) {
  const t = words[lang]
  return <div className="atlas-sky-controls">
    <button type="button" className="secondary-button" aria-pressed={daylight} onClick={toggle}><Sun size={15} />{t.light}</button>
    {globe && <label>{t.rotation} <select value={reduced ? 'off' : speed} disabled={reduced} onChange={event => setSpeed(event.target.value as RotationSpeed)}>
      <option value="off">{t.off}</option><option value="slow">{t.slow}</option><option value="normal">{t.normal}</option>
    </select></label>}
    {globe && reduced && <small>{t.reduced}</small>}
  </div>
}

export function DaylightLegend({ lang, updated }: { lang: Lang; updated: Date }) {
  const t = words[lang]
  return <div className="atlas-daylight-legend" role="group" aria-label={t.light}>
    {(['sun', 'dawn', 'dusk', 'night'] as const).map(kind => <span key={kind}><i className={'atlas-key-' + kind} />{t[kind]}</span>)}
    <time dateTime={updated.toISOString()}>{updated.toISOString().slice(11, 16)} UTC</time>
  </div>
}
