import { useEffect, useState, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'
import type { GeoJSONSource, Map as AtlasMap, LayerSpecification } from 'maplibre-gl'
import { atlasDaylight } from '../services/atlasDaylight'
import { rotateAtlas, type RotationSpeed } from '../services/atlasRotation'

const motionQuery = '(prefers-reduced-motion: reduce)'
function prefersStillness() {
  return matchMedia(motionQuery).matches || document.documentElement.dataset.reduceMotion === 'true'
}
function subscribeMotion(change: () => void) {
  const preference = matchMedia(motionQuery)
  preference.addEventListener('change', change)
  const observer = new MutationObserver(change)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-reduce-motion'] })
  return () => { observer.disconnect(); preference.removeEventListener('change', change) }
}
export const useAtlasReducedMotion = () => useSyncExternalStore(subscribeMotion, prefersStillness)

export const daylightLayers: LayerSpecification[] = [
  { id: 'night', source: 'daylight', type: 'fill', filter: ['==', ['get', 'kind'], 'night'], layout: { visibility: 'none' }, paint: { 'fill-color': '#0a1034', 'fill-opacity': 0.65, 'fill-antialias': false } },
  { id: 'terminator', source: 'daylight', type: 'line', filter: ['==', ['geometry-type'], 'LineString'], layout: { visibility: 'none' }, paint: { 'line-color': ['match', ['get', 'kind'], 'dawn', '#ffd47a', '#ed9edf'], 'line-width': 2 } },
  { id: 'sun', source: 'daylight', type: 'circle', filter: ['==', ['get', 'kind'], 'sun'], layout: { visibility: 'none' }, paint: { 'circle-radius': 7, 'circle-color': '#ffcb50', 'circle-stroke-color': '#fff6c5', 'circle-stroke-width': 2 } },
]

export function useAtlasSky(mapRef: RefObject<AtlasMap | null>, ready: number, daylight: boolean, speed: RotationSpeed) {
  const [updated, setUpdated] = useState<Date | null>(null)
  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map) return
    for (const layer of daylightLayers) map.setLayoutProperty(layer.id, 'visibility', daylight ? 'visible' : 'none')
    map.setLayoutProperty('daylight-land', 'visibility', daylight ? 'visible' : 'none')
    map.setPaintProperty('ocean', 'background-color', daylight ? '#275674' : '#071827')
    if (!daylight) return
    let timer = 0
    const refresh = () => {
      clearTimeout(timer)
      if (document.hidden || mapRef.current !== map) return
      const now = new Date()
      const source = map.getSource('daylight') as GeoJSONSource | undefined
      if (source) {
        void source.setData(atlasDaylight(now))
        setUpdated(now)
      }
      timer = window.setTimeout(refresh, 60000 - now.getTime() % 60000)
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [mapRef, ready, daylight])
  useEffect(() => {
    if (ready && mapRef.current && speed !== 'off') return rotateAtlas(mapRef.current, speed)
  }, [mapRef, ready, speed])
  return updated
}
