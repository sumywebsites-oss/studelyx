import type { EducationAgeCategory, Language } from '../types'

export function profileInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  const selected = parts.length === 1 ? [parts[0]] : [parts[0], parts.at(-1)!]
  return selected.map((part) => Array.from(part)[0] ?? '').join('').toLocaleUpperCase()
}

export function profileAge(birthDate?: string, now = new Date()) {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return undefined
  const [year, month, day] = birthDate.split('-').map(Number)
  if (!year || !month || !day) return undefined
  const birthday = new Date(year, month - 1, day)
  if (Number.isNaN(birthday.getTime()) || birthday > now || birthday.getFullYear() !== year || birthday.getMonth() !== month - 1 || birthday.getDate() !== day) return undefined
  let age = now.getFullYear() - year
  const birthdayPassed = now.getMonth() > month - 1 || (now.getMonth() === month - 1 && now.getDate() >= day)
  if (!birthdayPassed) age -= 1
  return age >= 0 && age <= 120 ? age : undefined
}

export const EDUCATION_AGE_CATEGORIES: EducationAgeCategory[] = ['under-5', '5-6', '7-10', '11-13', '14-17', '18-19', '20-plus']

export function educationAgeCategory(profile: { birthDate?: string; ageCategory?: EducationAgeCategory }, now = new Date()): EducationAgeCategory | undefined {
  if (!profile.birthDate) return EDUCATION_AGE_CATEGORIES.includes(profile.ageCategory!) ? profile.ageCategory : undefined
  const age = profileAge(profile.birthDate, now)
  if (age === undefined) return undefined
  if (age < 5) return 'under-5'
  if (age <= 6) return '5-6'
  if (age <= 10) return '7-10'
  if (age <= 13) return '11-13'
  if (age <= 17) return '14-17'
  if (age <= 19) return '18-19'
  return '20-plus'
}

export function ageCategoryLabel(category: EducationAgeCategory, ru: boolean) {
  if (category === 'under-5') return ru ? 'Младше 5 лет' : 'Молодше 5 років'
  if (category === '20-plus') return ru ? '20 лет и старше' : '20 років і старше'
  return `${category.replace('-', '–')} ${ru ? 'лет' : 'років'}`
}

export function validateAgeDetails(birthDate: string | undefined, category: string | undefined, language: Language) {
  const ru = language === 'ru'
  if (birthDate && profileAge(birthDate) === undefined) throw new Error(ru ? 'Проверьте дату рождения: она должна существовать и не быть в будущем.' : 'Перевірте дату народження: вона має існувати й не бути в майбутньому.')
  if (category && !EDUCATION_AGE_CATEGORIES.includes(category as EducationAgeCategory)) throw new Error(ru ? 'Выберите возрастную группу из списка.' : 'Оберіть вікову групу зі списку.')
  return { birthDate: birthDate || undefined, ageCategory: birthDate ? undefined : (category || undefined) as EducationAgeCategory | undefined }
}
