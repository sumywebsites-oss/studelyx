import type { MouseEvent as ReactMouseEvent } from 'react'
import type { ThemeMode } from '../types'
import {setWeatherPreferences} from './weatherPreferences'

interface ViewTransitionHandle {
  ready: Promise<void>
}

interface ViewTransitionDocument {
  startViewTransition?: (update: () => void) => ViewTransitionHandle
}

function resolvedTheme(theme: ThemeMode) {
  return theme === 'system'
    ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
    : theme
}

export function changeThemeWithCircle(
  next: ThemeMode,
  setTheme: (theme: ThemeMode) => void,
  event?: ReactMouseEvent<HTMLElement> | MouseEvent,
) {
  // An explicit manual selection takes priority over the optional solar schedule.
  setWeatherPreferences({solarTheme:false})
  const root = document.documentElement
  const viewDocument = document as unknown as ViewTransitionDocument
  const reduceMotion = root.dataset.reduceMotion === 'true' || matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!viewDocument.startViewTransition || reduceMotion) {
    setTheme(next)
    return
  }

  const x = event?.clientX ?? window.innerWidth / 2
  const y = event?.clientY ?? window.innerHeight / 2
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  const transition = viewDocument.startViewTransition(() => {
    const resolved = resolvedTheme(next)
    root.dataset.theme = resolved
    root.style.colorScheme = resolved
    setTheme(next)
  })

  void transition.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 520, easing: 'cubic-bezier(.22, 1, .36, 1)', pseudoElement: '::view-transition-new(root)' } as KeyframeAnimationOptions & { pseudoElement: string },
    )
  }).catch(() => undefined)
}
