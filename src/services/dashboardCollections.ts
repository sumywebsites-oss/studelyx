import type { DashboardCanvasSettings, DashboardCollection, DashboardItemId, DashboardPlacement } from '../types'
import { DASHBOARD_ACTIVE_ITEMS, DASHBOARD_COLUMNS, DASHBOARD_MIN_HEIGHT, DASHBOARD_MAX_HEIGHT, safeDashboardPlacement } from './dashboardLayout.ts'
import {normalizeStackOptions} from './dashboardStack.ts'
import {normalizeContainerOptions} from './dashboardContainer.ts'
import {normalizeDashboardItemStyle} from './dashboardItemStyle.ts'
export const packedCollection = (kind:DashboardCollection['kind']|undefined) => !!kind && kind !== 'group'

type Placements = Partial<Record<DashboardItemId, DashboardPlacement>>
const round = (n: number) => Math.round(n * 10000) / 10000

/** A bounded flat tree: no cycles, duplicate membership, retired cards or scripts
 * in names. Older layout documents need no data migration. */
export function normalizeDashboardCollections(value: unknown): DashboardCollection[] {
  if (!Array.isArray(value)) return []
  const ids = new Set<string>(), used = new Set<DashboardItemId>(), result: DashboardCollection[] = []
  for (const raw of value.slice(0, 10)) {
    if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !/^[\w-]{1,80}$/.test(raw.id) || ids.has(raw.id) || !['group', 'stack', 'container', 'dynamic'].includes(raw.kind) || !Array.isArray(raw.items)) continue
    const items = [...new Set<DashboardItemId>(raw.items.filter((id: DashboardItemId) => DASHBOARD_ACTIVE_ITEMS.includes(id) && !used.has(id)))]
    if (items.length < 2) continue
    const origins: Placements = {}
    if (packedCollection(raw.kind)) for (const id of items) {
      const p = raw.origins?.[id]
      if (p && [p.x, p.y, p.w, p.h].every(Number.isFinite) && p.w > 0 && p.h > 0) origins[id] = safeDashboardPlacement(id, p)
    }
    // Preserve spaces while typing a multi-word name; the field trims on blur.
    result.push({ id: raw.id, kind: raw.kind, name: typeof raw.name === 'string' ? [...raw.name].filter(char=>char.charCodeAt(0)>=32).join('').slice(0, 60) : '', items, ...(raw.style?{style:normalizeDashboardItemStyle(raw.style)}:{}),
      ...(raw.background&&/^#[\da-f]{6}$/i.test(raw.background.color)?{background:{color:raw.background.color,opacity:typeof raw.background.opacity==='number'&&Number.isFinite(raw.background.opacity)?Math.min(100,Math.max(0,raw.background.opacity)):100}}:{}),
      ...(raw.kind === 'container' ? {container:normalizeContainerOptions(raw.container)} : {}),
      ...(packedCollection(raw.kind) ? { activeItem: items.includes(raw.activeItem) ? raw.activeItem : items[0], stack:normalizeStackOptions(raw.kind==='dynamic'?{...raw.stack,mode:'smart'}:raw.stack), origins, originAnchor: raw.originAnchor && [raw.originAnchor.x,raw.originAnchor.y,raw.originAnchor.w,raw.originAnchor.h].every(Number.isFinite) ? safeDashboardPlacement(items[0],raw.originAnchor) : origins[items[0]] } : {}) })
    ids.add(raw.id); items.forEach(id => used.add(id))
  }
  return result
}

export const dashboardCollectionFor = (canvas: DashboardCanvasSettings, id: DashboardItemId) => canvas.collections?.find(c => c.items.includes(id))
export function dashboardUnitMembers(id: DashboardItemId, ids: DashboardItemId[], canvas: DashboardCanvasSettings) {
  const collection = dashboardCollectionFor(canvas,id)
  if (!collection) return [id]
  const visible = collection.items.filter(item => ids.includes(item))
  return visible.length ? visible : collection.items
}
export function dashboardSurfaceItems(ids: DashboardItemId[], canvas: DashboardCanvasSettings) {
  return ids.filter(id => { const c = dashboardCollectionFor(canvas, id); return !packedCollection(c?.kind) || c.items.find(member => ids.includes(member)) === id })
}
export function dashboardBounds(ids: DashboardItemId[], placements: Placements): DashboardPlacement {
  const boxes = ids.map(id => safeDashboardPlacement(id, placements[id]))
  if (!boxes.length) return { x: 0, y: 0, w: 2, h: 1 }
  const x = Math.min(...boxes.map(p => p.x)), y = Math.min(...boxes.map(p => p.y))
  return { x, y, w: round(Math.max(...boxes.map(p => p.x + p.w)) - x), h: round(Math.max(...boxes.map(p => p.y + p.h)) - y) }
}
export function dashboardUnitLocked(id: DashboardItemId, canvas: DashboardCanvasSettings) {
  const group=dashboardCollectionFor(canvas,id)
  return !!group?.style?.locked || (group?.items ?? [id]).some(item => canvas.styles[item]?.locked)
}
export function dashboardUnitMinimum(id: DashboardItemId, ids: DashboardItemId[], placements: Placements, canvas: DashboardCanvasSettings) {
  const members = dashboardUnitMembers(id, ids, canvas), bounds = dashboardBounds(members, placements), stack = packedCollection(dashboardCollectionFor(canvas, id)?.kind)
  return stack ? { w: 3, h: Math.max(...members.map(item => DASHBOARD_MIN_HEIGHT[item])) + 1 }
    : { w: Math.max(...members.map(item => 2 * bounds.w / safeDashboardPlacement(item, placements[item]).w)), h: Math.max(...members.map(item => DASHBOARD_MIN_HEIGHT[item] * bounds.h / safeDashboardPlacement(item, placements[item]).h)) }
}
export function dashboardUnitMaximum(id:DashboardItemId,ids:DashboardItemId[],placements:Placements,canvas:DashboardCanvasSettings){
  const members=dashboardUnitMembers(id,ids,canvas),box=dashboardBounds(members,placements)
  return {w:DASHBOARD_COLUMNS,h:packedCollection(dashboardCollectionFor(canvas,id)?.kind)?Math.min(...members.map(item=>DASHBOARD_MAX_HEIGHT[item])):Math.min(...members.map(item=>DASHBOARD_MAX_HEIGHT[item]*box.h/safeDashboardPlacement(item,placements[item]).h))}
}

/** Move/resize a group as a single rectangle. Members keep their relative layout
 * and minimum readable sizes; a stack shares the same outer rectangle. */
export function transformDashboardUnit(id: DashboardItemId, ids: DashboardItemId[], placements: Placements, canvas: DashboardCanvasSettings, change: Partial<DashboardPlacement>) {
  if (dashboardUnitLocked(id, canvas)) return { ...placements }
  const members = dashboardUnitMembers(id, ids, canvas), box = dashboardBounds(members, placements), minimum = dashboardUnitMinimum(id, ids, placements, canvas)
  const finite = (n: number | undefined, fallback: number) => Number.isFinite(n) ? n! : fallback
  const maximum=dashboardUnitMaximum(id,ids,placements,canvas)
  const w = Math.min(12, Math.max(minimum.w, finite(change.w, box.w))), h = Math.max(minimum.h, Math.min(maximum.h, finite(change.h, box.h)))
  const target = { x: Math.max(0, Math.min(12 - w, finite(change.x, box.x))), y: Math.max(0, finite(change.y, box.y)), w, h }
  const stack = packedCollection(dashboardCollectionFor(canvas, id)?.kind), next = { ...placements }
  for (const item of members) {
    const p = safeDashboardPlacement(item, placements[item])
    next[item] = stack ? { ...target } : { x: round(target.x + (p.x - box.x) * w / box.w), y: round(target.y + (p.y - box.y) * h / box.h), w: round(p.w * w / box.w), h: round(p.h * h / box.h) }
  }
  return next
}

export function createDashboardCollection(canvas: DashboardCanvasSettings, placements: Placements, items: DashboardItemId[], kind: DashboardCollection['kind'], id: string, name: string) {
  const unique = [...new Set(items)].filter(item => DASHBOARD_ACTIVE_ITEMS.includes(item))
  if (unique.length < 2 || unique.some(item => dashboardCollectionFor(canvas, item) || canvas.styles[item]?.locked || canvas.headerWidgets?.includes(item as never))) throw Error('Оберіть щонайменше два вільні й незакріплені елементи на полотні / Выберите хотя бы два свободных незакреплённых элемента на холсте')
  const origins = Object.fromEntries(unique.map(item => [item, safeDashboardPlacement(item, placements[item])])) as Placements
  const collection: DashboardCollection = { id, name, kind, items: unique, ...(packedCollection(kind) ? { activeItem: unique[0], origins, ...(kind==='dynamic'?{stack:{...normalizeStackOptions({mode:'smart',focus:true}),indicators:false}}:{}), ...(kind==='container'?{container:normalizeContainerOptions(undefined)}:{}) } : {}) }
  const next = { ...placements }
  if (packedCollection(kind)) {
    const anchor = safeDashboardPlacement(unique[0], placements[unique[0]])
    const w = Math.max(3, ...unique.map(item => origins[item]!.w)), h = Math.min(Math.min(...unique.map(item=>DASHBOARD_MAX_HEIGHT[item])),Math.max(...unique.map(item => origins[item]!.h)) + 1)
    collection.originAnchor = { x: Math.min(anchor.x, DASHBOARD_COLUMNS - w), y: anchor.y, w, h }
    for (const item of unique) next[item] = { ...collection.originAnchor }
  }
  return { canvas: { ...canvas, collections: normalizeDashboardCollections([...(canvas.collections ?? []), collection]) }, placements: next }
}

export function dissolveDashboardCollection(canvas: DashboardCanvasSettings, placements: Placements, collectionId: string) {
  const collection = canvas.collections?.find(c => c.id === collectionId), next = { ...placements }
  if (!collection) return { canvas, placements: next }
  if (collection.items.some(id => canvas.styles[id]?.locked)) throw Error('Спочатку зніміть закріплення групи / Сначала снимите закрепление группы')
  if (packedCollection(collection.kind)) {
    const anchor = collection.items[0], current = safeDashboardPlacement(anchor, placements[anchor]), origin = collection.originAnchor ?? collection.origins?.[anchor] ?? current
    for (const id of collection.items) {
      const p = collection.origins?.[id] ?? safeDashboardPlacement(id)
      next[id] = safeDashboardPlacement(id, { ...p, x: p.x + current.x - origin.x, y: p.y + current.y - origin.y })
    }
  }
  return { canvas: { ...canvas, collections: canvas.collections?.filter(c => c.id !== collectionId) }, placements: next }
}

/** Grid collision resolution treats groups and stacks as rigid units. */
export function resolveDashboardCollections(ids: DashboardItemId[], placements: Placements, canvas: DashboardCanvasSettings) {
  const next = Object.fromEntries(ids.map(id => [id, safeDashboardPlacement(id, placements[id])])) as Record<DashboardItemId, DashboardPlacement>
  const consumed = new Set<DashboardItemId>()
  const units = ids.flatMap(id => {
    if (consumed.has(id)) return []
    const members = dashboardUnitMembers(id, ids, canvas)
    members.forEach(item => consumed.add(item))
    if (packedCollection(dashboardCollectionFor(canvas, id)?.kind)) {
      const p = safeDashboardPlacement(members[0], placements[members[0]]), minH = Math.max(...members.map(item => DASHBOARD_MIN_HEIGHT[item])) + 1
      const maxH=Math.min(...members.map(item=>DASHBOARD_MAX_HEIGHT[item]))
      for (const member of members) next[member] = { ...p, w: Math.max(3, p.w), x: Math.min(p.x, 12 - Math.max(3, p.w)), h: Math.min(maxH,Math.max(minH, p.h)) }
    }
    return [{ id, members, box: dashboardBounds(members, next), locked: dashboardUnitLocked(id, canvas) }]
  })
  if (canvas.mode === 'free') return next
  const placed: DashboardPlacement[] = []
  for (const unit of units.sort((a, b) => Number(b.locked) - Number(a.locked) || a.box.y - b.box.y || a.box.x - b.box.x)) {
    const box = { ...unit.box }, overlaps = (p: DashboardPlacement) => box.x < p.x + p.w && box.x + box.w > p.x && box.y < p.y + p.h && box.y + box.h > p.y
    let blockers = placed.filter(overlaps)
    while (blockers.length) { box.y = Math.max(...blockers.map(p => p.y + p.h)); blockers = placed.filter(overlaps) }
    for (const id of unit.members) next[id] = { ...next[id], y: round(next[id].y + box.y - unit.box.y) }
    placed.push(box)
  }
  return next
}
