import type { Homework } from '../types'
import { focusWorld, type FocusPresentation, type FocusStrategyWorld } from './focusStrategy.ts'
import { homeworkDeadline, homeworkOverdue, homeworkRemaining } from './homeworkOverview.ts'

export type FocusPhase = 'working' | 'break' | 'ready' | 'suspended' | 'finished'
export interface FocusTask {
  homeworkId: string
  title: string
  subjectId: string
  result: 'pending' | 'done' | 'skipped'
  workMs: number
}
export interface FocusSession {
  id: string
  userId: string
  /** A sparse unique index enforces one unfinished session per profile. */
  activeUserId?: string
  revision: number
  phase: FocusPhase
  queue: FocusTask[]
  currentId?: string
  startedAt: number
  lastTickAt: number
  endedAt?: number
  workMs: number
  breakMs: number
  currentBreakMs: number
  awayMs: number
  breaks: number
  owner?: string
  leaseUntil: number
  pauseReason?: 'interrupted' | 'clock' | 'task-changed'
  presentation?: FocusPresentation
  strategy?: FocusStrategyWorld
}
export const FOCUS_HEARTBEAT_MS = 10_000
export const FOCUS_LEASE_MS = 25_000
export const FOCUS_MAX_GAP_MS = 45_000

/** Checkpoints, not render counts, are the source of elapsed time. Long unknown
 * gaps are explicitly excluded from work, including browser/OS suspension. */
export function settleFocus(source: FocusSession, now: number): FocusSession {
  const session = { ...source, queue: source.queue.map(task => ({ ...task })) }
  if (session.phase === 'finished' || !Number.isFinite(now)) return session
  const gap = now - session.lastTickAt
  session.lastTickAt = now
  if (gap < 0) {
    session.phase = 'suspended'
    session.pauseReason = 'clock'
    return session
  }
  if (session.phase === 'working' && gap > FOCUS_MAX_GAP_MS) {
    session.phase = 'suspended'
    session.pauseReason = 'interrupted'
    session.awayMs += gap
  } else if (session.phase === 'working') {
    session.workMs += gap
    const current = session.queue.find(task => task.homeworkId === session.currentId)
    if (current) current.workMs += gap
  } else if (session.phase === 'break') {
    session.breakMs += gap
    session.currentBreakMs = (session.currentBreakMs ?? 0) + gap
  } else session.awayMs += gap
  return session
}

/** Copies never transfer a running timer or a lease to another device. */
export function portableFocus(session: FocusSession): FocusSession {
  return { ...session, owner: undefined, leaseUntil: 0,
    presentation: session.presentation === 'strategy' ? 'strategy' : 'classic',
    strategy: session.strategy ? focusWorld(session.queue, session.strategy, session.startedAt) : undefined,
    ...(session.phase === 'working' ? { phase: 'suspended', pauseReason: 'interrupted' } : {}) }
}

export function focusDuration(ms: number) {
  const seconds = Math.floor(Math.max(0, Number.isFinite(ms) ? ms : 0) / 1000)
  const minutes = Math.floor(seconds / 60)
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
    : `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export function focusQueue(items: Homework[], now: Date, mode: 'all' | 'debts' = 'all', nextLessons: Record<string, number> = {}) {
  return items.filter(item => homeworkRemaining(item) && (mode !== 'debts' || homeworkOverdue(item, now))).sort((a, b) => {
    const lessonA = nextLessons[a.subjectId] ?? Infinity, lessonB = nextLessons[b.subjectId] ?? Infinity
    if (lessonA !== lessonB) return lessonA - lessonB
    const deadlineA = homeworkDeadline(a), deadlineB = homeworkDeadline(b)
    return deadlineA === deadlineB ? a.id.localeCompare(b.id) : deadlineA - deadlineB
  })
}

export function nextFocusTask(session: FocusSession) {
  return session.queue.find(task => task.result === 'pending')
}
