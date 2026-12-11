import type { HomeworkView, Language } from '../types/index.ts'

export const HOMEWORK_VIEWS = ['list', 'cards', 'compact', 'expanded'] as const
export function isHomeworkView(value: unknown): value is HomeworkView {
  return typeof value === 'string' && HOMEWORK_VIEWS.includes(value as HomeworkView)
}
/** Unknown imported preferences fall back visually, without rewriting the profile. */
export const homeworkView = (value: unknown): HomeworkView => isHomeworkView(value) ? value : 'list'
export function homeworkViewLabel(view: HomeworkView, language: Language) {
  const labels = { list:['Список','Список'], cards:['Картки / сітка','Карточки / сетка'], compact:['Компактно','Компактно'], expanded:['Розширені картки','Расширенные карточки'] }
  return labels[view][language === 'ru' ? 1 : 0]
}
