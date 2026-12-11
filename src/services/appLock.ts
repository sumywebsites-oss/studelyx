import type { LockType, SecurityQuestion, User } from '../types'

const UNLOCK_KEY = 'studyflow-unlocked-user'
const LOCKOUT_PREFIX = 'studyflow-lockout-'

export interface LockoutState {
  failures: number
  level: number
  blockedUntil: number
}

export function getLockoutState(userId: string, now = Date.now()): LockoutState {
  try {
    const saved = JSON.parse(localStorage.getItem(`${LOCKOUT_PREFIX}${userId}`) ?? '{}') as Partial<LockoutState>
    const state = { failures: Math.max(0, saved.failures ?? 0), level: Math.max(0, saved.level ?? 0), blockedUntil: Math.max(0, saved.blockedUntil ?? 0) }
    if (state.blockedUntil && state.blockedUntil <= now) {
      const next = { ...state, blockedUntil: 0 }
      localStorage.setItem(`${LOCKOUT_PREFIX}${userId}`, JSON.stringify(next))
      return next
    }
    return state
  } catch { return { failures: 0, level: 0, blockedUntil: 0 } }
}

export function registerFailedUnlock(userId: string, now = Date.now()): LockoutState {
  const current = getLockoutState(userId, now)
  const failures = current.failures + 1
  const shouldBlock = failures >= 3
  const level = shouldBlock ? current.level + 1 : current.level
  const duration = Math.min(15 * 60, 30 * Math.pow(2, Math.max(0, level - 1))) * 1000
  const next = { failures: shouldBlock ? 0 : failures, level, blockedUntil: shouldBlock ? now + duration : 0 }
  localStorage.setItem(`${LOCKOUT_PREFIX}${userId}`, JSON.stringify(next))
  return next
}

export function resetLockout(userId: string) {
  localStorage.removeItem(`${LOCKOUT_PREFIX}${userId}`)
}

function bytesToHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer)).map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function hashLockValue(value: string, salt: string, purpose = 'credential') {
  const bytes = new TextEncoder().encode(`${salt}:${purpose}:${value}`)
  return bytesToHex(await crypto.subtle.digest('SHA-256', bytes))
}

export function createRecoveryCodes(count = 5) {
  return Array.from({ length: count }, () =>
    `SF-${crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`,
  )
}

/**
 * Accept a recovery code copied as-is, without the SF prefix/hyphen, or from a
 * multi-line list. This keeps recovery usable when messengers and password
 * managers replace the regular hyphen with a typographic dash.
 */
export function normalizeRecoveryCodes(value: string) {
  const normalizedText = value
    .toUpperCase()
    .replace(/[\u2010-\u2015\u2212]/g, '-')
  const parts = normalizedText.match(/SF\s*-?\s*[A-F0-9]{12}|[A-F0-9]{12}/g) ?? []

  return [...new Set(parts.map((part) => {
    const compact = part.replace(/[^A-Z0-9]/g, '')
    const body = compact.startsWith('SF') ? compact.slice(2) : compact
    return body.length === 12 ? `SF-${body}` : ''
  }).filter(Boolean))]
}

export async function findRecoveryCodeHash(user: User, value: string) {
  if (!user.lockSalt) return undefined
  const storedHashes = [...new Set([
    ...(user.recoveryCodeHashes ?? []),
    ...(user.recoveryCodeHash ? [user.recoveryCodeHash] : []),
  ])]
  if (!storedHashes.length) return undefined

  for (const code of normalizeRecoveryCodes(value)) {
    const hash = await hashLockValue(code, user.lockSalt, 'recovery-code')
    if (storedHashes.includes(hash)) return hash
  }
  return undefined
}

async function hashLegacyPin(value: string) {
  return bytesToHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))
}

export function createLockSalt() {
  return crypto.randomUUID()
}

export function normalizeSecurityAnswer(value: string) {
  return value.trim().toLocaleLowerCase().replace(/\s+/g, ' ')
}

export async function createSecurityQuestions(items: Array<{ question: string; answer: string }>, salt: string) {
  return Promise.all(items.map(async (item, index) => ({
    question: item.question,
    answerHash: await hashLockValue(normalizeSecurityAnswer(item.answer), salt, `answer-${index}`),
  } satisfies SecurityQuestion)))
}

export async function verifySecurityAnswers(user: User, answers: string[]) {
  if (!user.lockSalt || user.securityQuestions?.length !== 3 || answers.length !== 3) return false
  const hashes = await Promise.all(answers.map((answer, index) => hashLockValue(normalizeSecurityAnswer(answer), user.lockSalt!, `answer-${index}`)))
  return hashes.every((hash, index) => hash === user.securityQuestions?.[index]?.answerHash)
}

export function hasAppLock(user?: User) {
  return Boolean(user?.lockCredentialHash || user?.pinHash)
}

export function effectiveLockType(user: User): LockType {
  return user.lockType ?? 'pin'
}

export async function verifyLockCredential(user: User, value: string) {
  if (user.lockCredentialHash && user.lockSalt) return await hashLockValue(value, user.lockSalt) === user.lockCredentialHash
  if (user.pinHash) return await hashLegacyPin(value) === user.pinHash
  return true
}

export function validateCredential(type: LockType, value: string) {
  if (type === 'pin') return /^\d{4,8}$/.test(value)
  if (type === 'password') return value.length >= 6
  return /^[1-9]{4,9}$/.test(value) && new Set(value).size === value.length
}

import { useAppStore } from '../store/useAppStore'
import { recordActivity } from './activityHistory'

export function markUserUnlocked(userId: string) {
  sessionStorage.setItem(UNLOCK_KEY, userId)
  useAppStore.getState().setUnlockedUserId(userId)
  window.dispatchEvent(new Event('studyflow-unlock'))
  void recordActivity({
    userId,
    type: 'unlock',
    title: 'Профіль розблоковано',
    titleRu: 'Профиль разблокирован',
    detail: 'Доступ до Studelyx підтверджено',
    detailRu: 'Доступ к Studelyx подтверждён',
  })
}

export function clearUnlockedUser() {
  sessionStorage.removeItem(UNLOCK_KEY)
  useAppStore.getState().setUnlockedUserId(null)
  window.dispatchEvent(new Event('studyflow-unlock'))
}

export function isUserUnlocked(userId: string) {
  return sessionStorage.getItem(UNLOCK_KEY) === userId
}
