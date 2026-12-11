import {useEffect, useRef, type ReactNode} from 'react'
import type {ScrollEffect} from '../types'

export function ScrollCatalog({className, effect, label, children}: {
  className: string
  effect?: ScrollEffect
  label: string
  children: ReactNode
}) {
  const grid = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = grid.current
    if (effect !== 'reveal' || !element || !window.IntersectionObserver) return
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.setAttribute('data-scroll-entered', '')
        observer.unobserve(entry.target)
      }
    })
    for (const item of element.children) observer.observe(item)
    const changes = new MutationObserver(records => {
      for (const record of records) {
        for (const item of record.removedNodes) if (item instanceof Element) observer.unobserve(item)
        for (const item of record.addedNodes) if (item instanceof Element) observer.observe(item)
      }
    })
    changes.observe(element, {childList:true})
    return () => {
      changes.disconnect()
      observer.disconnect()
      for (const item of element.children) item.removeAttribute('data-scroll-entered')
    }
  }, [effect])
  const scrollable = effect === 'snap' || effect === 'horizontal'
  return <div ref={grid} className={className} data-scroll-catalog="" tabIndex={scrollable ? 0 : undefined}
    role={scrollable ? 'region' : undefined} aria-label={scrollable ? label : undefined}>{children}</div>
}
