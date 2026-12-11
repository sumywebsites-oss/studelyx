import { Switch } from './Switch'
import { useRef, useState } from 'react'
import { BellRing, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import { debtReminderPreferences } from '../services/debtReminderModel'
import { saveDebtReminderPreferences } from '../services/debtReminders'
import { subscribeToPush } from '../services/notifications'
import type { DebtReminderPreferences, Language, UserSettings } from '../types'
import './HomeworkDebt.css'

export function HomeworkDebtSettings({userId, settings, language}: {userId:string; settings:UserSettings; language:Language}) {
  const ru = language === 'ru', prefs = debtReminderPreferences(settings.debtReminders)
  const [busy,setBusy] = useState(false), [error,setError] = useState(''), [message,setMessage] = useState(''), pending = useRef(false)
  const perform = async (action:()=>Promise<unknown>) => {
    if (pending.current) return
    pending.current = true; setBusy(true); setError(''); setMessage('')
    try { await action(); setMessage(ru?'Сохранено':'Збережено') }
    catch(reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { pending.current = false; setBusy(false) }
  }
  const change = (patch:Partial<DebtReminderPreferences>) => void perform(()=>saveDebtReminderPreferences(userId,settings.id,patch))
  const changeSeries=(patch:Partial<DebtReminderPreferences>)=>change({...patch,repeatCount:prefs.repeatCount??10})
  return <section className="hw-debt-settings" aria-label={ru?'Напоминания о долгах':'Нагадування про борги'} aria-busy={busy}>
    <header><BellRing size={20}/><div><strong>{ru?'Напоминания о долгах':'Нагадування про борги'}</strong><small>{ru?'Одна спокойная сводка вместо уведомления на каждое задание.':'Одна спокійна зведена підказка замість сповіщення на кожне завдання.'}</small></div><Switch aria-label={ru?'Напоминать о долгах':'Нагадувати про борги'} checked={prefs.enabled} disabled={busy} onChange={e=>change({enabled:e.currentTarget.checked})}/></header>
    {prefs.enabled&&<>
      <div className="hw-debt-preferences">
        <label>{ru?'Частота':'Частота'}<select aria-label={ru?'Частота напоминаний':'Частота нагадувань'} value={prefs.everyDays} disabled={busy} onChange={e=>change({everyDays:Number(e.currentTarget.value) as DebtReminderPreferences['everyDays']})}><option value={1}>{ru?'Раз в день':'Раз на день'}</option><option value={3}>{ru?'Раз в 3 дня':'Раз на 3 дні'}</option><option value={7}>{ru?'Раз в неделю':'Раз на тиждень'}</option></select></label>
        <label>{ru?'Начало, местное время':'Початок, місцевий час'}<input type="time" aria-label={ru?'Время напоминания о долгах':'Час нагадування про борги'} value={prefs.time} disabled={busy} onChange={e=>changeSeries({time:e.currentTarget.value})}/></label>
        <label>{ru?'Повторять в течение дня':'Повторювати протягом дня'}<select aria-label={ru?'Интервал повторений':'Інтервал повторень'} value={prefs.intervalMinutes??0} disabled={busy} onChange={e=>changeSeries({intervalMinutes:Number(e.currentTarget.value) as DebtReminderPreferences['intervalMinutes']})}><option value={0}>{ru?'Один раз':'Один раз'}</option><option value={30}>{ru?'Каждые 30 минут':'Кожні 30 хвилин'}</option><option value={60}>{ru?'Каждый час':'Щогодини'}</option><option value={120}>{ru?'Каждые 2 часа':'Кожні 2 години'}</option></select></label>
        {!!prefs.intervalMinutes&&<><label>{ru?'Количество в серии · своё число':'Кількість у серії · своє число'}<input key={prefs.repeatCount} type="number" min="1" step="1" aria-label={ru?'Количество напоминаний':'Кількість нагадувань'} defaultValue={prefs.repeatCount||10} disabled={busy||prefs.repeatCount===0} onBlur={e=>{if(e.currentTarget.value!==String(prefs.repeatCount))change({repeatCount:e.currentTarget.value?Number(e.currentTarget.value):NaN})}}/></label><label className="hw-repeat-unlimited"><Switch checked={prefs.repeatCount===0} disabled={busy} onChange={e=>change({repeatCount:e.currentTarget.checked?0:10})}/>{ru?'Без ограничения количества':'Без обмеження кількості'}</label></>}
        <label>{ru?'Какая просрочка':'Яка прострочка'}<select aria-label={ru?'Минимальная просрочка':'Мінімальна прострочка'} value={prefs.minimumAgeDays} disabled={busy} onChange={e=>change({minimumAgeDays:Number(e.currentTarget.value) as DebtReminderPreferences['minimumAgeDays']})}>{[0,3,7,14].map(days=><option key={days} value={days}>{days?days+'+ '+(ru?'дней':'днів'):(ru?'Все долги':'Усі борги')}</option>)}</select></label>
      </div>
      {!!prefs.intervalMinutes&&<p className="hw-debt-help">{ru?'Создано в этой серии: ':'Створено в цій серії: '}{settings.debtReminderSeriesCount??0}{prefs.repeatCount?` / ${prefs.repeatCount}`:' / ∞'}. {ru?'Серия продолжается в выбранные дни после указанного времени. Для новой серии выключите и снова включите напоминания.':'Серія продовжується в обрані дні після вказаного часу. Для нової серії вимкніть і знову увімкніть нагадування.'}</p>}
      <p className="hw-debt-help">{ru?'При работающем приложении, в том числе в трее. Пропущенные повторы не накапливаются. Например: 09:00, каждый час, 10 напоминаний — до 18:00 включительно, если приложение работает весь день. В полностью завершённом приложении проверка не работает.':'У працюючому застосунку, зокрема в треї. Пропущені повтори не накопичуються. Наприклад: 09:00, щогодини, 10 нагадувань — до 18:00 включно, якщо застосунок працює весь день. У повністю завершеному застосунку перевірка не працює.'}</p>
      <p className="hw-debt-help">{ru?'Системная копия зависит от разрешения браузера или desktop. Выполненные, отменённые и скрытые из долгов задания исключены. Сроки и статус источника не меняются.':'Системна копія залежить від дозволу браузера або desktop. Виконані, скасовані та приховані з боргів завдання виключені. Терміни й статус джерела не змінюються.'}</p>
      <footer><button type="button" className="secondary-button" disabled={busy} onClick={()=>void perform(()=>subscribeToPush(userId))}>{ru?'Разрешить системные уведомления':'Дозволити системні сповіщення'}</button><Link className="text-link" to="/homework?filter=overdue">{ru?'Открыть долги':'Відкрити борги'}<ExternalLink size={14}/></Link></footer>
    </>}
    {busy&&<small role="status">{ru?'Сохранение…':'Збереження…'}</small>}{!busy&&message&&<small role="status">{message}</small>}
    {error&&<p className="hw-error" role="alert">{error}</p>}
  </section>
}
