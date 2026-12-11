import { CircleUserRound, Cloud, Download, LogIn, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Modal } from './Modal'
import { PasswordResetDialog } from './PasswordResetDialog'
import { AuthProviderLogo } from './AuthProviderLogo'
import { availableAccountProviders } from '../services/accountProviders'
import { signInWithAccountProvider, type AccountProvider } from '../services/accountAuth'
import { loginToAccount, restoreProfileFromAccount, SyncError, type ReadyAccountLogin } from '../services/sync'
import type { Language } from '../types'
import { signInWithGoogle } from '../services/googleAuth'

export function CloudRestore({ language, onRestored, trigger }: { language: Language; onRestored: (userId: string) => void | Promise<void>; trigger?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [login, setLogin] = useState<ReadyAccountLogin | null>(null)
  const ru = language === 'ru'
  const acceptLogin = (result: ReadyAccountLogin) => {
    if (!result.profiles.length) throw new SyncError(ru ? 'В аккаунте пока нет сохранённых профилей' : 'В акаунті ще немає збережених профілів', 404)
    setLogin(result)
  }
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('')
    const form = new FormData(event.currentTarget)
    try { acceptLogin(await loginToAccount({ email: String(form.get('email')), password: String(form.get('password')) }) as ReadyAccountLogin) }
    catch (reason) { setError(reason instanceof Error ? reason.message : (ru ? 'Не удалось войти' : 'Не вдалося увійти')) }
    finally { setBusy(false) }
  }
  const googleLogin = async () => {
    setBusy(true); setError('')
    try { acceptLogin(await signInWithGoogle() as ReadyAccountLogin) }
    catch (reason) { setError(reason instanceof Error ? reason.message : (ru ? 'Не удалось войти через Google' : 'Не вдалося увійти через Google')) }
    finally { setBusy(false) }
  }
  const providerLogin = async (provider: AccountProvider) => {
    setBusy(true); setError('')
    try { acceptLogin(await signInWithAccountProvider(provider)) }
    catch (reason) { setError(reason instanceof Error ? reason.message : (ru ? 'Не удалось войти' : 'Не вдалося увійти')) }
    finally { setBusy(false) }
  }
  const restore = async (profileId: string) => {
    if (!login) return
    setBusy(true); setError('')
    try { const userId = await restoreProfileFromAccount(login, profileId); await onRestored(userId); setOpen(false) }
    catch (reason) { setError(reason instanceof Error ? reason.message : (ru ? 'Не удалось загрузить профиль' : 'Не вдалося завантажити профіль')) }
    finally { setBusy(false) }
  }
  return <>
    <span onClick={() => setOpen(true)}>{trigger ?? <button className="secondary-button cloud-restore-trigger"><Cloud size={17} />{ru ? 'Войти на новом устройстве' : 'Увійти на новому пристрої'}</button>}</span>
    <Modal open={open && !resetOpen} onClose={() => !busy && setOpen(false)} title={ru ? 'Облачный профиль Studelyx' : 'Хмарний профіль Studelyx'}>
      {!login ? <form className="cloud-login-form" onSubmit={submit}>
        <span className="cloud-login-icon"><Cloud size={23} /></span>
        <p>{ru ? 'Войдите в тот же аккаунт Firebase, который подключён на другом устройстве.' : 'Увійдіть у той самий акаунт Firebase, який підключено на іншому пристрої.'}</p>
        <button className="google-signin-button" type="button" disabled={busy} onClick={() => void googleLogin()}><CircleUserRound size={17} />{ru ? 'Продолжить с Google' : 'Продовжити з Google'}</button>
        <span className="auth-divider">{ru ? 'или через email' : 'або через email'}</span>
        <div className="cloud-provider-buttons">{availableAccountProviders().map(provider => <button key={provider.id} type="button" className={`auth-provider-button ${provider.id}`} aria-label={provider.name} title={provider.name} disabled={busy} onClick={() => void providerLogin(provider.id)}><AuthProviderLogo provider={provider.id} size={22} /></button>)}</div>
        <label><span>Email</span><input name="email" type="email" autoComplete="email" required /></label>
        <label><span>{ru ? 'Пароль' : 'Пароль'}</span><input name="password" type="password" autoComplete="current-password" required /></label>
        <small><ShieldCheck size={13} />{ru ? 'Google защищает вход и данные аккаунта.' : 'Google захищає вхід і дані акаунта.'}</small>
        {error && <p className="form-error">{error}</p>}
        <button className="primary-button" disabled={busy}><LogIn size={16} />{busy ? (ru ? 'Входим…' : 'Входимо…') : (ru ? 'Войти' : 'Увійти')}</button>
        <button type="button" className="cloud-password-reset" disabled={busy} onClick={() => setResetOpen(true)}>{ru ? 'Забыли пароль?' : 'Забули пароль?'}</button>
      </form> : <div className="cloud-profile-picker">
        <p>{ru ? 'Выберите профиль для этого устройства:' : 'Оберіть профіль для цього пристрою:'}</p>
        {login.profiles.map((profile) => <button key={profile.id} disabled={busy} onClick={() => void restore(profile.id)}><span><strong>{profile.name}</strong><small>{new Intl.DateTimeFormat(ru ? 'ru-RU' : 'uk-UA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(profile.updatedAt))}</small></span><Download size={17} /></button>)}
        {error && <p className="form-error">{error}</p>}
      </div>}
    </Modal>
    {resetOpen && <PasswordResetDialog language={language} onClose={() => setResetOpen(false)} />}
  </>
}
