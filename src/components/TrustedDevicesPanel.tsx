import { Laptop, RefreshCw, ShieldCheck, Smartphone, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { listTrustedDevices, revokeTrustedDevice, type DevicesResponse } from '../services/sync'
import type { Language, SyncAccount } from '../types'

export function TrustedDevicesPanel({ account, language }: { account: SyncAccount; language: Language }) {
  const [data, setData] = useState<DevicesResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ru = language === 'ru'
  const load = useCallback(async () => {
    try { setData(await listTrustedDevices(account)); setError('') }
    catch (reason) { setError(reason instanceof Error ? reason.message : (ru ? 'Не удалось получить устройства' : 'Не вдалося отримати пристрої')) }
  }, [account, ru])
  useEffect(() => { void load() }, [load])
  const revoke = async (deviceId: string, deviceName: string) => {
    if (!window.confirm(ru ? `Убрать «${deviceName}» из списка?` : `Прибрати «${deviceName}» зі списку?`)) return
    setBusy(true)
    try { await revokeTrustedDevice(account, deviceId); await load() }
    catch (reason) { setError(reason instanceof Error ? reason.message : (ru ? 'Не удалось убрать устройство' : 'Не вдалося прибрати пристрій')) }
    finally { setBusy(false) }
  }
  const devices = data?.devices.filter((device) => device.status === 'trusted') ?? []
  return <div className="trusted-devices">
    <div className="trusted-devices-heading"><span><ShieldCheck size={17} /></span><div><strong>{ru ? 'Подключённые устройства' : 'Підключені пристрої'}</strong><small>{ru ? 'Новое устройство подтверждается безопасным входом Google' : 'Новий пристрій підтверджується безпечним входом Google'}</small></div><button type="button" onClick={() => void load()} aria-label={ru ? 'Обновить' : 'Оновити'}><RefreshCw size={15} /></button></div>
    <div className="device-list">{devices.map((device) => { const current = device.id === data?.currentDeviceId; const mobile = device.platform === 'android' || device.platform === 'ios'; return <article key={device.id}><span>{mobile ? <Smartphone size={17} /> : <Laptop size={17} />}</span><div><strong>{device.name}{current ? <em>{ru ? 'Это устройство' : 'Цей пристрій'}</em> : null}</strong><small>{new Intl.DateTimeFormat(ru ? 'ru-RU' : 'uk-UA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(device.lastSeenAt))}</small></div>{!current && <button type="button" disabled={busy} onClick={() => void revoke(device.id, device.name)} title={ru ? 'Убрать' : 'Прибрати'}><Trash2 size={15} /></button>}</article> })}</div>
    {error && <p className="device-feedback error">{error}</p>}
  </div>
}
