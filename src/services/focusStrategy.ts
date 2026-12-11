import type { FocusTask } from './focusModel'

export type FocusPresentation = 'classic' | 'strategy'
export interface FocusProvince { id: string; subjectId: string; countryId: string; taskIds: string[] }
export interface FocusStrategyWorld { version: 1; createdAt: number; regionsPerCountry: number; provinces: FocusProvince[] }

const regionCount = (value: number) => Number.isInteger(value) ? Math.min(5, Math.max(2, value)) : 3

/** A campaign is a snapshot of a queue. Assignment results, never a separate
 * currency counter, are the source of captured territory. */
export function createFocusWorld(queue: FocusTask[], createdAt: number, regionsPerCountry = 3): FocusStrategyWorld {
  const groups = new Map<string, string[]>()
  for (const task of queue.slice(0, 200)) groups.set(task.subjectId, [...(groups.get(task.subjectId) ?? []), task.homeworkId])
  const size = regionCount(regionsPerCountry)
  const subjects = [...groups].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
  return { version: 1, createdAt, regionsPerCountry: size, provinces: subjects.map(([subjectId, taskIds], index) => ({
    id: `province-${index}`, subjectId, countryId: `country-${Math.floor(index / size)}`, taskIds,
  })) }
}

/** Imported metadata is bounded and must refer only to this queue. Repairing it
 * can never complete homework or award results not present in the queue. */
export function focusWorld(queue: FocusTask[], candidate: unknown, createdAt: number): FocusStrategyWorld {
  const rebuild = () => createFocusWorld(queue, createdAt)
  if (!candidate || typeof candidate !== 'object') return rebuild()
  const world = candidate as FocusStrategyWorld
  if (world.version !== 1 || !Number.isFinite(world.createdAt) || !Array.isArray(world.provinces) || world.provinces.length > 200 || regionCount(world.regionsPerCountry) !== world.regionsPerCountry) return rebuild()
  const subjects = new Set<string>(), ids = new Set<string>(), tasks = new Set<string>()
  const provinces: FocusProvince[] = []
  for (const p of world.provinces) {
    if (!p || typeof p.id !== 'string' || !/^province-\d{1,3}$/.test(p.id) || ids.has(p.id) || typeof p.subjectId !== 'string' || subjects.has(p.subjectId) || !/^country-\d{1,3}$/.test(p.countryId) || !Array.isArray(p.taskIds) || !p.taskIds.length || p.taskIds.length > 200) return rebuild()
    for (const id of p.taskIds) {
      if (typeof id !== 'string' || tasks.has(id) || !queue.some(t => t.homeworkId === id && t.subjectId === p.subjectId)) return rebuild()
      tasks.add(id)
    }
    ids.add(p.id); subjects.add(p.subjectId); provinces.push({ id: p.id, subjectId: p.subjectId, countryId: p.countryId, taskIds: [...p.taskIds] })
  }
  if (provinces.some(p => provinces.filter(other => other.countryId === p.countryId).length > world.regionsPerCountry)) return rebuild()
  // New subjects open new islands; existing countries never change membership.
  const extra = createFocusWorld(queue.filter(t => !subjects.has(t.subjectId)), createdAt, world.regionsPerCountry)
  const nextProvince = Math.max(-1, ...provinces.map(p => Number(p.id.slice(9)))) + 1
  const nextCountry = Math.max(-1, ...provinces.map(p => Number(p.countryId.slice(8)))) + 1
  return { version: 1, createdAt: world.createdAt, regionsPerCountry: world.regionsPerCountry, provinces: [...provinces, ...extra.provinces.map((p, index) => ({ ...p, id: `province-${nextProvince + index}`, countryId: `country-${nextCountry + Number(p.countryId.slice(8))}` }))] }
}

export function provinceProgress(province: FocusProvince, queue: FocusTask[]) {
  const tasks = queue.filter(t => t.subjectId === province.subjectId)
  const base = tasks.filter(t => province.taskIds.includes(t.homeworkId))
  const done = base.filter(t => t.result === 'done').length
  return { total: province.taskIds.length, done, captured: done === province.taskIds.length,
    pending: tasks.filter(t => t.result === 'pending').length,
    skipped: tasks.filter(t => t.result === 'skipped').length,
    bonus: tasks.filter(t => !province.taskIds.includes(t.homeworkId) && t.result === 'done').length }
}

export function focusCountries(world: FocusStrategyWorld, queue: FocusTask[]) {
  return [...new Set(world.provinces.map(p => p.countryId))].map(id => {
    const provinces = world.provinces.filter(p => p.countryId === id)
    const progress = provinces.map(p => provinceProgress(p, queue))
    const total = progress.reduce((sum, p) => sum + p.total, 0)
    const pending = progress.reduce((sum, p) => sum + p.pending, 0)
    return { id, provinces, total, pending, done: progress.reduce((sum, p) => sum + p.done, 0),
      captured: progress.every(p => p.captured), rank: total >= 60 ? 'empire' : total >= 15 ? 'country' : 'small',
      load: pending / provinces.length >= 15 ? 'heavy' : pending / provinces.length >= 5 ? 'medium' : 'light' }
  })
}
