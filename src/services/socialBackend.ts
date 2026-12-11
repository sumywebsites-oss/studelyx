import { firebaseAuth, requireFirebaseUser } from './firebase'
import type { User as FirebaseUser } from 'firebase/auth'
import { requireParentalFeature } from './parentalControl'
import { useAppStore } from '../store/useAppStore'
import { db } from '../database/db'

// No direct-Firestore fallback: keep atomic reservations and private projections.
async function requestSocial<T>(user: FirebaseUser, operation: string, data: object): Promise<T> {
  if (user.isAnonymous) throw new Error('Гостю мережеві дії недоступні.')
  const endpoint = String(import.meta.env.VITE_SOCIAL_API_URL || '').trim()
  try {
    if (!endpoint) throw Object.assign(new Error('Спільнота тимчасово недоступна. Це не означає, що ім’я зайняте.'), { code: 'unavailable' })
    const url = new URL(endpoint)
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error('Невірна адреса соціального сервісу.')
    const token = await user.getIdToken()
    if (firebaseAuth.currentUser?.uid !== user.uid) throw new Error('Акаунт змінився. Повторіть дію.')
    const response = await fetch(url, { method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(30000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ ...data, operation }) })
    const result = await response.json()
    if (!response.ok || result.error) throw Object.assign(new Error(result.error?.message || 'Спільнота тимчасово недоступна.'), { code: result.error?.code || 'unavailable' })
    if (firebaseAuth.currentUser?.uid !== user.uid) throw new Error('Акаунт змінився. Повторіть дію.')
    return result.result as T
  } catch (error) {
    const code = (error as { code?: string }).code
    if (['functions/not-found', 'functions/unavailable', 'functions/internal'].includes(code ?? ''))
      throw new Error('Спільнота тимчасово недоступна. Це не означає, що ім’я зайняте.')
    throw error
  }
}

// During onboarding there is no selected local profile yet. Only username
// operations may use this authenticated, explicitly bound account entry point.
export async function socialUsernameCall(operation: 'checkUsername' | 'reserveUsername' | 'releaseUsername', username: string, expectedUid: string) {
  const user = await requireFirebaseUser(expectedUid)
  return requestSocial<{ username: string }>(user, operation, { username })
}
export async function socialCall<T>(operation: string, data: object = {}): Promise<T> {
  const userId = useAppStore.getState().userId
  requireParentalFeature(userId, 'community')
  const account = userId ? await db.syncAccounts.where('userId').equals(userId).first() : undefined
  if (!account) throw new Error('Подключите аккаунт текущего профиля. Гостю сетевые действия недоступны. / Підключіть акаунт поточного профілю.')
  const user = await requireFirebaseUser(account.accountId)
  if (userId !== useAppStore.getState().userId) throw new Error('Профиль изменился / Профіль змінився')
  const result = await requestSocial<T>(user, operation, data)
  if (userId !== useAppStore.getState().userId) throw new Error('Профіль змінився. Повторіть дію.')
  return result
}

export interface FriendRequest { id: string; from: string; to: string; fromName: string; toName: string; status: string; createdAt: string }
export interface ModerationEvent { id: string; actorUid: string; targetUid: string; kind: string; reason?: string; text?: string; path?: string; createdAt: string; until?: string }
export interface SocialRestriction { kind: string; reason: string; until: string }
export interface ModerationCase { uid: string; username: string; displayName: string; role: string; restrictions: SocialRestriction[]; events: ModerationEvent[]; nextCursor?: string }
export type SocialReportKind = 'user' | 'post' | 'profileComment' | 'contentComment' | 'group' | 'news'
export interface SocialReport {
  id: string; reporterUid: string; targetUid: string; targetKind: SocialReportKind;
  targetId: string; parentId: string; category: string; reason: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed'; createdAt: string;
  snapshot?: { title?: string; text?: string; authorUid?: string };
  resolvedAt?: string; resolutionNote?: string;
}
export const friendRequests = () => socialCall<FriendRequest[]>('friendRequests')
export const friendAction = (targetUid: string, action: 'request' | 'accept' | 'reject' | 'cancel' | 'remove' | 'block' | 'unblock') => socialCall('friendAction', { targetUid, action })
export const createSocialReport = (input: { targetKind: SocialReportKind; targetUid?: string; parentId?: string; targetId?: string; category: string; reason: string }) => socialCall<{ id: string; status: string }>('reportCreate', input)
export const loadAdminSocialReports = (status: SocialReport['status'] = 'open') => socialCall<SocialReport[]>('adminReports', { status })
export const resolveSocialReport = (reportId: string, status: 'reviewing' | 'resolved' | 'dismissed', note = '') => socialCall('reportResolve', { reportId, status, note })
