import {
  EmailAuthProvider, GithubAuthProvider, GoogleAuthProvider, updatePassword,
  onAuthStateChanged, reauthenticateWithCredential, reauthenticateWithPopup, reload,
  sendEmailVerification, sendPasswordResetEmail, verifyBeforeUpdateEmail, type User,
} from 'firebase/auth'
import { Capacitor } from '@capacitor/core'
import { firebaseAuth } from './firebase'
import type { Language } from '../types'

export type EmailReauthProvider = 'google.com' | 'github.com' | 'password'
export interface AccountEmailState {
  email: string
  verified: boolean
  hasPassword: boolean
  providers: EmailReauthProvider[]
}

function message(language: Language, ru: string, uk: string) { return language === 'ru' ? ru : uk }
function errorCode(error: unknown) { return typeof error === 'object' && error && 'code' in error ? String(error.code) : '' }
function emailError(error: unknown, language: Language) {
  const code = errorCode(error)
  if (['auth/email-already-in-use', 'auth/credential-already-in-use'].includes(code)) return new Error(message(language, 'Эта почта относится к другому аккаунту. Войдите в него прежним способом; аккаунты не объединяются автоматически.', 'Ця пошта належить іншому акаунту. Увійдіть до нього попереднім способом; акаунти не об’єднуються автоматично.'))
  if (code === 'auth/requires-recent-login') return new Error(message(language, 'Сначала подтвердите вход в блоке ниже и повторите действие.', 'Спочатку підтвердьте вхід у блоці нижче й повторіть дію.'))
  if (code === 'auth/too-many-requests') return new Error(message(language, 'Слишком много попыток. Подождите и попробуйте позже.', 'Забагато спроб. Зачекайте й спробуйте пізніше.'))
  if (code === 'auth/network-request-failed') return new Error(message(language, 'Нет соединения. Проверьте интернет и повторите.', 'Немає з’єднання. Перевірте інтернет і повторіть.'))
  if (code === 'auth/invalid-email') return new Error(message(language, 'Проверьте адрес электронной почты.', 'Перевірте адресу електронної пошти.'))
  if (code === 'auth/weak-password') return new Error(message(language, 'Пароль не соответствует требованиям безопасности Firebase.', 'Пароль не відповідає вимогам безпеки Firebase.'))
  if (code === 'auth/popup-closed-by-user') return new Error(message(language, 'Подтверждение входа отменено.', 'Підтвердження входу скасовано.'))
  if (code) return new Error(message(language, 'Действие не выполнено. Проверьте данные или войдите в тот же аккаунт снова.', 'Дію не виконано. Перевірте дані або увійдіть до того самого акаунта знову.'))
  return error instanceof Error ? error : new Error(message(language, 'Не удалось выполнить действие.', 'Не вдалося виконати дію.'))
}
function cleanEmail(value: string, language: Language) {
  const clean = value.trim()
  if (clean.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new Error(message(language, 'Введите корректный email.', 'Введіть коректний email.'))
  return clean
}
function currentAccount(uid: string, language: Language): User {
  const user = firebaseAuth.currentUser
  if (!uid || !user || user.isAnonymous || user.uid !== uid) throw new Error(message(language, 'Войдите именно в облачный аккаунт этого профиля. Гостю привязка недоступна.', 'Увійдіть саме до хмарного акаунта цього профілю. Гостю прив’язка недоступна.'))
  return user
}
async function freshAccount(uid: string, language: Language) {
  await firebaseAuth.authStateReady()
  const user = currentAccount(uid, language)
  await reload(user)
  currentAccount(uid, language)
  return user
}
async function requireRecent(user: User, language: Language) {
  const token = await user.getIdTokenResult()
  const age = Date.now() - Date.parse(token.authTime)
  currentAccount(user.uid, language)
  if (!Number.isFinite(age) || age < -30_000 || age > 5 * 60_000) throw Object.assign(new Error('Recent sign-in required'), { code: 'auth/requires-recent-login' })
}
function state(user: User): AccountEmailState {
  return {
    email: user.email || '', verified: user.emailVerified,
    hasPassword: user.providerData.some(item => item.providerId === 'password'),
    providers: user.providerData.map(item => item.providerId).filter((id): id is EmailReauthProvider => ['google.com', 'github.com', 'password'].includes(id)),
  }
}
export function watchAccountSession(callback: () => void) { return onAuthStateChanged(firebaseAuth, callback) }
export async function loadAccountEmail(uid: string, language: Language): Promise<AccountEmailState> {
  try { return state(await freshAccount(uid, language)) } catch (error) { throw emailError(error, language) }
}
export async function requestAccountEmail(uid: string, email: string, language: Language) {
  const clean = cleanEmail(email, language)
  try {
    const user = await freshAccount(uid, language)
    await requireRecent(user, language)
    firebaseAuth.languageCode = language
    if (user.email?.toLowerCase() === clean.toLowerCase()) {
      if (user.emailVerified) throw new Error(message(language, 'Этот email уже подтверждён.', 'Цей email уже підтверджено.'))
      await sendEmailVerification(user)
    } else {
      // Do not change any local identity or email before Firebase verifies ownership.
      await verifyBeforeUpdateEmail(user, clean)
    }
    currentAccount(uid, language)
  } catch (error) { throw emailError(error, language) }
}
export async function addAccountEmailPassword(uid: string, password: string, confirmation: string, language: Language) {
  if (password.length < 8 || password.length > 4096) throw new Error(message(language, 'Пароль должен содержать минимум 8 символов.', 'Пароль має містити щонайменше 8 символів.'))
  if (password !== confirmation) throw new Error(message(language, 'Пароли не совпадают.', 'Паролі не збігаються.'))
  try {
    const user = await freshAccount(uid, language)
    if (!user.email || !user.emailVerified) throw new Error(message(language, 'Сначала подтвердите email по ссылке в письме.', 'Спочатку підтвердьте email за посиланням у листі.'))
    if (state(user).hasPassword) throw new Error(message(language, 'Вход по email уже включён. Для смены пароля используйте восстановление.', 'Вхід через email уже ввімкнено. Для зміни пароля скористайтеся відновленням.'))
    await requireRecent(user, language)
    // The email already belongs to this verified user. Set their password in
    // place; never sign up a second user or merge accounts by email address.
    await updatePassword(user, password)
    currentAccount(uid, language)
    await reload(user)
    currentAccount(uid, language)
    if (!state(user).hasPassword) throw new Error(message(language, 'Не удалось подтвердить включение входа по email. Обновите статус аккаунта.', 'Не вдалося підтвердити ввімкнення входу через email. Оновіть статус акаунта.'))
    return state(user)
  } catch (error) { throw emailError(error, language) }
}
export async function confirmAccountSession(uid: string, provider: EmailReauthProvider, password: string, language: Language) {
  try {
    const user = currentAccount(uid, language)
    if (!state(user).providers.includes(provider)) throw new Error(message(language, 'Этот способ не привязан к вашему аккаунту.', 'Цей спосіб не прив’язано до вашого акаунта.'))
    if (provider === 'password') {
      if (!user.email || !password) throw new Error(message(language, 'Введите текущий пароль.', 'Введіть поточний пароль.'))
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password))
    } else {
      if (Capacitor.isNativePlatform()) throw new Error(message(language, 'На Android подтвердите вход через повторный вход в тот же аккаунт.', 'На Android підтвердьте вхід повторним входом до того самого акаунта.'))
      await reauthenticateWithPopup(user, provider === 'google.com' ? new GoogleAuthProvider() : new GithubAuthProvider())
    }
    currentAccount(uid, language)
  } catch (error) { throw emailError(error, language) }
}
export async function resetCloudPassword(email: string, language: Language = 'uk') {
  const clean = cleanEmail(email, language)
  try {
    firebaseAuth.languageCode = language
    await sendPasswordResetEmail(firebaseAuth, clean)
  } catch (error) {
    // The visible result must not reveal whether someone owns an account here.
    if (errorCode(error) !== 'auth/user-not-found') throw emailError(error, language)
  }
}
