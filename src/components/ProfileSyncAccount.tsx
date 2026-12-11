import { useLiveQuery } from 'dexie-react-hooks'
import { AtSign, Check, Cloud, RefreshCw, Repeat2 } from 'lucide-react'
import { useState } from 'react'
import { db } from '../database/db'
import { signInWithGoogle } from '../services/googleAuth'
import { linkReadyAccountToProfile } from '../services/sync'
import type { Language } from '../types'

export function ProfileSyncAccount({ userId, language }: { userId: string; language: Language }) {
  const account = useLiveQuery(
    async () => (await db.syncAccounts.where('userId').equals(userId).first()) ?? null,
    [userId],
  )
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const ru = language === 'ru'

  const changeAccount = async () => {
    if (account && !window.confirm(
      ru
        ? `Переключить синхронизацию с ${account.email} на другой Google-аккаунт? Текущий локальный профиль будет скопирован в новый аккаунт.`
        : `Перемкнути синхронізацію з ${account.email} на інший Google-акаунт? Поточний локальний профіль буде скопійовано в новий акаунт.`,
    )) return

    setBusy(true)
    setMessage('')
    setError(false)
    try {
      const login = await signInWithGoogle()
      await linkReadyAccountToProfile(userId, login)
      setMessage(ru ? `Синхронизация перенесена на ${login.account.email}` : `Синхронізацію перенесено на ${login.account.email}`)
    } catch (reason) {
      setError(true)
      setMessage(reason instanceof Error ? reason.message : (ru ? 'Не удалось сменить аккаунт' : 'Не вдалося змінити акаунт'))
    } finally {
      setBusy(false)
    }
  }

  if (account === undefined) return null

  return <div className="profile-sync-account">
    <span className="profile-sync-account-icon">{account ? <AtSign size={18} /> : <Cloud size={18} />}</span>
    <div className="profile-sync-account-copy">
      <small>{ru ? 'Электронная почта синхронизации' : 'Електронна пошта синхронізації'}</small>
      <strong>{account?.email || (ru ? 'Google-аккаунт не подключён' : 'Google-акаунт не підключено')}</strong>
      <p>{account
        ? (ru ? 'Чтобы использовать другую почту, выберите другой Google-аккаунт.' : 'Щоб використовувати іншу пошту, оберіть інший Google-акаунт.')
        : (ru ? 'Подключите Google, чтобы восстановить профиль на другом устройстве.' : 'Підключіть Google, щоб відновити профіль на іншому пристрої.')}</p>
    </div>
    <button type="button" className="secondary-button" disabled={busy} onClick={() => void changeAccount()}>
      {busy ? <RefreshCw className="spin" size={15} /> : account ? <Repeat2 size={15} /> : <Cloud size={15} />}
      {busy ? (ru ? 'Подключаем…' : 'Підключаємо…') : account ? (ru ? 'Сменить аккаунт' : 'Змінити акаунт') : (ru ? 'Подключить Google' : 'Підключити Google')}
    </button>
    {message && <div className={`profile-sync-account-message${error ? ' error' : ''}`}>
      {!error && <Check size={14} />}{message}
    </div>}
  </div>
}
