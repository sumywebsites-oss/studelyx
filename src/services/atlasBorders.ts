import type { Feature, MultiPolygon, Polygon } from 'geojson'

export type RawAtlasFeature = Feature<Polygon | MultiPolygon, { name?: string }>

function isCrimeaPolygon(polygon: number[][][]) {
  const points = polygon.flat()
  if (!points.length) return false
  const longitudes = points.map((point) => point[0])
  const latitudes = points.map((point) => point[1])
  const bounds = {
    west: Math.min(...longitudes), east: Math.max(...longitudes),
    south: Math.min(...latitudes), north: Math.max(...latitudes),
  }
  return bounds.west >= 31 && bounds.east <= 38 && bounds.south >= 43.5 && bounds.north <= 47
}

/**
 * Natural Earth ships Crimea as a detached polygon of feature 643. The atlas
 * follows Ukraine's internationally recognised borders, so that polygon must
 * use Ukraine's ISO code for fill, labels and pointer selection too.
 */
export function withRecognizedUkraineBorders(features: RawAtlasFeature[]): RawAtlasFeature[] {
  const russia = features.find((feature) => String(feature.id) === '643')
  const ukraine = features.find((feature) => String(feature.id) === '804')
  if (!russia || !ukraine || russia.geometry.type !== 'MultiPolygon') return features
  const russiaCoordinates: MultiPolygon['coordinates'] = russia.geometry.coordinates
  const crimea = russiaCoordinates.find(isCrimeaPolygon)
  if (!crimea) return features
  return features.map((feature) => {
    if (feature === russia) {
      const geometry: MultiPolygon = { type: 'MultiPolygon', coordinates: russiaCoordinates.filter((polygon) => polygon !== crimea) }
      return { ...feature, geometry }
    }
    if (feature === ukraine) {
      let baseCoordinates: MultiPolygon['coordinates']
      if (ukraine.geometry.type === 'Polygon') baseCoordinates = [ukraine.geometry.coordinates]
      else baseCoordinates = ukraine.geometry.coordinates
      const coordinates: MultiPolygon['coordinates'] = [...baseCoordinates, crimea]
      const geometry: MultiPolygon = { type: 'MultiPolygon', coordinates }
      return { ...feature, geometry }
    }
    return feature
  })
}
