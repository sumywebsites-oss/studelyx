import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CheckCircle2, KeyRound, Mail, RefreshCw, ShieldCheck } from 'lucide-react'
import { db } from '../database/db'
import {
  addAccountEmailPassword, confirmAccountSession, loadAccountEmail, requestAccountEmail,
  watchAccountSession, type AccountEmailState, type EmailReauthProvider,
} from '../services/accountEmail'
import type { Language } from '../types'

export function AccountEmailPanel({ uid, language, disabled, onBusyChange }: { uid: string; language: Language; disabled: boolean; onBusyChange: (value: boolean) => void }) {
  const ru = language === 'ru'
  const [account, setAccount] = useState<AccountEmailState | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const inFlight = useRef(false)
  const loadVersion = useRef(0)

  useEffect(() => {
    let active = true
    const generation = loadVersion
    const unsubscribe = watchAccountSession(() => {
      const version = ++generation.current
      setAccount(null); setEmail(''); setPassword(''); setConfirmation(''); setCurrentPassword(''); setMessage('')
      void loadAccountEmail(uid, language).then(next => {
        if (active && version === generation.current) { setAccount(next); setEmail(next.email); setError('') }
      }).catch(reason => { if (active && version === generation.current) setError((reason as Error).message) })
    })
    return () => { active = false; ++generation.current; unsubscribe() }
  }, [uid, language])
  useEffect(() => {
    if (!cooldown) return
    const timer = window.setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  const run = async (operation: () => Promise<unknown>, success: string) => {
    if (inFlight.current || disabled) return
    inFlight.current = true; onBusyChange(true); setMessage(''); setError('')
    try { await operation(); setMessage(success) }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { inFlight.current = false; onBusyChange(false); setPassword(''); setConfirmation(''); setCurrentPassword('') }
  }
  const refresh = () => run(async () => {
    const version = ++loadVersion.current
    const next = await loadAccountEmail(uid, language)
    if (version !== loadVersion.current) return
    setAccount(next); setEmail(next.email)
    // Only refresh cached contact metadata for this authenticated UID; never re-link profiles.
    await db.syncAccounts.where('accountId').equals(uid).modify({ email: next.email })
  }, ru ? 'Статус почты обновлён.' : 'Статус пошти оновлено.')
  const sendVerification = (event: FormEvent) => {
    event.preventDefault()
    if (cooldown) return
    void run(async () => { await requestAccountEmail(uid, email, language); setCooldown(60) }, ru ? 'Письмо отправлено. Откройте ссылку в почте, затем нажмите «Проверить подтверждение».' : 'Лист надіслано. Відкрийте посилання в пошті, потім натисніть «Перевірити підтвердження».')
  }
  const addPassword = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => setAccount(await addAccountEmailPassword(uid, password, confirmation, language)), ru ? 'Вход по email добавлен к этому аккаунту. Профиль и данные остались прежними.' : 'Вхід через email додано до цього акаунта. Профіль і дані залишилися тими самими.')
  }
  const confirm = (provider: EmailReauthProvider) => run(() => confirmAccountSession(uid, provider, currentPassword, language), ru ? 'Вход подтверждён. Теперь можно привязать почту или добавить пароль.' : 'Вхід підтверджено. Тепер можна прив’язати пошту або додати пароль.')

  return <section className="account-email-panel" aria-label={ru ? 'Email и восстановление' : 'Email і відновлення'}>
    <div className="account-email-heading"><Mail size={18} /><h3>{ru ? 'Email и восстановление' : 'Email і відновлення'}</h3></div>
    <p>{ru ? 'Почта для входа в тот же аккаунт. Она не публикуется в сообществе. Это не отдельный резервный адрес.' : 'Пошта для входу до того самого акаунта. Вона не публікується у спільноті. Це не окрема резервна адреса.'}</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="account-email-status" role="status">{message}</p>}
    {!account ? <button type="button" className="secondary-button" disabled={disabled} onClick={() => void refresh()}><RefreshCw size={15} />{ru ? 'Проверить аккаунт' : 'Перевірити акаунт'}</button> : <>
      <div className="account-email-badges"><span><ShieldCheck size={15} />{account.verified ? (ru ? 'Почта подтверждена' : 'Пошту підтверджено') : (ru ? 'Почта не подтверждена' : 'Пошту не підтверджено')}</span><span><KeyRound size={15} />{account.hasPassword ? (ru ? 'Вход по email включён' : 'Вхід через email увімкнено') : (ru ? 'Пароль ещё не добавлен' : 'Пароль ще не додано')}</span></div>
      <form className="account-email-fields" onSubmit={sendVerification}>
        <label><span>Email</span><input type="email" autoComplete="email" required maxLength={254} value={email} disabled={disabled} onChange={event => setEmail(event.target.value)} placeholder="name@example.com" /></label>
        <div className="account-email-actions"><button className="secondary-button" disabled={disabled || cooldown > 0 || (account.verified && email.trim().toLowerCase() === account.email.toLowerCase())}><Mail size={15} />{cooldown ? `${cooldown} ${ru ? 'с' : 'с'}` : (ru ? 'Подтвердить почту письмом' : 'Підтвердити пошту листом')}</button><button type="button" className="secondary-button" disabled={disabled} onClick={() => void refresh()}><RefreshCw size={15} />{ru ? 'Проверить подтверждение' : 'Перевірити підтвердження'}</button></div>
        <small>{ru ? 'При смене адреса старый остаётся действующим до подтверждения нового.' : 'Під час зміни адреси стара залишається чинною до підтвердження нової.'}</small>
      </form>
      {!account.hasPassword && account.verified && !!account.email && <form className="account-email-fields" onSubmit={addPassword}>
        <p>{ru ? `Добавить вход с паролем для ${account.email}` : `Додати вхід із паролем для ${account.email}`}</p>
        <label><span>{ru ? 'Новый пароль' : 'Новий пароль'}</span><input type="password" autoComplete="new-password" minLength={8} maxLength={4096} required disabled={disabled} value={password} onChange={event => setPassword(event.target.value)} /></label>
        <label><span>{ru ? 'Повторите пароль' : 'Повторіть пароль'}</span><input type="password" autoComplete="new-password" minLength={8} maxLength={4096} required disabled={disabled} value={confirmation} onChange={event => setConfirmation(event.target.value)} /></label>
        <button className="primary-button" disabled={disabled}><CheckCircle2 size={16} />{ru ? 'Добавить вход по email' : 'Додати вхід через email'}</button>
      </form>}
      <details className="account-email-reauth"><summary><ShieldCheck size={15} />{ru ? 'Подтвердить вход перед изменениями' : 'Підтвердити вхід перед змінами'}</summary>
        <p>{ru ? 'Нужно после долгого перерыва. Выберите тот же аккаунт в окне подтверждения.' : 'Потрібно після тривалої перерви. Виберіть той самий акаунт у вікні підтвердження.'}</p>
        <div className="account-email-actions">{account.providers.filter(provider => provider !== 'password').map(provider => <button type="button" className="secondary-button" key={provider} disabled={disabled} onClick={() => void confirm(provider)}>{provider === 'google.com' ? 'Google' : 'GitHub'}</button>)}</div>
        {account.hasPassword && <form className="account-email-fields" onSubmit={event => { event.preventDefault(); void confirm('password') }}><label><span>{ru ? 'Текущий пароль' : 'Поточний пароль'}</span><input type="password" autoComplete="current-password" required disabled={disabled} value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} /></label><button className="secondary-button" disabled={disabled}>{ru ? 'Подтвердить пароль' : 'Підтвердити пароль'}</button></form>}
        {!account.providers.length && <small>{ru ? 'Войдите повторно прежним способом, затем вернитесь сюда.' : 'Увійдіть повторно попереднім способом, потім поверніться сюди.'}</small>}
      </details>
    </>}
  </section>
}
