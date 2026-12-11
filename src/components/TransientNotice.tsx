import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Info, X } from 'lucide-react'
import type { Language } from '../types'
import './TransientNotice.css'

type Notice = { text: string; id: number } | null
export function useTransientNotice() {
  const [notice, setNotice] = useState<Notice>(null)
  const serial = useRef(0)
  const show = useCallback((text: string) => setNotice(text ? { text, id: ++serial.current } : null), [])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 5000)
    return () => window.clearTimeout(timer)
  }, [notice])
  return [notice, show] as const
}
export function TransientNotice({ value, onDismiss, language }: { value: Notice; onDismiss: () => void; language: Language }) {
  if (!value) return null
  return createPortal(<div className="transient-notice" role="status" key={value.id}><Info size={18}/><span>{value.text}</span><button type="button" onClick={onDismiss} aria-label={language === 'ru' ? 'Закрыть сообщение' : 'Закрити повідомлення'}><X size={17}/></button></div>, document.body)
}
