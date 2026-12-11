import { useEffect, useRef, type ReactNode } from 'react'
import './ScheduleControls.css'

export function ScheduleActionsMenu({ label, children }: { label: ReactNode; children: ReactNode }) {
  const root = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const outside = (event: PointerEvent) => { if (root.current && !root.current.contains(event.target as Node)) root.current.open = false }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [])
  return <details ref={root} className="schedule-actions-menu" onClick={event => {
    if ((event.target as HTMLElement).closest('.schedule-actions-popover button')) root.current!.open = false
  }} onKeyDown={event => {
    if (event.key === 'Escape' && root.current?.open) { event.preventDefault(); event.stopPropagation(); root.current.open = false; root.current.querySelector('summary')?.focus() }
  }}><summary>{label}</summary>{children}</details>
}
