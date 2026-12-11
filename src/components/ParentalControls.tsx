import { Switch } from './Switch'
import { ChevronDown, ChevronRight, Copy, Globe2, LockKeyhole, ShieldCheck, Users } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { PARENTAL_EVENT, migrateParentalAge, parentalFeatureBlocked, parentalSnapshot, parentalState, saveParentalControl, type ParentalFeature } from '../services/parentalControl'
import { dateKey } from '../services/academicYear'
import './ParentalControls.css'

const subscribe = (callback: () => void) => {
  window.addEventListener(PARENTAL_EVENT, callback); window.addEventListener('storage', callback)
  const timer = window.setInterval(callback, 1000)
  window.addEventListener('focus', callback)
  return () => { window.clearInterval(timer); window.removeEventListener('focus', callback); window.removeEventListener(PARENTAL_EVENT, callback); window.removeEventListener('storage', callback) }
}
function useParentalState(userId: string) {
  useSyncExternalStore(subscribe, () => parentalSnapshot(userId) + '|' + dateKey())
  useEffect(() => { void migrateParentalAge(userId).catch(() => undefined) }, [userId])
  return parentalState(userId)
}
export function ParentalAgeObserver({ userId }: { userId: string }) {
  useParentalState(userId)
  return null
}
/** Optional inline resources disappear when blocked, without replacing the whole task card. */
export function ParentalAllowed({ userId, feature, children }: { userId: string; feature: ParentalFeature; children: ReactNode }) {
  useParentalState(userId)
  return parentalFeatureBlocked(userId, feature) ? null : children
}
export function ParentalGate({ userId, feature, ru, children }: { userId: string; feature: ParentalFeature; ru: boolean; children: ReactNode }) {
  useParentalState(userId)
  if (!parentalFeatureBlocked(userId, feature)) return children
  return <section className="card parental-gate" role="status"><ShieldCheck size={32} /><h2>{ru ? 'Доступ настраивает взрослый' : 'Доступ налаштовує дорослий'}</h2><p>{ru ? 'Этот раздел ограничен родительским контролем в данном профиле на этом устройстве. Возрастная группа сама по себе не запрещает общаться с одноклассниками.' : 'Цей розділ обмежено батьківським контролем у цьому профілі на цьому пристрої. Вікова група сама собою не забороняє спілкуватися з однокласниками.'}</p><Link className="secondary-button" to="/settings?section=security">{ru ? 'К настройкам защиты' : 'До налаштувань захисту'}<ChevronRight size={16} /></Link></section>
}
export function ParentalControls({ userId, ru }: { userId: string; ru: boolean }) {
  const state = useParentalState(userId)
  const [enabled, setEnabled] = useState(state.configured ? state.enabled : true)
  const [community, setCommunity] = useState(state.blockCommunity), [online, setOnline] = useState(state.blockOnlineAnswers)
  const [recovery, setRecovery] = useState(false), [secret, setSecret] = useState(''), [pin, setPin] = useState(''), [confirmPin, setConfirmPin] = useState('')
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [key, setKey] = useState<string>()
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage('')
    if (pin !== confirmPin) { setMessage(ru ? 'Новый PIN и повтор не совпадают.' : 'Новий PIN і повтор не збігаються.'); return }
    setBusy(true)
    try {
      const newKey = await saveParentalControl(userId, { enabled, blockCommunity: community, blockOnlineAnswers: online }, pin, secret, recovery)
      if (newKey) setKey(newKey)
      setSecret(''); setPin(''); setConfirmPin(''); setRecovery(false)
      setMessage(ru ? 'Настройки сохранены на этом устройстве.' : 'Налаштування збережено на цьому пристрої.')
    } catch (error) { setMessage(error instanceof Error ? error.message : (ru ? 'Не удалось сохранить.' : 'Не вдалося зберегти.')) }
    finally { setBusy(false) }
  }
  return <details className="parental-controls">
    <summary><ShieldCheck size={21} /><span><strong>{ru ? 'Родительский контроль' : 'Батьківський контроль'}</strong><small>{state.enabled ? (ru ? 'Включён · на этом устройстве' : 'Увімкнено · на цьому пристрої') : (ru ? 'Локальный контроль · не настроен или выключен' : 'Локальний контроль · не налаштовано або вимкнено')}</small></span><ChevronDown className="parental-chevron" size={17} /></summary>
    <p>{ru ? 'Контроль для детей младше 13 лет. В день 13-летия ограничения автоматически перестают действовать. Класс не влияет на возраст.' : 'Контроль для дітей молодше 13 років. У день 13-річчя обмеження автоматично припиняють діяти. Клас не впливає на вік.'}</p>
    <p className="parental-age-info" role="status">{state.expired ? (ru ? 'Отключён по возрасту: уже исполнилось 13 лет.' : 'Вимкнено за віком: вже виповнилося 13 років.') : state.expiresOn ? (ru ? 'Автоматическое отключение: ' : 'Автоматичне вимкнення: ') + state.expiresOn : (ru ? 'Для точной даты отключения укажите дату рождения в профиле и сохраните контроль с PIN взрослого. По группе «11–13» точный возраст определить нельзя.' : 'Для точної дати вимкнення вкажіть дату народження в профілі й збережіть контроль з PIN дорослого. За групою «11–13» точний вік визначити неможливо.')}</p>
    {state.configured && <small>{ru ? 'Дата закрепляется при настройке контроля. Простое изменение профиля не снимает ограничения; обновить её можно сохранением с PIN взрослого.' : 'Дата закріплюється під час налаштування контролю. Проста зміна профілю не знімає обмеження; оновити її можна збереженням із PIN дорослого.'}</small>}
    <p className="parental-boundary">{ru ? 'Это контроль выбранного профиля на этом устройстве, не системная блокировка и не подтверждение родства. Он не переносится на другие устройства и не заменяет согласие родителя. Человек с доступом к данным устройства может его обойти; новые профили настраиваются отдельно.' : 'Це контроль обраного профілю на цьому пристрої, не системне блокування й не підтвердження спорідненості. Він не переноситься на інші пристрої та не замінює згоду батьків. Людина з доступом до даних пристрою може його обійти; нові профілі налаштовуються окремо.'}</p>
    {state.damaged ? <p role="alert">{ru ? 'Локальные настройки повреждены. Ограниченные разделы закрыты; учебные данные не удалены.' : 'Локальні налаштування пошкоджено. Обмежені розділи закрито; навчальні дані не видалено.'}</p> : !state.expired && <form onSubmit={save}>
      <fieldset disabled={busy}><legend className="sr-only">{ru ? 'Настройки родителя' : 'Налаштування батьків'}</legend>
        <label className="parental-switch"><LockKeyhole size={17} /><span>{ru ? 'Включить контроль' : 'Увімкнути контроль'}</span><Switch name="parent-enabled"  checked={enabled} onChange={e => setEnabled(e.target.checked)} /></label>
        <label className="parental-switch"><Users size={17} /><span>{ru ? 'Закрыть сообщество и раздел новостей' : 'Закрити спільноту й розділ новин'}</span><Switch name="parent-community" checked={community} onChange={e => setCommunity(e.target.checked)} /></label>
        <label className="parental-switch"><Globe2 size={17} /><span>{ru ? 'Закрыть онлайн-ответы и их источники' : 'Закрити онлайн-відповіді та їхні джерела'}</span><Switch name="parent-online" checked={online} onChange={e => setOnline(e.target.checked)} /></label>
        {state.configured && <><label className="parental-switch"><Switch checked={recovery} onChange={e => { setRecovery(e.target.checked); setSecret('') }} /><span>{ru ? 'Войти ключом восстановления вместо PIN' : 'Увійти ключем відновлення замість PIN'}</span></label><label><span>{recovery ? (ru ? 'Ключ восстановления взрослого' : 'Ключ відновлення дорослого') : (ru ? 'Текущий PIN взрослого' : 'Поточний PIN дорослого')}</span><input name="parent-secret" type="password" autoComplete="off" required value={secret} onChange={e => setSecret(e.target.value)} maxLength={80} /></label></>}
        <div className="parental-pin-row"><label><span>{ru ? 'Новый PIN · 6–12 цифр' : 'Новий PIN · 6–12 цифр'}</span><input name="parent-pin" type="password" inputMode="numeric" autoComplete="new-password" pattern="[0-9]{6,12}" required={!state.configured || recovery} value={pin} onChange={e => setPin(e.target.value)} maxLength={12} /></label><label><span>{ru ? 'Повтор PIN' : 'Повтор PIN'}</span><input name="parent-pin-confirm" type="password" inputMode="numeric" autoComplete="new-password" required={!!pin} value={confirmPin} onChange={e => setConfirmPin(e.target.value)} maxLength={12} /></label></div>
        {state.configured && !recovery && <small>{ru ? 'Оставьте новый PIN пустым, если менять его не нужно.' : 'Залиште новий PIN порожнім, якщо змінювати його не потрібно.'}</small>}
        <button className="primary-button" type="submit">{busy ? (ru ? 'Сохраняем…' : 'Зберігаємо…') : (ru ? 'Сохранить ограничения' : 'Зберегти обмеження')}</button>
      </fieldset>
    </form>}
    {message && <p role="status">{message}</p>}
    {key && <div className="parental-recovery"><strong>{ru ? 'Сохраните ключ у взрослого' : 'Збережіть ключ у дорослого'}</strong><p>{ru ? 'Он показан один раз и позволит задать новый PIN. Не передавайте ребёнку.' : 'Його показано один раз; він дозволить задати новий PIN. Не передавайте дитині.'}</p><code>{key.match(/.{1,4}/g)?.join('-')}</code><button type="button" className="secondary-button" onClick={() => void navigator.clipboard.writeText(key).catch(() => setMessage(ru ? 'Выделите и скопируйте ключ вручную.' : 'Виділіть і скопіюйте ключ вручну.'))}><Copy size={15} />{ru ? 'Скопировать ключ' : 'Скопіювати ключ'}</button></div>}
  </details>
}
