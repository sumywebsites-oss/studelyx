import type { BellPeriod, DayState, Language, ResolvedLesson, ScheduleException, ScheduleLesson, SchoolCalendarDay, SchoolEvent, Subject } from '../types'

export function toMinutes(time: string) {
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export function minutesToText(minutes: number) {
  return Math.max(0, Math.ceil(minutes)).toString()
}

/** Remove only floating-point noise, not a meaningful fractional second. */
export function countdownSeconds(minutes:number){return Math.max(0,Math.ceil((Number.isFinite(minutes)?minutes:0)*60-1e-7))}

/**
 * Keeps the lesson timer readable instead of showing values such as `69 min`.
 * Optional precise mode keeps seconds visible throughout a lesson.
 */
export function formatLessonCountdown(minutes: number, language: Language, precise = false) {
  const totalSeconds = countdownSeconds(minutes)
  const units = language === 'ru'
    ? { hours: 'ч', minutes: 'мин', seconds: 'с' }
    : language === 'uk'
      ? { hours: 'год', minutes: 'хв', seconds: 'с' }
      : { hours: 'h', minutes: 'min', seconds: 's' }

  if (precise && totalSeconds >= 60) {
    const hours = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor(totalSeconds / 60) % 60
    return `${hours ? `${hours} ${units.hours} ` : ''}${minutes} ${units.minutes} ${String(totalSeconds % 60).padStart(2, '0')} ${units.seconds}`
  }
  if (totalSeconds < 60) return `${totalSeconds} ${units.seconds}`
  const wholeMinutes = Math.floor(totalSeconds / 60)
  if (wholeMinutes < 60) return `${wholeMinutes} ${units.minutes}`
  const hours = Math.floor(wholeMinutes / 60)
  const remainingMinutes = wholeMinutes % 60
  return remainingMinutes
    ? `${hours} ${units.hours} ${remainingMinutes} ${units.minutes}`
    : `${hours} ${units.hours}`
}

export function durationMinutes(startTime: string, endTime: string) {
  return Math.max(0, toMinutes(endTime) - toMinutes(startTime))
}

export function getDayOfWeek(date = new Date()) {
  const day = date.getDay()
  return day === 0 ? 7 : day
}

export function localDateKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function resolveLessonsForDate(
  date: Date,
  lessons: ScheduleLesson[],
  periods: BellPeriod[],
  subjects: Subject[],
  exceptions: ScheduleException[],
  calendarDays: SchoolCalendarDay[],
  events: SchoolEvent[] = [],
  activeTemplateId?: string,
): ResolvedLesson[] {
  const dateKey = localDateKey(date)
  const calendarDay = calendarDays.find((item) => item.date === dateKey)
  if (calendarDay && ['holiday', 'vacation', 'weekend', 'no-lessons'].includes(calendarDay.type)) return []
  const templateId = calendarDay?.bellScheduleId || activeTemplateId
  const selectedPeriods = templateId ? periods.filter(p => p.templateId === templateId) : periods

  const day = getDayOfWeek(date)
  const dateExceptions = exceptions.filter((item) => item.date === dateKey)
  const base = lessons.filter((item) => item.dayOfWeek === day && item.isActive)
  const resolved = base.map<ResolvedLesson | null>((lesson) => {
    const exception = dateExceptions.find((item) => item.lessonNumber === lesson.lessonNumber && item.type !== 'extra' && !item.actual)
    if (exception?.type === 'cancelled') return null
    const period = selectedPeriods.find((item) => item.lessonNumber === lesson.lessonNumber)
    // A missing bell is unscheduled, not an invented midnight lesson.
    if (!period && !(exception?.startTime && exception.endTime)) return null
    const subjectId = exception?.replacementSubjectId ?? lesson.subjectId
    return {
      ...lesson,
      occurrenceDate: dateKey,
      subjectId,
      classroom: exception?.classroom ?? lesson.classroom,
      teacher: exception?.teacher ?? lesson.teacher,
      startTime: exception?.startTime ?? period?.startTime ?? '00:00',
      endTime: exception?.endTime ?? period?.endTime ?? '00:00',
      subject: subjects.find((subject) => subject.id === subjectId),
      exception,
    }
  }).filter((item): item is ResolvedLesson => item !== null)

  const extras: ResolvedLesson[] = dateExceptions.filter((item) => item.type === 'extra').map((exception) => ({
    id: exception.id,
    scheduleId: 'exception',
    occurrenceDate: dateKey,
    userId: exception.userId,
    dayOfWeek: day,
    lessonNumber: exception.lessonNumber,
    subjectId: exception.replacementSubjectId ?? exception.originalSubjectId ?? '',
    teacher: exception.teacher ?? '',
    classroom: exception.classroom ?? '',
    bellPeriodId: '',
    color: subjects.find((subject) => subject.id === exception.replacementSubjectId)?.color ?? '#7669f3',
    note: exception.note,
    online: false,
    onlineUrl: '',
    isActive: true,
    startTime: exception.startTime ?? '14:10',
    endTime: exception.endTime ?? '14:55',
    subject: subjects.find((subject) => subject.id === exception.replacementSubjectId),
    exception,
  }))

  const timed = [...resolved, ...extras].sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))
  return timed.filter(lesson=>!dateExceptions.some(e=>e.actual&&e.type==='cancelled'&&(e.actualLessonId?e.actualLessonId===lesson.id:e.lessonNumber===lesson.lessonNumber))).map((lesson) => {
    const actual = dateExceptions.find(e => e.actual && (e.actualLessonId ? e.actualLessonId === lesson.id : e.lessonNumber === lesson.lessonNumber))
    if (!actual) return lesson
    const nowMinutes = date.getHours() * 60 + date.getMinutes()
    const end = actual.actualRunning ? Math.min(1439, Math.max(toMinutes(lesson.endTime), nowMinutes + 1)) : toMinutes(actual.endTime || lesson.endTime)
    const format = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
    return { ...lesson, plannedStartTime: actual.plannedStartTime || lesson.startTime, plannedEndTime: actual.plannedEndTime || lesson.endTime, startTime: actual.startTime || lesson.startTime, endTime: format(end), actualRecord: actual }
  }).filter(lesson => !events.some(e => ['vacation', 'holiday'].includes(e.type)
    && `${e.startDate}T${e.startTime || '00:00'}` < `${dateKey}T${lesson.endTime}`
    && `${e.endDate}T${e.endTime || '23:59'}` >= `${dateKey}T${lesson.startTime}`))
    .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))
}

export function getCurrentDayState(now: Date, lessons: ResolvedLesson[]): DayState {
  lessons = lessons.filter(lesson => !lesson.actualRecord?.asynchronous && !lesson.exception?.asynchronous)
  if (!lessons.length) return { type: 'empty' }
  const currentMinutes = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60
  const first = lessons[0]
  const last = lessons[lessons.length - 1]
  if (!first || !last) return { type: 'empty' }
  if (currentMinutes < toMinutes(first.startTime)) {
    return { type: 'before', next: first, minutesLeft: toMinutes(first.startTime) - currentMinutes }
  }
  const at=now.getTime()
  // A confirmed running lesson can consume the whole break. Keep its actual
  // end separate from the next planned start; never shift tomorrow's template.
  const running=lessons.findIndex(lesson=>lesson.actualRecord?.actualRunning&&currentMinutes>=toMinutes(lesson.startTime))
  if(running>=0)return {type:'lesson',current:lessons[running],next:lessons[running+1],minutesLeft:Math.max(0,toMinutes(lessons[running].plannedEndTime??lessons[running].endTime)-currentMinutes),at}
  const pending=(lesson:ResolvedLesson)=>!lesson.actualRecord?.actualEndConfirmed&&currentMinutes>=toMinutes(lesson.endTime)&&currentMinutes-toMinutes(lesson.endTime)<10

  for (let index = 0; index < lessons.length; index += 1) {
    const lesson = lessons[index]
    if (!lesson) continue
    const start = toMinutes(lesson.startTime)
    const end = toMinutes(lesson.endTime)
    if (currentMinutes >= start && currentMinutes < end) {
      return { type: 'lesson', current: lesson, next: lessons[index + 1], minutesLeft: end - currentMinutes,at }
    }
    const next = lessons[index + 1]
    if (next && currentMinutes >= end && currentMinutes < toMinutes(next.startTime)) {
      return { type: 'break', current: lesson, next, minutesLeft: toMinutes(next.startTime) - currentMinutes,at,pendingEnd:pending(lesson) }
    }
  }
  return { type: 'finished',current:last,at,pendingEnd:pending(last) }
}
