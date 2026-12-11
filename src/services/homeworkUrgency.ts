import type { Homework, Language } from '../types/index.ts'
import { homeworkDeadline, homeworkOverdue, homeworkRemaining } from './homeworkOverview.ts'
import { homeworkDebtAge } from './homeworkModel.ts'
import { localDateKey } from './schedule.ts'

export type HomeworkUrgency = 'soon' | 'today' | 'overdue' | 'late' | 'old'
/** Urgency is derived, never a mutation of the assignment or its source status. */
export function homeworkUrgency(item: Homework, now: Date): HomeworkUrgency | undefined {
  if (!homeworkRemaining(item)) return
  const deadline = homeworkDeadline(item)
  if (!Number.isFinite(deadline)) return
  if (deadline < now.getTime()) {
    if (!homeworkOverdue(item, now)) return
    const age = homeworkDebtAge(item, now)
    return age >= 14 ? 'old' : age >= 3 ? 'late' : 'overdue'
  }
  if (localDateKey(new Date(deadline)) === localDateKey(now)) return 'today'
  if (deadline - now.getTime() <= 86_400_000) return 'soon'
}

export function homeworkUrgencyLabel(level: HomeworkUrgency, language: Language) {
  const labels: Record<HomeworkUrgency, [string, string]> = {
    soon: ['Незабаром термін', 'Скоро срок'], today: ['Термін сьогодні', 'Срок сегодня'],
    overdue: ['Прострочено', 'Просрочено'], late: ['Борг 3+ дні', 'Долг 3+ дня'], old: ['Давній борг · 14+ днів', 'Давний долг · 14+ дней'],
  }
  return labels[level][language === 'ru' ? 1 : 0]
}
