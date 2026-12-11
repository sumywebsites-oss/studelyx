import { db } from '../database/db'
import type { Homework, HomeworkStatus, Subject } from '../types'

export interface TeamsAccount {
  id: string
  name: string
  username: string
  tenantId: string
}

export interface TeamsConnectionState {
  configured: boolean
  clientId: string
  tenantId: string
  account?: TeamsAccount
}

export interface TeamsDeviceCode {
  id: string
  status: 'pending' | 'starting'
  userCode: string
  verificationUri: string
  message?: string
  expiresAt: string
}

export interface TeamsLoginStatus {
  status: 'starting' | 'pending' | 'connected' | 'error'
  account?: TeamsAccount
  error?: string
  expiresAt?: string
}

export interface TeamsAssignment {
  id: string
  classId: string
  className: string
  title: string
  instructions: string
  assignedDateTime: string
  dueDateTime: string
  updatedDateTime: string
  assignmentStatus: string
  submissionStatus: string
  submissionId: string
  submittedDateTime: string
  webUrl: string
}

export interface TeamsSubmissionRequest {
  classId: string
  assignmentId: string
  submissionId: string
  files: Array<{ name: string; mimeType: string; data: ArrayBuffer }>
}

export interface TeamsSubmissionResult {
  ok: true
  status: string
  submittedDateTime: string
  uploaded: number
}

export interface TeamsAssignmentResponse {
  account?: TeamsAccount
  classes: number
  assignments: TeamsAssignment[]
}

export interface TeamsImportResult {
  imported: number
  updated: number
  total: number
  classes: number
  account?: TeamsAccount
}

function desktopTeams() {
  const bridge = window.studyFlowDesktop?.teams
  if (!bridge) throw new Error('Подключение Microsoft Teams доступно в полной версии Studelyx для Windows')
  return bridge
}

export function teamsDesktopAvailable() {
  return Boolean(window.studyFlowDesktop?.teams)
}

export function getTeamsConnectionState() {
  return desktopTeams().getState()
}

export function saveTeamsConfiguration(clientId: string, tenantId: string) {
  return desktopTeams().saveConfig({ clientId, tenantId })
}

export function startTeamsLogin() {
  return desktopTeams().startLogin()
}

export function getTeamsLoginStatus(id: string) {
  return desktopTeams().loginStatus({ id })
}

export function disconnectTeams() {
  return desktopTeams().disconnect()
}

export async function submitTeamsHomework(item: Homework, files: File[]) {
  const [classId, assignmentId] = String(item.externalId || '').split(':')
  if (!classId || !assignmentId || !item.externalSubmissionId) throw new Error('Обновите задания Teams перед отправкой — не хватает данных сдачи')
  const prepared = await Promise.all(files.map(async (file) => ({ name: file.name, mimeType: file.type, data: await file.arrayBuffer() })))
  return desktopTeams().submitAssignment({ classId, assignmentId, submissionId: item.externalSubmissionId, files: prepared })
}

function dateKey(value: string, fallback = new Date()) {
  const date = value ? new Date(value) : fallback
  const safe = Number.isNaN(date.getTime()) ? fallback : date
  const year = safe.getFullYear()
  const month = String(safe.getMonth() + 1).padStart(2, '0')
  const day = String(safe.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function normalized(value: string) {
  return value.toLocaleLowerCase().replace(/['’`]/g, '').replace(/\b(?:class|grade|клас|класс)\s*\d+[а-яa-z-]*\b/giu, ' ')
    .replace(/\b\d+[а-яa-z-]*\b/giu, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

const aliases: Record<string, string[]> = {
  algebra: ['algebra', 'алгебра'], geometry: ['geometry', 'геометрія', 'геометрия'], mathematics: ['mathematics', 'math', 'математика'],
  physics: ['physics', 'фізика', 'физика'], chemistry: ['chemistry', 'хімія', 'химия'], biology: ['biology', 'біологія', 'биология'],
  geography: ['geography', 'географія', 'география'], english: ['english', 'англійська', 'английский', 'английская'],
  informatics: ['informatics', 'computer science', 'інформатика', 'информатика'], 'history-ua': ['історія україни', 'история украины', 'ukrainian history'],
  'world-history': ['всесвітня історія', 'всемирная история', 'world history'], 'uk-language': ['українська мова', 'украинский язык', 'ukrainian language'],
  'uk-literature': ['українська література', 'украинская литература', 'ukrainian literature'], 'foreign-literature': ['зарубіжна література', 'зарубежная литература', 'world literature'],
  civics: ['громадянська освіта', 'гражданское образование', 'civics'], technology: ['технології', 'технологии', 'technology'],
  health: ['здоровя безпека та добробут', 'здоровье безопасность и благополучие', 'health'], 'physical-education': ['фізична культура', 'физическая культура', 'physical education'],
  art: ['мистецтво', 'искусство', 'art'], finance: ['фінансова грамотність', 'финансовая грамотность', 'financial literacy'],
}

function matchingSubject(subjects: Subject[], className: string) {
  const target = normalized(className)
  if (!target) return undefined
  let best: { subject: Subject; score: number } | undefined
  for (const subject of subjects) {
    const names = [subject.nameUk, subject.nameRu, ...(aliases[subject.id] ?? [])].map(normalized).filter(Boolean)
    let score = 0
    for (const name of names) {
      if (target === name) score = Math.max(score, 100)
      else if (target.includes(name) || name.includes(target)) score = Math.max(score, 80 - Math.abs(target.length - name.length))
      else {
        const words = name.split(' ').filter((word) => word.length > 3)
        const matched = words.filter((word) => target.includes(word)).length
        if (matched) score = Math.max(score, matched * 18)
      }
    }
    if (!best || score > best.score) best = { subject, score }
  }
  return best && best.score >= 18 ? best.subject : undefined
}

async function subjectForTeamsClass(userId: string, classId: string, className: string, subjects: Subject[]) {
  const match = matchingSubject(subjects, className)
  if (match) return match
  const id = `teams-subject-${userId}-${classId}`
  const existing = await db.subjects.get(id)
  if (existing) return existing
  const created: Subject = {
    id, userId, custom: true, nameUk: className, nameRu: className, icon: 'BookOpenText', color: '#6264a7',
    booksCount: 0, answersCount: 0,
  }
  await db.subjects.put(created)
  subjects.push(created)
  return created
}

function homeworkStatus(value: string): HomeworkStatus {
  const status = value.toLocaleLowerCase()
  if (['submitted', 'returned', 'released', 'excused'].includes(status)) return 'done'
  if (['working', 'reassigned'].includes(status)) return 'progress'
  return 'pending'
}

export async function syncTeamsAssignments(userId: string): Promise<TeamsImportResult> {
  const response = await desktopTeams().listAssignments()
  let imported = 0
  let updated = 0
  await db.transaction('rw', [db.subjects, db.homework], async () => {
    const subjects = await db.subjects.toArray()
    const existing = await db.homework.where('userId').equals(userId).toArray()
    const external = new Map(existing.filter((item) => item.origin === 'microsoft-teams' && item.externalId).map((item) => [item.externalId!, item]))
    for (const assignment of response.assignments) {
      const externalId = `${assignment.classId}:${assignment.id}`
      const current = external.get(externalId)
      const subject = await subjectForTeamsClass(userId, assignment.classId, assignment.className, subjects)
      const assignedDate = dateKey(assignment.assignedDateTime)
      const dueDate = dateKey(assignment.dueDateTime, new Date(`${assignedDate}T12:00:00`))
      const common = {
        userId,
        subjectId: subject.id,
        assignedDate,
        dueDate,
        description: assignment.title,
        descriptionRu: assignment.title,
        status: homeworkStatus(assignment.submissionStatus),
        externalInstructions: assignment.instructions,
        origin: 'microsoft-teams' as const,
        externalId,
        externalSubmissionId: assignment.submissionId,
        externalUrl: assignment.webUrl,
        externalClassName: assignment.className,
        externalStatus: assignment.submissionStatus || assignment.assignmentStatus,
        externalDueDateTime: assignment.dueDateTime,
        externalUpdatedAt: assignment.updatedDateTime || new Date().toISOString(),
      }
      if (current) {
        await db.homework.update(current.id, common)
        updated += 1
      } else {
        const item: Homework = { id: `teams-${userId}-${externalId}`, ...common, personalNote: '', attachments: [] }
        await db.homework.put(item)
        imported += 1
      }
    }
  })
  return { imported, updated, total: response.assignments.length, classes: response.classes, account: response.account }
}

export function isTeamsMeetingUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && (
      url.hostname === 'teams.microsoft.com'
      || url.hostname.endsWith('.teams.microsoft.com')
      || url.hostname === 'teams.cloud.microsoft'
      || url.hostname.endsWith('.teams.cloud.microsoft')
    )
  } catch { return false }
}

export function openTeamsMeeting(value: string) {
  if (!isTeamsMeetingUrl(value)) throw new Error('Некорректная ссылка Microsoft Teams')
  window.open(value, '_blank', 'noopener,noreferrer')
}

export function openMicrosoftTeams(value = 'https://teams.microsoft.com/v2/') {
  window.open(value, '_blank', 'noopener,noreferrer')
}
