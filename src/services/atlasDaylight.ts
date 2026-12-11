import { getPosition } from 'suncalc'
import type { FeatureCollection, LineString, Point, Polygon } from 'geojson'

const rad = Math.PI / 180
const wrap = (degrees: number) => ((degrees + 180) % 360 + 360) % 360 - 180

export function atlasDaylight(date: Date): FeatureCollection<Point | Polygon | LineString> {
  // At the north pole the solar azimuth gives the subsolar meridian.
  // At the equator 90° east of that meridian, azimuth is 270° + declination.
  // Both use direction rather than refraction-corrected altitude.
  const longitude = 180 - getPosition(date, 90, 0).azimuth
  const latitude = getPosition(date, 0, longitude + 90).azimuth - 270
  const features: FeatureCollection<Point | Polygon | LineString>['features'] = [{
    type: 'Feature', properties: { kind: 'sun' }, geometry: { type: 'Point', coordinates: [longitude, latitude] },
  }]

  // Sample in both longitude and great-circle angle. The second set resolves
  // the nearly vertical terminator at the equinox. Split at the date line and
  // solar meridians so every strip is a conventional GeoJSON polygon.
  const declination = (latitude || 1e-10) * rad
  const nightPole = declination > 0 ? -90 : 90
  const meridians = new Set<number>()
  for (let degrees = -180; degrees <= 180; degrees += 2) {
    meridians.add(degrees)
    const angle = degrees * rad
    const offset = Math.atan2(Math.sin(angle), -Math.sin(declination) * Math.cos(angle)) / rad
    meridians.add(wrap(longitude + offset))
  }
  const breaks = [...new Set([-180, 0, 180, wrap(longitude), wrap(longitude + 180)])].sort((a, b) => a - b)
  const samples = [...meridians].sort((a, b) => a - b)
  for (let i = 1; i < breaks.length; i++) {
    const left = breaks[i - 1], right = breaks[i]
    if (right - left < 1e-8) continue
    const edge = [left, ...samples.filter(x => x > left && x < right), right].map(x => [
      x, Math.atan(-Math.cos((x - longitude) * rad) / Math.tan(declination)) / rad,
    ])
    const kind = wrap((left + right) / 2 - longitude) < 0 ? 'dawn' : 'dusk'
    const ring = [...edge, [right, nightPole], [left, nightPole], edge[0]]
    if (nightPole < 0) ring.reverse()
    features.push(
      { type: 'Feature', properties: { kind: 'night' }, geometry: { type: 'Polygon', coordinates: [ring] } },
      { type: 'Feature', properties: { kind }, geometry: { type: 'LineString', coordinates: edge } },
    )
  }
  return { type: 'FeatureCollection', features }
}
