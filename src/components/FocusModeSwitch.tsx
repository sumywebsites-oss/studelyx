import { Map, Target } from 'lucide-react'
import { useTranslation } from '../i18n'
import type { FocusPresentation } from '../services/focusStrategy'
import './FocusStrategy.css'

export function FocusModeSwitch({ value, disabled, onChange }: { value: FocusPresentation; disabled?: boolean; onChange: (mode: FocusPresentation) => void }) {
  const { language } = useTranslation(), ru = language === 'ru'
  return <div className="focus-mode-switch" role="group" aria-label={ru ? 'Режим Focus' : 'Режим Focus'}>
    <button disabled={disabled} aria-pressed={value === 'classic'} onClick={() => onChange('classic')}><Target size={16}/>{ru ? 'Обычный Focus' : 'Звичайний Focus'}</button>
    <button disabled={disabled} aria-pressed={value === 'strategy'} onClick={() => onChange('strategy')}><Map size={16}/>{ru ? 'Стратегия' : 'Стратегія'}</button>
  </div>
}
