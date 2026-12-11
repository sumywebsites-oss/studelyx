import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, Check, Cloud, Download, RefreshCw, ShieldCheck, Unplug, Upload } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { db } from '../database/db'
import { disconnectSync, forceDownload, forceUpload, linkReadyAccountToProfile, registerAndLinkProfile, loginToAccount, restoreProfileFromAccount, type ReadyAccountLogin, SyncError, syncNow } from '../services/sync'
import type { Language } from '../types'
import { TrustedDevicesPanel } from './TrustedDevicesPanel'
import { signInWithGoogle } from '../services/googleAuth'
import { signInWithAccountProvider, type AccountProvider } from '../services/accountAuth'
import { AuthProviderLogo } from './AuthProviderLogo'
import { availableAccountProviders } from '../services/accountProviders'
import { PasswordResetDialog } from './PasswordResetDialog'
import { useAppStore } from '../store/useAppStore'
import { AccountEmailPanel } from './AccountEmailPanel'

export function CloudSyncCard({ userId, language, name }: { userId: string; language: Language; name: string }) {
  const account = useLiveQuery(async () => (await db.syncAccounts.where('userId').equals(userId).first()) ?? null, [userId])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [conflict, setConflict] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [mode,setMode] = useState<'login'|'register'>('login')
  const [login,setLogin] = useState<ReadyAccountLogin | null>(null)
  const selectUser = useAppStore(state=>state.selectUser)
  const ru = language === 'ru'
  const loginMode = mode === 'login'
  const text = (r:string,u:string) => ru ? r : u
  const run = async (operation: () => Promise<unknown>, success: string) => {
    setBusy(true); setMessage(''); setConflict(false)
    try { await operation(); setMessage(success) }
    catch (error) {
      setConflict(error instanceof SyncError && Boolean(error.payload?.conflict))
      setMessage(error instanceof Error ? error.message : (ru ? 'Ошибка синхронизации' : 'Помилка синхронізації'))
    } finally { setBusy(false) }
  }
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const credentials = {email:String(form.get('email')), password:String(form.get('password'))}
    await run(async () => {
      if (loginMode) {
        const result = await loginToAccount(credentials)
        if (result.pairingRequired) throw new Error(text('Подтвердите вход на доверенном устройстве.', 'Підтвердьте вхід на довіреному пристрої.'))
        setLogin(result)
      } else {
        await registerAndLinkProfile({userId,name,...credentials})
      }
    }, loginMode ? '' : text('Аккаунт создан.', 'Акаунт створено.'))
  }
  const providerLogin = (provider: AccountProvider | 'google') => run(async () => {
    setLogin(provider === 'google' ? await signInWithGoogle() : await signInWithAccountProvider(provider))
  }, '')
  const restore = async (profileId:string) => {
    if (!login) return
    await run(async () => {
      if (await db.users.get(profileId) && !window.confirm(text('Заменить локальную копию выбранного профиля облачной?', 'Замінити локальну копію обраного профілю хмарною?'))) return
      await selectUser(await restoreProfileFromAccount(login,profileId))
      setLogin(null)
    }, '')
  }
  if (account === undefined) return <section className="settings-card card cloud-sync-card"><div className="cloud-loading"><RefreshCw size={18} /></div></section>
  return <section className="settings-card card cloud-sync-card">
    <header><span><Cloud size={19} /></span><div><h2>{ru ? 'Синхронизация данных' : 'Синхронізація даних'}</h2><p>{account ? account.email : (ru ? 'Профиль Studelyx на телефоне и компьютере' : 'Профіль Studelyx на телефоні та комп’ютері')}</p></div></header>
    {account ? <>
      <div className="cloud-account-state"><span><Check size={17} /></span><div><strong>{ru ? 'Профиль подключён к Firebase' : 'Профіль підключено до Firebase'}</strong><small>{account.lastSyncedAt ? `${ru ? 'Последняя синхронизация' : 'Остання синхронізація'}: ${new Intl.DateTimeFormat(ru ? 'ru-RU' : 'uk-UA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(account.lastSyncedAt))}` : (ru ? 'Ещё не синхронизировался' : 'Ще не синхронізувався')}</small></div></div>
      {message && <div className={`cloud-message ${conflict ? 'warning' : ''}`}>{conflict ? <AlertTriangle size={16} /> : <ShieldCheck size={16} />}{message}</div>}
      {conflict && <div className="cloud-conflict-actions"><button className="secondary-button" disabled={busy} onClick={() => run(() => forceDownload(userId), ru ? 'Загружена облачная копия' : 'Завантажено хмарну копію')}><Download size={15} />{ru ? 'Оставить из облака' : 'Залишити з хмари'}</button><button className="secondary-button" disabled={busy} onClick={() => run(() => forceUpload(userId), ru ? 'Загружена копия устройства' : 'Завантажено копію пристрою')}><Upload size={15} />{ru ? 'Оставить с устройства' : 'Залишити з пристрою'}</button></div>}
      <div className="data-actions"><button className="primary-button" disabled={busy} onClick={() => run(() => syncNow(userId), ru ? 'Все данные синхронизированы' : 'Усі дані синхронізовано')}><RefreshCw className={busy ? 'spin' : ''} size={16} />{busy ? (ru ? 'Синхронизация…' : 'Синхронізація…') : (ru ? 'Синхронизировать сейчас' : 'Синхронізувати зараз')}</button><button className="secondary-button" type="button" disabled={busy} onClick={() => setResetOpen(true)}>{ru ? 'Сбросить пароль' : 'Скинути пароль'}</button><button className="secondary-button danger-soft" disabled={busy} onClick={() => window.confirm(ru ? 'Отключить облако? Локальные данные останутся.' : 'Від’єднати хмару? Локальні дані залишаться.') && void disconnectSync(userId)}><Unplug size={15} />{ru ? 'Отключить' : 'Від’єднати'}</button></div>
      <AccountEmailPanel key={`${userId}:${account.accountId}`} uid={account.accountId} language={language} disabled={busy} onBusyChange={setBusy} />
      <TrustedDevicesPanel account={account} language={language} />
    </> : login ? <div className="cloud-profile-picker">
      <strong>{login.account.email}</strong>
      {login.profiles.length > 0 && <p>{text('Выберите облачный профиль для этого устройства.', 'Оберіть хмарний профіль для цього пристрою.')}</p>}
      {login.profiles.map(profile=><button type="button" key={profile.id} disabled={busy} onClick={()=>void restore(profile.id)}><span>{profile.name}</span><Download size={16}/></button>)}
      {!login.profiles.some(profile=>profile.id===userId) && <button type="button" className="primary-button" disabled={busy} onClick={()=>void run(async()=>{await linkReadyAccountToProfile(userId,login);setLogin(null)},text('Профиль подключён.', 'Профіль підключено.'))}>
        {text('Подключить текущий профиль', 'Підключити поточний профіль')} · {name}
      </button>}
      {message && <p role="alert">{message}</p>}
      <button type="button" className="secondary-button" disabled={busy} onClick={()=>{setLogin(null);setMessage('')}}>{text('Назад','Назад')}</button>
    </div> : <div className="cloud-access">
      <div className="cloud-access-modes">{(['login','register'] as const).map(option=><button key={option} type="button" disabled={busy} aria-pressed={mode===option} onClick={()=>{setMode(option);setMessage('')}}>{option==='login'?text('Вход','Вхід'):text('Регистрация','Реєстрація')}</button>)}</div>
      <form className="cloud-register-form" key={mode} onSubmit={submit}>
        <p>{loginMode ? text('Войдите, чтобы открыть облачный профиль на этом устройстве.', 'Увійдіть, щоб відкрити хмарний профіль на цьому пристрої.') : text('Создайте аккаунт для синхронизации текущего профиля.', 'Створіть акаунт для синхронізації поточного профілю.')}</p>
        <div className="cloud-provider-buttons">
          <button className="google-signin-button" type="button" disabled={busy} onClick={()=>void providerLogin('google')}><AuthProviderLogo provider="google" size={18}/>Google</button>
          {availableAccountProviders().map(provider=><button key={provider.id} className="auth-provider-button" type="button" disabled={busy} onClick={()=>void providerLogin(provider.id)}><AuthProviderLogo provider={provider.id} size={18}/>{provider.name}</button>)}
        </div>
        <span className="auth-divider">{text('или по email','або через email')}</span>
        <label><span>Email</span><input type="email" name="email" autoComplete="email" required /></label>
        <label><span>Пароль</span><input type="password" name="password" autoComplete={loginMode?'current-password':'new-password'} minLength={loginMode?undefined:8} required /></label>
        {message && <div className="cloud-message warning" role="alert"><AlertTriangle size={16}/>{message}</div>}
        <button className="primary-button" disabled={busy}>{busy?text('Подключаем…','Підключаємо…'):loginMode?text('Войти','Увійти'):text('Создать аккаунт','Створити акаунт')}</button>
        {loginMode && <button className="cloud-password-reset" type="button" disabled={busy} onClick={()=>setResetOpen(true)}>{text('Забыли пароль?', 'Забули пароль?')}</button>}
      </form>
    </div>}
    {resetOpen && <PasswordResetDialog key={userId} language={language} initialEmail={account?.email} onClose={() => setResetOpen(false)} />}
  </section>
}
