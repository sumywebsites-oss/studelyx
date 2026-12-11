import type { SchedulePreferences } from '../types/index.ts'

/** Meals are local timetable intervals, only on a teaching day, [start, end). */
export function lessonMeal(now: Date, preferences: Partial<SchedulePreferences> | undefined, hasLessons: boolean) {
  if (!hasLessons || preferences?.showMeals === false || !Number.isFinite(now.getTime())) return undefined
  const weekday = now.getDay() || 7
  const minute = now.getHours()*60 + now.getMinutes() + now.getSeconds()/60
  const validTime = (time: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  const toMinute = (time: string) => Number(time.slice(0,2))*60+Number(time.slice(3))
  const candidate = (preferences?.meals ?? []).filter(meal => meal.days.includes(weekday) && validTime(meal.startTime) && validTime(meal.endTime))
    .map(meal => ({...meal,start:toMinute(meal.startTime),end:toMinute(meal.endTime)}))
    .filter(meal => meal.end > meal.start && meal.end > minute)
    .sort((a,b) => a.start-b.start || a.end-b.end || a.id.localeCompare(b.id))[0]
  return candidate ? {...candidate,active:minute >= candidate.start} : undefined
}
