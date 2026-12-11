import { dashboardGreetingKey } from './seasons.ts'

/** Only a newly crossed boundary, never a backlog after sleep or startup. */
export function daypartTransition(previous: Date, now: Date) {
  const elapsed = now.getTime() - previous.getTime()
  if (elapsed <= 0 || elapsed > 90_000 || dashboardGreetingKey(previous) === dashboardGreetingKey(now)) return undefined
  const part = dashboardGreetingKey(now).replace('home.good', '').toLowerCase() as 'morning' | 'day' | 'evening' | 'night'
  const date = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`
  return { part, key: `${date}:${part}` }
}
