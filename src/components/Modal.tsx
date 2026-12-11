import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from '../i18n'
import { useAppStore } from '../store/useAppStore'
import { resolveAppFontFamily } from '../services/fonts'

interface ModalProps {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
  className?: string
}

const openModalStack: symbol[] = []

export function Modal({ open, title, onClose, children, wide, className = '' }: ModalProps) {
  const { t } = useTranslation()
  const fontFamily = useAppStore(state => state.fontFamily)
  const onCloseRef = useRef(onClose)
  const wasOpenRef = useRef(false)
  const cardRef = useRef<HTMLElement>(null)
  const titleId = useId()
  const reduceMotion = document.documentElement.dataset.reduceMotion === 'true'
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  // Play semantic sounds only when the actual open state changes. Callers often
  // pass an inline onClose callback; depending on that callback made this effect
  // restart on every render and caused an open/close sound loop in live views
  // such as the calendar clock.
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      window.dispatchEvent(new CustomEvent('studelyx:sound', { detail: { tone: 'open' } }))
    } else if (!open && wasOpenRef.current) {
      window.dispatchEvent(new CustomEvent('studelyx:sound', { detail: { tone: 'close' } }))
    }
    wasOpenRef.current = open
  }, [open])

  useEffect(() => {
    if (!open) return
    const token = Symbol('modal')
    const previousFocus = document.activeElement as HTMLElement | null
    openModalStack.push(token)
    const onKey = (event: KeyboardEvent) => {
      if (openModalStack.at(-1) !== token) return
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); onCloseRef.current() }
      if (event.key === 'Tab') {
        const nodes = [...(cardRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex="0"]') ?? [])].filter(node => {
          if (!node.getClientRects().length || node.tabIndex < 0 || getComputedStyle(node).visibility === 'hidden') return false
          // Closed details can still report rectangles for hidden descendants.
          // Keep their summary, but never trap focus on their hidden links.
          for (let parent=node.parentElement;parent&&parent!==cardRef.current;parent=parent.parentElement) {
            if(parent instanceof HTMLDetailsElement&&!parent.open&&!parent.querySelector(':scope > summary')?.contains(node))return false
          }
          return true
        })
        const first = nodes[0], last = nodes.at(-1)
        if (!first) { event.preventDefault(); cardRef.current?.focus(); return }
        if (event.shiftKey && (document.activeElement === first || !cardRef.current?.contains(document.activeElement))) { event.preventDefault(); last?.focus() }
        else if (!event.shiftKey && (document.activeElement === last || !cardRef.current?.contains(document.activeElement))) { event.preventDefault(); first.focus() }
      }
    }
    const frame = requestAnimationFrame(() => { if (openModalStack.at(-1) === token) cardRef.current?.querySelector<HTMLElement>('button')?.focus() })
    document.addEventListener('keydown', onKey)
    document.body.classList.add('modal-open')
    return () => {
      document.removeEventListener('keydown', onKey)
      cancelAnimationFrame(frame)
      const wasTop = openModalStack.at(-1) === token
      const index = openModalStack.indexOf(token)
      if (index >= 0) openModalStack.splice(index, 1)
      if (!openModalStack.length) document.body.classList.remove('modal-open')
      if (wasTop && previousFocus?.isConnected) previousFocus.focus()
    }
  }, [open])
  return createPortal(<AnimatePresence>
    {open && <motion.div
      className="modal-layer"
      role="presentation"
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : .16, ease: 'easeOut' }}
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <motion.section
        ref={cardRef}
        tabIndex={-1}
        className={`modal-card ${wide ? 'modal-wide' : ''} ${className}`}
        style={{ fontFamily: resolveAppFontFamily(fontFamily) }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={reduceMotion ? false : { opacity: 0, y: 14, scale: .985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: .99 }}
        transition={{ duration: reduceMotion ? 0 : .22, ease: [0.22, 1, 0.36, 1] }}
      >
        <header className="modal-header">
          <h2 id={titleId}>{title}</h2>
          <button className="icon-button" onClick={onClose} aria-label={t('common.close')}><X size={19} /></button>
        </header>
        {children}
      </motion.section>
    </motion.div>}
  </AnimatePresence>, document.body)
}
