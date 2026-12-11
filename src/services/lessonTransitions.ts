import type { ResolvedLesson } from '../types'
import { localDateKey } from './schedule.ts'

/** Only a clock crossing, never initial load, a long suspension or a different day. */
export function lessonBoundary(previous: Date, now: Date, lessons: ResolvedLesson[]) {
  const elapsed = now.getTime() - previous.getTime()
  if (elapsed <= 0 || elapsed > 5000 || localDateKey(previous) !== localDateKey(now)) return undefined
  for (const kind of ['start','end'] as const) for (const lesson of lessons) {
    if(lesson.actualRecord?.asynchronous||lesson.exception?.asynchronous)continue
    if (kind === 'end' && lesson.actualRecord?.actualRunning) continue
    const [h,m] = (kind === 'start' ? lesson.startTime : lesson.endTime).split(':').map(Number)
    const at = new Date(now); at.setHours(h,m,0,0)
    if (at > previous && at <= now) return { kind, lesson, key: localDateKey(now)+':'+lesson.id+':'+kind+':'+at.getTime() }
  }
}
