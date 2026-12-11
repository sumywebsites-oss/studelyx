import {
  GithubAuthProvider,
  TwitterAuthProvider,
  OAuthProvider,
  signInWithPopup,
} from 'firebase/auth'
import { firebaseAuth } from './firebase'
import { friendlyFirebaseError, readyLoginForFirebaseUser } from './sync'
import { signInWithDiscord } from './discordAuth'
import { Capacitor } from '@capacitor/core'
import { availableAccountProviders, type AccountProvider } from './accountProviders'

export type { AccountProvider } from './accountProviders'

async function popup(provider: GithubAuthProvider | OAuthProvider | TwitterAuthProvider) {
  if (Capacitor.isNativePlatform()) throw new Error('Этот способ входа пока не подключён в Android. Используйте Google/email. Настройка Firebase сама по себе не включает нативный вход. / Цей спосіб входу ще не підключено в Android.')
  try {
    return await readyLoginForFirebaseUser((await signInWithPopup(firebaseAuth, provider)).user)
  } catch (error) {
    throw new Error(friendlyFirebaseError(error))
  }
}

export function signInWithMicrosoft() {
  const provider = new OAuthProvider('microsoft.com')
  provider.setCustomParameters({ prompt: 'select_account' })
  return popup(provider)
}

export async function signInWithFacebook(): Promise<never> {
  throw new Error('Подключение Facebook отложено. Используйте Google, GitHub или email. / Підключення Facebook відкладено.')
}
export function signInWithGitHub() {
  // Identity only: do not request access to repositories, organizations or workflows.
  return popup(new GithubAuthProvider())
}
export function signInWithX() {
  if (Capacitor.isNativePlatform()) return Promise.reject(new Error('Вход X пока доступен в браузере и Windows; Android ещё не подключён.'))
  return popup(new TwitterAuthProvider())
}
export async function signInWithAccountProvider(provider: AccountProvider) {
  if (!availableAccountProviders().some(item => item.id === provider)) {
    throw new Error('Этот способ входа пока недоступен. Используйте доступные кнопки или email. / Цей спосіб входу поки недоступний.')
  }
  return ({ github: signInWithGitHub, microsoft: signInWithMicrosoft, facebook: signInWithFacebook, discord: signInWithDiscord, x: signInWithX })[provider]()
}
