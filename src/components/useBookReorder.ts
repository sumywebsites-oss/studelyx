import { useEffect, useRef, useState, type PointerEvent } from 'react'

export function useBookReorder(onMove: (from: string, to: string) => void, profileId: string) {
  const [dragging, setDragging] = useState(''), [over, setOver] = useState('')
  const session = useRef<{ id: string; target: string; x: number; y: number; pointer: number; active: boolean; timer: number; element: HTMLElement } | null>(null)
  const blockedUntil = useRef(0), moveRef = useRef(onMove)
  useEffect(() => { moveRef.current = onMove }, [onMove])
  useEffect(() => {
    setDragging(''); setOver('')
    const finish = (commit: boolean) => {
      const s = session.current; if (!s) return
      window.clearTimeout(s.timer); session.current = null
      if (s.element.hasPointerCapture(s.pointer)) s.element.releasePointerCapture(s.pointer)
      if (s.active) { blockedUntil.current = performance.now() + 500; if (commit && s.target !== s.id) moveRef.current(s.id, s.target) }
      setDragging(''); setOver('')
    }
    const move = (e: globalThis.PointerEvent) => {
      const s = session.current; if (!s || e.pointerId !== s.pointer) return
      if (!s.active) { if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10) finish(false); return }
      e.preventDefault()
      const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-book-id]')?.dataset.bookId
      s.target = target || s.id; setOver(s.target)
      if (e.clientY < 80 || e.clientY > window.innerHeight - 80) {
        let scroll: HTMLElement | null = s.element.parentElement
        while (scroll && !(scroll.scrollHeight > scroll.clientHeight && /auto|scroll/.test(getComputedStyle(scroll).overflowY))) scroll = scroll.parentElement
        ;(scroll ?? window).scrollBy({ top: e.clientY < 80 ? -24 : 24 })
      }
    }
    const up = (e: globalThis.PointerEvent) => { if (e.pointerId === session.current?.pointer) finish(true) }
    const cancel = () => finish(false)
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') finish(false) }
    window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel); window.addEventListener('blur', cancel); window.addEventListener('keydown', key)
    return () => { if (session.current) { window.clearTimeout(session.current.timer); if(session.current.element.hasPointerCapture(session.current.pointer)) session.current.element.releasePointerCapture(session.current.pointer) }; session.current = null; blockedUntil.current = 0; window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); window.removeEventListener('blur', cancel); window.removeEventListener('keydown', key) }
  }, [profileId])
  const start = (id: string, e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || session.current) return
    const target = e.target as HTMLElement
    if (target.closest('.book-card-actions') || target.closest('.is-rotatable')) return
    const s = { id, target: id, x: e.clientX, y: e.clientY, pointer: e.pointerId, active: false, timer: 0, element: e.currentTarget }
    s.timer = window.setTimeout(() => { s.active = true; try { s.element.setPointerCapture(s.pointer) } catch { /* Synthetic pointers have no capture. */ }; setDragging(id); setOver(id); blockedUntil.current = Infinity }, 400)
    session.current = s
  }
  return { dragging, over, start, blockClick: () => performance.now() < blockedUntil.current }
}
