import { db } from '../database/db'
import { parentalAgePolicy } from './parentalAge'
export type ParentalFeature = 'community' | 'onlineAnswers' | 'profileRemoval'
export type ParentalRules = { enabled: boolean; blockCommunity: boolean; blockOnlineAnswers: boolean }
type StoredControl = ParentalRules & { version: 1; salt: string; pinHash: string; recoveryHash: string; failures: number; blockedUntil: number; revision: string; ageBirthDate?: string | null }
const prefix = 'studelyx-parental-v1:'
export const PARENTAL_EVENT = 'studelyx:parental-control'
const pending = new Map<string, Promise<unknown>>()
const hex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map(value => value.toString(16).padStart(2, '0')).join('')

export function parentalSnapshot(userId: string) {
  try { return localStorage.getItem(prefix + userId) ?? '' } catch { return 'unavailable' }
}
function read(userId: string): StoredControl | undefined {
  const raw = parentalSnapshot(userId)
  if (!raw) return undefined
  const value = JSON.parse(raw) as StoredControl
  if (value.version !== 1 || typeof value.enabled !== 'boolean' || typeof value.blockCommunity !== 'boolean' || typeof value.blockOnlineAnswers !== 'boolean' || !/^[a-f0-9]{32}$/.test(value.salt) || !/^[a-f0-9]{64}$/.test(value.pinHash) || !/^[a-f0-9]{64}$/.test(value.recoveryHash) || !Number.isFinite(value.blockedUntil) || !Number.isFinite(value.failures)) throw new Error('Invalid parental settings')
  return value
}
export function parentalState(userId: string, now = new Date()) {
  try {
    const value = read(userId)
    const age = parentalAgePolicy(value?.ageBirthDate, now)
    return { configured: !!value, enabled: !!value?.enabled && !age.expired, blockCommunity: value?.blockCommunity ?? true, blockOnlineAnswers: value?.blockOnlineAnswers ?? true, blockedUntil: value?.blockedUntil ?? 0, damaged: false, ...age, ageBirthDate: value?.ageBirthDate }
  } catch { return { configured: true, enabled: true, blockCommunity: true, blockOnlineAnswers: true, blockedUntil: 0, damaged: true, expired: false, expiresOn: undefined, age: undefined, ageBirthDate: undefined } }
}
/** Bind legacy settings once; later profile edits cannot silently move this boundary. */
export async function migrateParentalAge(userId: string) {
  await locked(userId, async () => {
    const current = read(userId)
    if (!current || current.ageBirthDate !== undefined) return
    const user = await db.users.get(userId)
    const ageBirthDate = parentalAgePolicy(user?.birthDate).age !== undefined ? user!.birthDate! : null
    write(userId, { ...current, ageBirthDate, revision: crypto.randomUUID() })
  })
}
export function parentalFeatureBlocked(userId: string | null | undefined, feature: ParentalFeature) {
  if (!userId) return false
  const state = parentalState(userId)
  return state.enabled && (feature === 'profileRemoval' || (feature === 'community' ? state.blockCommunity : state.blockOnlineAnswers))
}
export function requireParentalFeature(userId: string | null | undefined, feature: ParentalFeature) {
  if (parentalFeatureBlocked(userId, feature)) throw new Error('Доступ ограничен родительским контролем на этом устройстве. / Доступ обмежено батьківським контролем на цьому пристрої.')
}
function write(userId: string, value: StoredControl) {
  localStorage.setItem(prefix + userId, JSON.stringify(value))
  window.dispatchEvent(new Event(PARENTAL_EVENT))
}
async function derive(secret: string, salt: string, purpose: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600_000, salt: new TextEncoder().encode(`${purpose}:${salt}`) }, key, 256))
}
function randomCode() { return hex(crypto.getRandomValues(new Uint8Array(16)).buffer) }
async function locked<T>(userId: string, action: () => Promise<T>) {
  if (navigator.locks) return navigator.locks.request(prefix + userId, action)
  const result = (pending.get(userId) ?? Promise.resolve()).catch(() => undefined).then(action)
  pending.set(userId, result)
  try { return await result } finally { if (pending.get(userId) === result) pending.delete(userId) }
}

/** Device-local controls, intentionally excluded from User/cloud backups. Not age or guardian verification. */
export async function saveParentalControl(userId: string, rules: ParentalRules, newPin: string, currentSecret = '', recovery = false) {
  return locked(userId, async () => {
    if (!userId || ['enabled', 'blockCommunity', 'blockOnlineAnswers'].some(key => typeof rules[key as keyof ParentalRules] !== 'boolean')) throw new Error('Invalid parental settings')
    const current = read(userId)
    if (current && parentalAgePolicy(current.ageBirthDate).expired) throw new Error('Родительский контроль отключён с 13 лет. / Батьківський контроль вимкнено з 13 років.')
    if (current) {
      if (current.blockedUntil > Date.now()) throw new Error('Слишком много попыток. Подождите минуту. / Забагато спроб. Зачекайте хвилину.')
      const secret = recovery ? currentSecret.replace(/[\s-]/g, '').toLowerCase() : currentSecret
      const valid = await derive(secret, current.salt, recovery ? 'parent-recovery' : 'parent-pin') === (recovery ? current.recoveryHash : current.pinHash)
      if (!valid) {
        const failures = current.failures + 1
        write(userId, { ...current, failures: failures >= 3 ? 0 : failures, blockedUntil: failures >= 3 ? Date.now() + 60_000 : 0 })
        throw new Error('Неверный PIN или ключ восстановления. / Неправильний PIN або ключ відновлення.')
      }
    }
    if ((!current || recovery || newPin) && !/^\d{6,12}$/.test(newPin)) throw new Error('Новый PIN: от 6 до 12 цифр. / Новий PIN: від 6 до 12 цифр.')
    const user = await db.users.get(userId)
    const candidate = user?.birthDate || current?.ageBirthDate
    const ageBirthDate = parentalAgePolicy(candidate).age !== undefined ? candidate! : null
    if (!current && parentalAgePolicy(ageBirthDate).expired) throw new Error('С 13 лет родительский контроль не включается. / З 13 років батьківський контроль не вмикається.')
    const salt = current?.salt ?? randomCode(), recoveryCode = !current || recovery ? randomCode() : undefined
    const pinHash = newPin ? await derive(newPin, salt, 'parent-pin') : current!.pinHash
    const recoveryHash = recoveryCode ? await derive(recoveryCode, salt, 'parent-recovery') : current!.recoveryHash
    // Also detect a concurrent write in environments without Web Locks.
    if (parentalSnapshot(userId) !== (current ? JSON.stringify(current) : '')) throw new Error('Настройки изменились в другом окне. Повторите попытку. / Налаштування змінилися в іншому вікні.')
    write(userId, { version: 1, ...rules, ageBirthDate, salt, pinHash, recoveryHash, failures: 0, blockedUntil: 0, revision: crypto.randomUUID() })
    return recoveryCode
  })
}
