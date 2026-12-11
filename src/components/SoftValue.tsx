import { useEffect, useRef } from 'react'
import './HomeworkFeedback.css'

/** Render the real value immediately; animate only changed digits, never interpolate fake counts. */
export function SoftValue({ value }: { value: string | number }) {
  const text = String(value), previous = useRef(text)
  const before = previous.current
  useEffect(() => { previous.current = text }, [text])
  return <span className="soft-value" data-value={text}>{Array.from(text).map((char, index) =>
    /[0-9]/.test(char)
      ? <span key={index + ':' + char} className={'soft-digit' + (before[index] !== char ? ' soft-digit-changed' : '')}>{char}</span>
      : <span key={index + ':separator'}>{char}</span>,
  )}</span>
}
