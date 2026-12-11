import { Capacitor, registerPlugin } from '@capacitor/core'
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth'
import { useAppStore } from '../store/useAppStore'
import { firebaseAuth } from './firebase'
import { createGoogleAuthNonce, friendlyFirebaseError, googleAuthConfig, loginWithGoogleIdToken, readyLoginForFirebaseUser } from './sync'

interface NativeGoogleAuthPlugin {
  signIn(options: { serverClientId: string; nonce: string }): Promise<{ idToken: string; email?: string; displayName?: string }>
}

const nativeGoogleAuth = registerPlugin<NativeGoogleAuthPlugin>('GoogleAuth')

export async function signInWithGoogle(_serverUrl = '') {
  if (!Capacitor.isNativePlatform()) {
    try {
      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: 'select_account' })
      return readyLoginForFirebaseUser((await signInWithPopup(firebaseAuth, provider)).user)
    } catch (error) {
      throw new Error(friendlyFirebaseError(error))
    }
  }
  const config = await googleAuthConfig()
  if (!config.clientId) throw new Error('Google Client ID не настроен')
  const { nonce } = await createGoogleAuthNonce()
  let result
  try {
    result = await nativeGoogleAuth.signIn({ serverClientId: config.clientId, nonce })
  } catch (error) {
    const ru = useAppStore.getState().language === 'ru'
    const messages: Record<string,string> = {
      GOOGLE_CANCELLED: ru ? 'Вход отменён.' : 'Вхід скасовано.',
      GOOGLE_REAUTH: ru ? 'Подтверди аккаунт Google в настройках Android и повтори вход.' : 'Підтвердь обліковий запис Google в налаштуваннях Android і повтори вхід.',
      GOOGLE_CONFIG: ru ? 'Google не распознал эту сборку. Проверь регистрацию подписи Android в настройках проекта Firebase.' : 'Google не розпізнав цю збірку. Перевір реєстрацію підпису Android у налаштуваннях проєкту Firebase.',
    }
    throw new Error(messages[(error as {code?:string})?.code ?? ''] ?? (ru ? 'Не удалось войти через Google. Проверь подключение и доступность сервисов Google Play.' : 'Не вдалося увійти через Google. Перевір з’єднання та доступність сервісів Google Play.'))
  }
  return loginWithGoogleIdToken({ idToken: result.idToken })
}
