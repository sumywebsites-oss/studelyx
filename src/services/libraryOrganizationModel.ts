export interface AnswerFolder { id: string; name: string; answerIds: string[] }
export function normalizeFolders(value: unknown): AnswerFolder[] {
  if (!Array.isArray(value)) return []
  const ids = new Set<string>(), assigned = new Set<string>()
  return value.flatMap(item => {
    if (!item || typeof item.id !== 'string' || ids.has(item.id) || typeof item.name !== 'string' || !item.name.trim()) return []
    ids.add(item.id)
    const answerIds = Array.isArray(item.answerIds) ? item.answerIds.filter((id: unknown): id is string => { if (typeof id !== 'string' || assigned.has(id)) return false; assigned.add(id); return true }) : []
    return [{ id: item.id, name: item.name.trim().slice(0, 60), answerIds }]
  }).slice(0, 50)
}
/** Keep filtered-out books in their slots. Moving never removes hidden IDs. */
export function reorderBooks(all: string[], stored: string[], visible: string[], from: string, to: string) {
  const available = new Set(all), order = [...new Set([...stored, ...all])].filter(id => available.has(id))
  const shown = [...new Set(visible)].filter(id => available.has(id))
  if (from === to || !shown.includes(from) || !shown.includes(to)) return order
  const moved = [...shown]; moved.splice(moved.indexOf(from), 1); moved.splice(shown.indexOf(to), 0, from)
  const set = new Set(shown); let index = 0
  return order.map(id => set.has(id) ? moved[index++] : id)
}
