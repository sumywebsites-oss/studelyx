import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, useLocation, useNavigate } from 'react-router-dom'
import { GithubAuthProvider, GoogleAuthProvider, onIdTokenChanged, signInWithEmailAndPassword, signInWithPopup, signOut } from 'firebase/auth'
import { LogOut, ShieldCheck } from 'lucide-react'
import { availableAccountProviders } from '../services/accountProviders'
import { signInWithDiscord } from '../services/discordAuth'
import { AdminPage } from '../pages/AdminPage'
import { firebaseAuth } from '../services/firebase'
import { canManageAdminContentAsync } from '../services/contentAdmin'
import { db, seedDatabase } from '../database/db'
import { createUserProfile } from '../services/setup'
import { useAppStore } from '../store/useAppStore'
import '../index.css'
import './panel.css'

const StudentPreview = lazy(() => import('../routes/DesktopRoutes').then(module => ({default: module.StudelyxRoutes})))

async function prepareWorkspace(uid: string) {
  await seedDatabase()
  const key = 'studelyx-admin-workspace-' + uid
  const saved = localStorage.getItem(key)
  if (saved && await db.users.get(saved)) return saved
  const id = await createUserProfile({name: 'Studelyx Admin', grade: 8, language: 'uk', theme: 'dark', includeBooks: false, includeSources: false})
  localStorage.setItem(key, id)
  return id
}

function WebAdmin() {
  const [status, setStatus] = useState<'loading'|'login'|'denied'|'ready'|'error'>('loading')
  const [workspace, setWorkspace] = useState('')
  const activeProfile = useAppStore(state => state.userId)
  const location = useLocation()
  const navigate = useNavigate()
  const preview = Boolean(workspace && (activeProfile !== workspace || location.pathname !== '/'))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => {
    let generation = 0
    const stop = onIdTokenChanged(firebaseAuth, async user => {
      const run = ++generation
      setMessage('')
      setStatus(user ? 'loading' : 'login')
      if (!user) return
      const current = () => generation === run && firebaseAuth.currentUser?.uid === user.uid
      try {
        const allowed = await canManageAdminContentAsync()
        if (!current()) return
        if (!allowed) { setStatus('denied'); return }
        const id = await prepareWorkspace(user.uid)
        if (!current()) return
        await useAppStore.getState().selectUser(id)
        if (current()) {setWorkspace(id); setStatus('ready')}
      } catch { if (current()) setStatus('error') }
    })
    return () => { generation++; stop() }
  }, [])
  async function login(event?: FormEvent<HTMLFormElement>, provider: 'google'|'github'|'discord' = 'google') {
    event?.preventDefault()
    const fields = event ? new FormData(event.currentTarget) : null
    setBusy(true); setMessage('')
    try {
      if (fields) await signInWithEmailAndPassword(firebaseAuth, String(fields.get('email')).trim(), String(fields.get('password')))
      else if (provider === 'discord') await signInWithDiscord()
      else await signInWithPopup(firebaseAuth, provider === 'github' ? new GithubAuthProvider() : new GoogleAuthProvider())
    } catch { setMessage('Вхід не завершено. Перевірте облікові дані та підключення.') }
    finally { setBusy(false) }
  }
  async function returnToPanel() {
    await useAppStore.getState().selectUser(workspace)
    navigate('/', {replace:true})
  }
  if (status === 'ready' && !preview) return <AdminPage onSignOut={() => void signOut(firebaseAuth)}/>
  return <main className="web-admin">
    <header><strong><ShieldCheck size={20}/>Studelyx Admin</strong>{status === 'ready' && preview && <button className="secondary-button" onClick={() => void returnToPanel()}>До панелі</button>}{firebaseAuth.currentUser && <button className="secondary-button" onClick={() => void signOut(firebaseAuth)}><LogOut size={16}/>Вийти</button>}</header>
    {status === 'ready' ? (<Suspense fallback={<p>Завантаження…</p>}><StudentPreview/></Suspense>) : <section className="card admin-access">
      {status === 'login' ? <><h1>Вхід адміністратора</h1><form onSubmit={login}>
        <label>Електронна пошта<input name="email" type="email" required autoComplete="username"/></label>
        <label>Пароль<input name="password" type="password" required autoComplete="current-password"/></label>
        <button className="primary-button" disabled={busy}>Увійти</button>
        <button type="button" className="secondary-button" disabled={busy} onClick={() => void login()}>Увійти через Google</button>
        {availableAccountProviders().filter(p => p.id === 'github' || p.id === 'discord').map(p => <button key={p.id} type="button" className="secondary-button" disabled={busy} onClick={() => void login(undefined, p.id === 'discord' ? 'discord' : 'github')}>Увійти через {p.name}</button>)}
      </form></> : <p role="status">{status === 'denied' ? 'Для цього акаунта немає доступу адміністратора.' : status === 'error' ? 'Не вдалося відкрити робочу область. Оновіть сторінку, щоб повторити.' : 'Перевіряємо доступ…'}</p>}
      {message && <p role="alert">{message}</p>}
    </section>}
  </main>
}
createRoot(document.getElementById('root')!).render(<HashRouter><WebAdmin/></HashRouter>)
