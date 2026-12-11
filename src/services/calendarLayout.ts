/** Half-open intervals: an event ending at 09:00 does not overlap a 09:00 lesson. */
export function arrangeCalendarEntries<T extends { id: string; start: number; end: number }>(entries: T[]) {
  const sorted = entries.filter(e => Number.isFinite(e.start) && Number.isFinite(e.end) && e.end > e.start).toSorted((a,b)=>a.start-b.start || b.end-a.end || a.id.localeCompare(b.id))
  const result: (T & { column: number; columns: number })[] = []
  let group: typeof result = [], ends: number[] = [], groupEnd = -1
  const flush = () => { for (const entry of group) result.push({ ...entry, columns: ends.length }); group = []; ends = [] }
  for (const entry of sorted) {
    if (entry.start >= groupEnd) flush()
    let column = ends.findIndex(end => end <= entry.start)
    if (column < 0) column = ends.length
    ends[column] = entry.end
    group.push({ ...entry, column, columns: 1 })
    groupEnd = group.length === 1 ? entry.end : Math.max(groupEnd, entry.end)
  }
  flush()
  return result
}
