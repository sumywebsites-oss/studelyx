import { Check, CloudDownload, Copy, ExternalLink, LoaderCircle, LogOut, Settings2, ShieldCheck, Video } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  disconnectTeams,
  getTeamsConnectionState,
  getTeamsLoginStatus,
  openMicrosoftTeams,
  saveTeamsConfiguration,
  startTeamsLogin,
  syncTeamsAssignments,
  teamsDesktopAvailable,
  type TeamsConnectionState,
  type TeamsDeviceCode,
} from '../services/teams'
import type { Language } from '../types'

const appRegistrationsUrl = 'https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade'

export function TeamsConnectionCard({ userId, language }: { userId: string; language: Language }) {
  const ru = language === 'ru'
  const available = teamsDesktopAvailable()
  const [state, setState] = useState<TeamsConnectionState>()
  const [deviceCode, setDeviceCode] = useState<TeamsDeviceCode>()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [clientId, setClientId] = useState('')
  const [tenantId, setTenantId] = useState('organizations')
  const personalAccount = state?.account?.tenantId === '9188040d-6c67-4c5b-b112-36a304b66dad'

  const refresh = useCallback(async () => {
    if (!available) return
    try {
      const next = await getTeamsConnectionState()
      setState(next); setClientId(next.clientId || ''); setTenantId(next.tenantId || 'organizations')
    } catch (error) { setMessage(error instanceof Error ? error.message : String(error)) }
  }, [available])

  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => {
    if (!deviceCode) return
    let stopped = false
    let checking = false
    const poll = async () => {
      if (checking || stopped) return
      checking = true
      try {
        const result = await getTeamsLoginStatus(deviceCode.id)
        if (result.status === 'connected') {
          stopped = true; setDeviceCode(undefined); await refresh()
          setMessage(ru ? 'Аккаунт Microsoft подключён' : 'Акаунт Microsoft підключено')
        } else if (result.status === 'error') {
          stopped = true; setDeviceCode(undefined); setMessage(result.error || (ru ? 'Не удалось завершить вход' : 'Не вдалося завершити вхід'))
        }
      } catch (error) { stopped = true; setDeviceCode(undefined); setMessage(error instanceof Error ? error.message : String(error)) }
      finally { checking = false }
    }
    const timer = window.setInterval(() => void poll(), 1800)
    void poll()
    return () => { stopped = true; window.clearInterval(timer) }
  }, [deviceCode, refresh, ru])

  const saveConfig = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setMessage('')
    try {
      const next = await saveTeamsConfiguration(clientId, tenantId)
      setState(next)
      setMessage(ru ? 'Настройки Microsoft сохранены' : 'Налаштування Microsoft збережено')
    } catch (error) { setMessage(error instanceof Error ? error.message : String(error)) }
    finally { setBusy(false) }
  }

  const connect = async () => {
    setBusy(true); setMessage('')
    try {
      const code = await startTeamsLogin()
      setDeviceCode(code)
      openMicrosoftTeams(code.verificationUri)
    } catch (error) { setMessage(error instanceof Error ? error.message : String(error)) }
    finally { setBusy(false) }
  }

  const sync = async () => {
    setBusy(true); setMessage('')
    try {
      const result = await syncTeamsAssignments(userId)
      setMessage(ru
        ? `Teams обновлён: ${result.imported} новых, ${result.updated} обновлено, всего ${result.total}`
        : `Teams оновлено: ${result.imported} нових, ${result.updated} оновлено, усього ${result.total}`)
    } catch (error) { setMessage(error instanceof Error ? error.message : String(error)) }
    finally { setBusy(false) }
  }

  const disconnect = async () => {
    if (!confirm(ru ? 'Отключить школьный аккаунт Microsoft Teams на этом компьютере?' : 'Відключити шкільний акаунт Microsoft Teams на цьому комп’ютері?')) return
    setBusy(true)
    try { await disconnectTeams(); setDeviceCode(undefined); await refresh(); setMessage(ru ? 'Аккаунт Teams отключён' : 'Акаунт Teams відключено') }
    catch (error) { setMessage(error instanceof Error ? error.message : String(error)) }
    finally { setBusy(false) }
  }

  return <section className="settings-card card teams-connection-card">
    <header><span className="teams-mark"><Video size={19} /></span><div><h2>Microsoft Teams</h2><p>{ru ? 'Задания, сроки и статус сдачи' : 'Завдання, терміни та статус здачі'}</p></div></header>

    {!available && <div className="teams-setup-note"><Settings2 size={18} /><div><strong>{ru ? 'Нужна полная версия для Windows' : 'Потрібна повна версія для Windows'}</strong><p>{ru ? 'Импорт Teams использует защищённое хранилище компьютера и недоступен в обычной веб-странице.' : 'Імпорт Teams використовує захищене сховище комп’ютера й недоступний у звичайній вебсторінці.'}</p></div></div>}

    {available && state?.account && <>
      <div className="connection-account-state"><span><Check size={17} /></span><div><strong>{state.account.name}</strong><small>{state.account.username}</small></div><i>{ru ? 'Подключено' : 'Підключено'}</i></div>
      <p className="teams-description">{personalAccount
        ? (ru ? 'Личный аккаунт успешно прошёл проверку входа. Классы и школьные задания Microsoft Graph для личных аккаунтов недоступны.' : 'Особистий акаунт успішно пройшов перевірку входу. Класи й шкільні завдання Microsoft Graph для особистих акаунтів недоступні.')
        : (ru ? 'Studelyx может загрузить классы Teams, задания, сроки, вложения и реальный статус сдачи. Пароль Microsoft приложению не передаётся.' : 'Studelyx може завантажити класи Teams, завдання, терміни, вкладення й реальний статус здачі. Пароль Microsoft застосунку не передається.')}</p>
      <div className="connection-capabilities"><span><ShieldCheck size={15} />{personalAccount ? (ru ? 'Тест входа выполнен' : 'Тест входу виконано') : (ru ? 'Чтение и сдача заданий' : 'Читання та здавання завдань')}</span><span><CloudDownload size={15} />{ru ? 'Импорт в домашние задания' : 'Імпорт у домашні завдання'}</span></div>
      <div className="teams-actions"><button className="primary-button" onClick={() => void sync()} disabled={busy || personalAccount}>{busy ? <LoaderCircle className="spin" size={16} /> : <CloudDownload size={16} />}{personalAccount ? (ru ? 'Нужен школьный аккаунт' : 'Потрібен шкільний акаунт') : (ru ? 'Обновить задания' : 'Оновити завдання')}</button><button className="secondary-button" onClick={() => openMicrosoftTeams()}><ExternalLink size={15} />Teams</button><button className="icon-button danger-soft" onClick={() => void disconnect()} disabled={busy} aria-label={ru ? 'Отключить Teams' : 'Відключити Teams'}><LogOut size={15} /></button></div>
    </>}

    {available && state && !state.account && <>
      {state.configured && !deviceCode && <>
        <p className="teams-description">{ru ? 'Подключите школьный аккаунт. Откроется официальная страница Microsoft, где нужно ввести одноразовый код.' : 'Підключіть шкільний акаунт. Відкриється офіційна сторінка Microsoft, де треба ввести одноразовий код.'}</p>
        <button className="teams-connect-button" onClick={() => void connect()} disabled={busy}><span className="microsoft-grid"><i /><i /><i /><i /></span>{busy ? (ru ? 'Получаем код…' : 'Отримуємо код…') : (ru ? 'Подключить школьный аккаунт' : 'Підключити шкільний акаунт')}<ExternalLink size={14} /></button>
      </>}
      {deviceCode && <div className="teams-device-code"><span>{ru ? 'Код Microsoft' : 'Код Microsoft'}</span><strong>{deviceCode.userCode}</strong><button className="secondary-button" onClick={() => void navigator.clipboard.writeText(deviceCode.userCode)}><Copy size={14} />{ru ? 'Копировать' : 'Копіювати'}</button><p>{ru ? 'Введите код на открывшейся странице. Studelyx автоматически продолжит после входа.' : 'Введіть код на відкритій сторінці. Studelyx автоматично продовжить після входу.'}</p><button className="link-button" onClick={() => openMicrosoftTeams(deviceCode.verificationUri)}>{ru ? 'Открыть страницу входа ещё раз' : 'Відкрити сторінку входу ще раз'}<ExternalLink size={13} /></button></div>}

      <details className="teams-config" open={!state.configured}><summary><Settings2 size={14} />{ru ? 'Настройка приложения Microsoft' : 'Налаштування застосунку Microsoft'}</summary><form onSubmit={saveConfig}><label><span>{ru ? 'Идентификатор приложения (Client ID)' : 'Ідентифікатор застосунку (Client ID)'}</span><input value={clientId} onChange={(event) => setClientId(event.target.value)} placeholder="00000000-0000-0000-0000-000000000000" required /></label><label><span>{ru ? 'Каталог Microsoft' : 'Каталог Microsoft'}</span><input value={tenantId} onChange={(event) => setTenantId(event.target.value)} placeholder="organizations" required /><div className="teams-tenant-presets"><button type="button" className={tenantId === 'organizations' ? 'active' : ''} onClick={() => setTenantId('organizations')}>{ru ? 'Школа' : 'Школа'}</button><button type="button" className={tenantId === 'common' ? 'active' : ''} onClick={() => setTenantId('common')}>{ru ? 'Личный тест' : 'Особистий тест'}</button></div></label><p>{ru ? 'Для заданий нужны делегированные права User.Read, EduRoster.ReadBasic, EduAssignments.ReadWrite и Files.ReadWrite. Для личного теста приложение Entra должно разрешать личные Microsoft-аккаунты.' : 'Для завдань потрібні делеговані права User.Read, EduRoster.ReadBasic, EduAssignments.ReadWrite і Files.ReadWrite. Для особистого тесту застосунок Entra має дозволяти особисті Microsoft-акаунти.'}</p><div><button className="secondary-button" type="button" onClick={() => openMicrosoftTeams(appRegistrationsUrl)}>{ru ? 'Открыть Microsoft Entra' : 'Відкрити Microsoft Entra'}<ExternalLink size={13} /></button><button className="primary-button" disabled={busy}>{ru ? 'Сохранить' : 'Зберегти'}</button></div></form></details>
    </>}
    {message && <p className="teams-message" role="status">{message}</p>}
  </section>
}
