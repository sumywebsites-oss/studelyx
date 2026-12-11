import type { Teacher, Subject } from '../types'

export const schoolPositions = [
  { uk: 'Учитель', ru: 'Учитель', aliases: ['вчитель', 'учителька', 'вчителька', 'учительница'] },
  { uk: 'Директор', ru: 'Директор', aliases: ['директорка'] },
  { uk: 'Заступник директора', ru: 'Заместитель директора', aliases: ['завуч', 'заступниця директора'] },
  { uk: 'Класний керівник', ru: 'Классный руководитель', aliases: ['класна керівниця'] },
  { uk: 'Асистент учителя', ru: 'Ассистент учителя', aliases: ['асистент вчителя'] },
  { uk: 'Психолог', ru: 'Психолог', aliases: [] },
  { uk: 'Соціальний педагог', ru: 'Социальный педагог', aliases: [] },
  { uk: 'Бібліотекар', ru: 'Библиотекарь', aliases: [] },
]

export function knownPosition(value = '') {
  const normalized = value.trim().toLocaleLowerCase()
  return schoolPositions.find(role => [role.uk, role.ru, ...role.aliases].some(label => label.toLocaleLowerCase() === normalized))
}

export function displayPosition(value: string | undefined, ru: boolean) {
  return knownPosition(value)?.[ru ? 'ru' : 'uk'] ?? value ?? ''
}

export function teacherCategories(subjects: Subject[], teachers: Teacher[], selected: string) {
  const bySubject = new Map(subjects.map(subject => [subject.id, { subject, teachers: [] as Teacher[] }]))
  const unassigned = { subject: null, teachers: [] as Teacher[] }
  for (const teacher of teachers) {
    let assigned = false
    for (const id of new Set(teacher.subjectIds ?? [])) {
      const category = bySubject.get(id)
      if (category) { category.teachers.push(teacher); assigned = true }
    }
    if (!assigned) unassigned.teachers.push(teacher)
  }
  if (selected === 'unassigned') return [unassigned]
  if (selected && bySubject.has(selected)) return [bySubject.get(selected)!]
  return [...bySubject.values(), unassigned].filter(category => category.teachers.length)
}
