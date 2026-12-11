import { useEffect, useState, type FocusEvent, type KeyboardEvent } from 'react'
import { Clock } from 'lucide-react'

interface TimeInputProps {
  value: string
  onChange: (value: string) => void
  ariaLabel?: string
  className?: string
}

export function TimeInput({ value, onChange, ariaLabel, className = '' }: TimeInputProps) {
  const [displayValue, setDisplayValue] = useState(value || '00:00')

  useEffect(() => {
    setDisplayValue(value || '00:00')
  }, [value])

  const formatAndSave = (raw: string) => {
    const cleaned = raw.replace(/[^\d:]/g, '')
    const parts = cleaned.split(':')
    let hours = 0
    let minutes = 0

    if (parts.length >= 2) {
      hours = Math.min(23, Math.max(0, parseInt(parts[0] || '0', 10)))
      minutes = Math.min(59, Math.max(0, parseInt(parts[1] || '0', 10)))
    } else if (cleaned.length === 4) {
      hours = Math.min(23, Math.max(0, parseInt(cleaned.slice(0, 2), 10)))
      minutes = Math.min(59, Math.max(0, parseInt(cleaned.slice(2, 4), 10)))
    } else if (cleaned.length === 3) {
      hours = Math.min(23, Math.max(0, parseInt(cleaned.slice(0, 1), 10)))
      minutes = Math.min(59, Math.max(0, parseInt(cleaned.slice(1, 3), 10)))
    } else {
      hours = Math.min(23, Math.max(0, parseInt(cleaned || '0', 10)))
    }

    const formatted = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
    setDisplayValue(formatted)
    if (formatted !== value) {
      onChange(formatted)
    }
  }

  const handleBlur = (e: FocusEvent<HTMLInputElement>) => {
    formatAndSave(e.target.value)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur()
    }
  }

  return (
    <div className={`comfortable-time-input ${className}`}>
      <input
        type="text"
        inputMode="numeric"
        value={displayValue}
        aria-label={ariaLabel}
        onChange={(e) => setDisplayValue(e.target.value)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        placeholder="00:00"
        maxLength={5}
      />
      <Clock size={14} className="time-icon" />
    </div>
  )
}
