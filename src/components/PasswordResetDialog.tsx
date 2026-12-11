import { useRef, useState, type FormEvent } from 'react'
import { CheckCircle2, Mail } from 'lucide-react'
import { resetCloudPassword } from '../services/accountEmail'
import type { Language } from '../types'
import { Modal } from './Modal'

// Mount only while open, so emails and results do not leak into the next profile.
export function PasswordResetDialog({ language, initialEmail = '', onClose }: { language: Language; initialEmail?: string; onClose: () => void }) {
  const ru = language === 'ru'
  const [email, setEmail] = useState(initialEmail)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const inFlight = useRef(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (inFlight.current || sent) return
    inFlight.current = true; setBusy(true); setError('')
    try { await resetCloudPassword(email, language); setSent(true) }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { inFlight.current = false; setBusy(false) }
  }
  return <Modal open title={ru ? 'Восстановление доступа' : 'Відновлення доступу'} onClose={() => { if (!inFlight.current) onClose() }} className="account-email-modal">
    <form className="account-email-form" onSubmit={submit}>
      {sent ? <div className="account-email-notice" role="status"><CheckCircle2 size={22} /><p>{ru ? 'Если для этой почты доступно восстановление, придёт письмо со ссылкой. Проверьте также «Спам».' : 'Якщо для цієї пошти доступне відновлення, надійде лист із посиланням. Перевірте також «Спам».'}</p></div> : <>
        <p>{ru ? 'Укажите почту облачного аккаунта Studelyx. Локальный PIN и ключ восстановления профиля этим письмом не меняются.' : 'Укажіть пошту хмарного акаунта Studelyx. Локальний PIN і ключ відновлення профілю цим листом не змінюються.'}</p>
        <label><span>Email</span><input autoFocus type="email" autoComplete="email" maxLength={254} required value={email} disabled={busy} onChange={event => setEmail(event.target.value)} placeholder="name@example.com" /></label>
        <small>{ru ? 'Если вы входили через Google или GitHub и не добавляли пароль, попробуйте прежний способ входа.' : 'Якщо ви входили через Google або GitHub і не додавали пароль, спробуйте попередній спосіб входу.'}</small>
      </>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="account-email-actions">
        <button type="button" className="secondary-button" disabled={busy} onClick={onClose}>{sent ? (ru ? 'Готово' : 'Готово') : (ru ? 'Отмена' : 'Скасувати')}</button>
        {!sent && <button className="primary-button" disabled={busy}><Mail size={16} />{busy ? (ru ? 'Отправляем…' : 'Надсилаємо…') : (ru ? 'Отправить письмо' : 'Надіслати лист')}</button>}
      </div>
    </form>
  </Modal>
}
