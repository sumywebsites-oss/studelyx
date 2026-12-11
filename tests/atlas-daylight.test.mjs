import assert from 'node:assert/strict'
import test from 'node:test'
import { getPosition } from 'suncalc'
import { atlasDaylight } from '../src/services/atlasDaylight.ts'

function inside(ring, x, y) {
  let result = false
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = ring[i - 1], [c, d] = ring[i]
    if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) result = !result
  }
  return result
}

for (const time of ['2026-03-20T14:46Z', '2026-06-21T00:03Z', '2026-09-23T00:05Z', '2026-12-21T12:00Z']) {
  test('Night coverage, terminators and subsolar point at ' + time, () => {
    const date = new Date(time)
    const { features } = atlasDaylight(date)
    const [sunLng, sunLat] = features[0].geometry.coordinates
    assert.ok(getPosition(date, sunLat, sunLng).altitude > 89.9)
    const rings = features.filter(f => f.properties.kind === 'night').map(f => f.geometry.coordinates[0])
    for (const lng of [-179.99, -150, -90, -35, 0.5, 45, 89.5, 145, 179.99]) {
      for (let lat = -89; lat <= 89; lat += 2) {
        const { altitude } = getPosition(date, lat, lng)
        if (Math.abs(altitude) < 1) continue // apparent refraction at the geometric horizon
        assert.equal(rings.some(r => inside(r, lng, lat)), altitude < 0, [lng, lat].join(','))
      }
    }
    for (const edge of features.filter(f => f.geometry.type === 'LineString')) {
      const [lng, lat] = edge.geometry.coordinates[Math.floor(edge.geometry.coordinates.length / 2)]
      assert.ok(Math.abs(getPosition(date, lat, lng).altitude) < 1)
      // The daylight side is east of the sunrise line and west of sunset.
      const east = getPosition(date, lat, lng + 0.1).altitude
      const west = getPosition(date, lat, lng - 0.1).altitude
      assert.equal(east > west, edge.properties.kind === 'dawn')
    }
  })
}
