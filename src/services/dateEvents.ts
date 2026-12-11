import { dateKey, gradeTransitionTarget, semesterStatus } from './academicYear'
import { birthdayEventState, isBirthdayToday } from './birthday'
import type { User, UserSettings, SchoolEvent, Homework } from '../types'

export function simulationDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return undefined
  const [y, m, d, h, min] = value.split(/[-T:]/).map(Number)
  const date = new Date(y, m - 1, d, h, min)
  if (y < 1900 || y > 2200 || date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d || date.getHours() !== h || date.getMinutes() !== min) return undefined
  return date
}
export function vacationEventState(user: User | undefined, settings: UserSettings | undefined, events: SchoolEvent[], now = new Date()) {
  const today = dateKey(now), vacation = events.find(event => event.type === 'vacation' && event.startDate <= today && event.endDate >= today)
  const key = vacation ? vacation.id + ':' + vacation.startDate : ''
  return { vacation, key, show: !!settings && !!vacation && !isBirthdayToday(user?.birthDate, now) && settings.lastVacationCelebratedKey !== key }
}
export function inspectDateEvents(user: User | undefined, settings: UserSettings | undefined, events: SchoolEvent[], homework: Homework[], now: Date) {
  const birthday = birthdayEventState(user, now), vacation = vacationEventState(user, settings, events, now)
  const semester = semesterStatus(now, events), semesterKey = semester.year + ':2'
  return {
    birthday, vacation,
    semester: { ...semester, show: !!settings && semester.semester === 2 && !semester.activeVacation && !semester.isSummer && settings.lastSemesterCelebratedKey !== semesterKey },
    transition: settings ? gradeTransitionTarget(now, events, settings) : undefined,
    dueToday: homework.filter(task => task.dueDate?.slice(0, 10) === dateKey(now) && task.status !== 'done'),
    activeEvents: events.filter(event => event.startDate <= dateKey(now) && event.endDate >= dateKey(now)),
  }
}
