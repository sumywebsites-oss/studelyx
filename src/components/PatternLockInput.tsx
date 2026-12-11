import { RotateCcw } from 'lucide-react'
import { useRef } from 'react'

export function PatternLockInput({ value, onChange, disabled, language = 'uk' }: {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  language?: 'uk' | 'ru'
}) {
  const drawingRef = useRef(false)
  const add = (point: number) => {
    const token = String(point)
    if (!disabled && !value.includes(token)) onChange(`${value}${token}`)
  }
  return <div className="pattern-lock-input">
    <div
      className="pattern-grid"
      role="group"
      aria-label={language === 'ru' ? 'Графический ключ' : 'Графічний ключ'}
      onPointerMove={(event) => {
        if (!drawingRef.current || disabled) return
        const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-pattern-point]')
        if (target) add(Number(target.dataset.patternPoint))
      }}
      onPointerUp={() => { drawingRef.current = false }}
      onPointerCancel={() => { drawingRef.current = false }}
      onPointerLeave={(event) => { if (event.buttons === 0) drawingRef.current = false }}
    >
      {Array.from({ length: 9 }, (_, index) => index + 1).map((point) => {
        const order = value.indexOf(String(point))
        return <button
          type="button"
          disabled={disabled}
          data-pattern-point={point}
          className={order >= 0 ? 'selected' : ''}
          onPointerDown={(event) => { drawingRef.current = true; add(point); event.preventDefault() }}
          onClick={() => add(point)}
          key={point}
          aria-label={`${point}`}
        ><i>{order >= 0 ? order + 1 : ''}</i></button>
      })}
    </div>
    <button type="button" className="pattern-clear" disabled={disabled || !value} onClick={() => onChange('')}><RotateCcw size={14} />{language === 'ru' ? 'Сбросить рисунок' : 'Скинути рисунок'}</button>
  </div>
}
