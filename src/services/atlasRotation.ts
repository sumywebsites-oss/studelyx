import type { Map as AtlasMap } from 'maplibre-gl'

export type RotationSpeed = 'off' | 'slow' | 'normal'

// One animation loop per visible globe. User gestures own the camera until
// the final pointer is released and the four-second idle period expires.
export function rotateAtlas(map: AtlasMap, speed: Exclude<RotationSpeed, 'off'>) {
  const surface = map.getContainer()
  const pointers = new Set<number>()
  const controller = new AbortController()
  const events = { signal: controller.signal, capture: true, passive: true }
  let visible = false
  let frame = 0
  let timer = 0
  let previous = 0
  let resumeAt = 0
  const canSpin = () => visible && !document.hidden && pointers.size === 0
  const stop = () => {
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    previous = 0
  }
  const tick = (now: number) => {
    if (!canSpin()) return
    if (map.isMoving()) { pause(); return }
    if (!previous) previous = now
    const elapsed = now - previous
    // Cap camera updates at 30 Hz and skip time spent asleep or under load.
    if (elapsed >= 1000 / 30) {
      const center = map.getCenter()
      const distance = Math.min(elapsed, 100) / 1000 * (speed === 'slow' ? 2 : 5)
      map.setCenter([center.lng + distance, center.lat])
      previous = now
    }
    frame = requestAnimationFrame(tick)
  }
  function schedule() {
    stop()
    if (!canSpin()) return
    const delay = resumeAt - performance.now()
    if (delay > 0) timer = window.setTimeout(schedule, Math.ceil(delay))
    else frame = requestAnimationFrame(tick)
  }
  function pause() {
    resumeAt = performance.now() + 4000
    schedule()
  }
  surface.addEventListener('pointerdown', event => { pointers.add(event.pointerId); pause() }, events)
  const release = (event: PointerEvent) => { if (pointers.delete(event.pointerId)) pause() }
  window.addEventListener('pointerup', release, events)
  window.addEventListener('pointercancel', release, events)
  surface.addEventListener('wheel', pause, events)
  surface.addEventListener('keydown', pause, events)
  window.addEventListener('blur', () => { pointers.clear(); pause() }, events)
  document.addEventListener('visibilitychange', () => { pointers.clear(); schedule() }, events)
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule() })
  observer.observe(surface)
  return () => { controller.abort(); observer.disconnect(); stop() }
}
