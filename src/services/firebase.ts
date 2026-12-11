import { getApp, getApps, initializeApp } from 'firebase/app'
import { browserLocalPersistence, getAuth, onAuthStateChanged, setPersistence, type User } from 'firebase/auth'
import { collection, getDocs, getFirestore, limit, query, where } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: 'AIzaSyCHfstozDSaWW7rtKmWLoMIQZ9uUVuiFEY',
  authDomain: 'study8-503812.firebaseapp.com',
  projectId: 'study8-503812',
  storageBucket: 'study8-503812.firebasestorage.app',
  messagingSenderId: '784275173153',
  appId: '1:784275173153:web:e5675a27fafee3fdf49860',
}

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig)
export const firebaseAuth = getAuth(firebaseApp)
export const firestore = getFirestore(firebaseApp)

void setPersistence(firebaseAuth, browserLocalPersistence).catch(() => undefined)

let authReady: Promise<User | null> | null = null

export function waitForFirebaseAuth() {
  if (firebaseAuth.currentUser) return Promise.resolve(firebaseAuth.currentUser)
  if (!authReady) {
    authReady = new Promise((resolve) => {
      const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
        unsubscribe()
        resolve(user)
      })
    })
  }
  return authReady
}

export async function requireFirebaseUser(expectedUid?: string) {
  const user = firebaseAuth.currentUser ?? await waitForFirebaseAuth()
  if (!user) throw new Error('Войдите в аккаунт Firebase снова')
  if (expectedUid && user.uid !== expectedUid) throw new Error('В приложении открыт другой Google-аккаунт')
  return user
}

export const FIREBASE_SERVER_URL = 'firebase://study8-503812'
export const FIREBASE_WEB_CLIENT_ID = '784275173153-vsgo4vainhnelv4p0n004pho74pj6302.apps.googleusercontent.com'

export interface FirebaseConnectionReport {
  authReady: boolean
  userEmail: string
  firestoreReady: boolean
  firestoreMessage: string
  checkedAt: string
}

export async function checkFirebaseConnection(): Promise<FirebaseConnectionReport> {
  const user = firebaseAuth.currentUser ?? await waitForFirebaseAuth()
  try {
    const result = await getDocs(query(collection(firestore, 'appContent'), where('status', '==', 'published'), limit(1)))
    return {
      authReady: Boolean(user),
      userEmail: user?.email ?? '',
      firestoreReady: true,
      firestoreMessage: result.empty ? 'Соединение работает · публикаций пока нет' : 'Соединение работает · облачные публикации доступны',
      checkedAt: new Date().toISOString(),
    }
  } catch (error) {
    const code = typeof error === 'object' && error && 'code' in error ? String((error as { code: unknown }).code) : ''
    return {
      authReady: Boolean(user),
      userEmail: user?.email ?? '',
      firestoreReady: false,
      firestoreMessage: code.includes('permission-denied') ? 'Правила Firestore ещё не опубликованы' : error instanceof Error ? error.message : 'Firebase недоступен',
      checkedAt: new Date().toISOString(),
    }
  }
}
