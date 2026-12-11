import { useEffect, useState } from 'react'

export function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const update = () => setNow(new Date())
    const delay = 1_000 - (Date.now() % 1_000)
    let interval: number | undefined
    const timeout = window.setTimeout(() => {
      update()
      interval = window.setInterval(update, 1_000)
    }, delay)
    // Chromium can throttle hidden windows. Refresh immediately on the desktop
    // pulse/resume and when returning to the page, instead of showing stale time.
    window.addEventListener('studelyx:background-tick', update)
    window.addEventListener('studelyx:desktop-visibility', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearTimeout(timeout)
      if (interval) window.clearInterval(interval)
      window.removeEventListener('studelyx:background-tick', update)
      window.removeEventListener('studelyx:desktop-visibility', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return now
}
