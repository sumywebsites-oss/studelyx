import { profileAge } from './profile'
import type { User } from '../types'
export function birthDateParts(value?: string) {
  if (!value) return undefined
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return undefined
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3])
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return undefined
  return { year, month, day }
}

export function isBirthdayToday(value?: string, now = new Date()) {
  const parts = birthDateParts(value)
  return !!parts && profileAge(value, now) !== undefined && parts.month === now.getMonth() + 1 && parts.day === now.getDate()
}

export function birthdayAge(value?: string, now = new Date()) {
  return profileAge(value, now)
}

export function birthdayEventState(user?: Pick<User, 'birthDate' | 'birthdayLetter' | 'birthdayLetterOpenYear' | 'lastBirthdayCelebratedYear'>, now = new Date()) {
  const year = now.getFullYear(), birthday = isBirthdayToday(user?.birthDate, now)
  const letterReady = !!user?.birthdayLetter && (user.birthdayLetterOpenYear ?? year) <= year
  const show = !!user && birthday && user.lastBirthdayCelebratedYear !== year
  return { year, birthday, show, letterReady, showLetter: show && letterReady, age: birthdayAge(user?.birthDate, now) }
}

export function nextBirthdayYear(value?: string, now = new Date()) {
  const parts = birthDateParts(value)
  if (!parts) return now.getFullYear() + 1
  const birthdayPassed = now.getMonth() + 1 > parts.month || (now.getMonth() + 1 === parts.month && now.getDate() >= parts.day)
  return now.getFullYear() + (birthdayPassed ? 1 : 0)
}

export function formatNextBirthday(value: string | undefined, locale: string, year: number) {
  const parts = birthDateParts(value)
  if (!parts) return String(year)
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(year, parts.month - 1, parts.day, 12))
}
