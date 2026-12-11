import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { onAuthStateChanged } from 'firebase/auth'
import { firebaseAuth, firestore } from './firebase'
import { ACTIVE_WINDOW_MS, countRecentActivity, type ActivityHeartbeat } from './activityMetrics'

export interface LiveActivityState {
  count: number | null
  status: 'loading' | 'live' | 'offline' | 'error'
  updatedAt: number
  error?: string
}

// Reuse existing presence heartbeats; do not introduce guest tracking or expose
// a list of people. Firestore's existing appAdmin rule controls this query.
export function subscribeLiveActivity(onChange: (state: LiveActivityState) => void) {
  let records: ActivityHeartbeat[] = []
  let current: LiveActivityState = { count: null, status: 'loading', updatedAt: 0 }
  let unsubscribe = () => {}
  let disposed = false
  let generation = 0
  const publish = () => {
    if (disposed) return
    onChange({ ...current, count: current.status === 'live' && navigator.onLine ? countRecentActivity(records) : null,
      status: navigator.onLine ? current.status : 'offline' })
  }
  const listen = () => {
    const version = ++generation
    unsubscribe()
    if (!firebaseAuth.currentUser) { current = { count: null, status: 'error', updatedAt: 0, error: 'auth' }; publish(); return }
    current = { count: null, status: 'loading', updatedAt: 0 }
    publish()
    const recent = query(collection(firestore, 'publicProfiles'), where('lastSeenAt', '>=', new Date(Date.now() - ACTIVE_WINDOW_MS).toISOString()))
    unsubscribe = onSnapshot(recent, { includeMetadataChanges: true }, (snapshot) => {
      if (disposed || generation !== version) return
      records = snapshot.docs.map((item) => ({ id: item.id, lastSeenAt: String(item.data().lastSeenAt ?? '') }))
      current = { count: null, status: snapshot.metadata.fromCache ? 'loading' : 'live', updatedAt: snapshot.metadata.fromCache ? 0 : Date.now() }
      publish()
    }, (error) => {
      if (disposed || generation !== version) return
      current = { count: null, status: 'error', updatedAt: 0, error: error.code }
      publish()
    })
  }
  const authOff = onAuthStateChanged(firebaseAuth, listen)
  const expireTimer = window.setInterval(publish, 5_000)
  const queryTimer = window.setInterval(listen, 60_000)
  window.addEventListener('online', listen)
  window.addEventListener('offline', publish)
  return () => {
    disposed = true; generation++; unsubscribe(); authOff()
    clearInterval(expireTimer); clearInterval(queryTimer)
    window.removeEventListener('online', listen); window.removeEventListener('offline', publish)
  }
}
