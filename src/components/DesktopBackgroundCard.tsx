import { Switch } from './Switch'
import { Bell, BellOff, Check, Monitor, Play, Power, RefreshCw, Settings2 } from 'lucide-react'
import { useState } from 'react'
import trayItems from '../../electron/tray-menu.json'
import { desktopBackground, useDesktopBackgroundState, sendDesktopNotification } from '../services/desktopBackground'
import { Modal } from './Modal'
import type { Language } from '../types'
import './DesktopBackgroundCard.css'
import {notificationDeliveryMessage} from '../services/notificationDeliveryMessage'

export function DesktopBackgroundCard({ language }: { language: Language }) {
  const ru = language === 'ru'
  const state = useDesktopBackgroundState()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const change = async (key: 'runInBackground' | 'startAtLogin' | 'checkUpdates', value: boolean) => {
    setBusy(true); setError(''); setNotice('')
    try {
      const next = await desktopBackground()?.update({ [key]: value })
      if (key === 'startAtLogin') {
        if (!next || next.startAtLogin !== value) throw new Error(ru ? 'Windows не подтвердила автозапуск. Проверьте список автозагрузки Windows.' : 'Windows не підтвердила автозапуск. Перевірте перелік автозавантаження Windows.')
        setNotice(value ? (ru ? 'Автозапуск этой версии включён. Проверка — при следующем входе в Windows.' : 'Автозапуск цієї версії ввімкнено. Перевірка — під час наступного входу у Windows.') : (ru ? 'Автозапуск этой версии выключен.' : 'Автозапуск цієї версії вимкнено.'))
      }
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { setBusy(false) }
  }
  const testNotification = async () => {
    setError(''); setNotice('');setBusy(true)
    try {
      const result = await sendDesktopNotification({ title: ru ? 'Скоро урок' : 'Незабаром урок', body: ru ? 'Тест уведомления с пиктограммой расписания.' : 'Тест сповіщення з піктограмою розкладу.', path: '/schedule', key: 'test:' + Date.now(), sound:false })
      setNotice(notificationDeliveryMessage(result,ru))
    } catch (reason) { setError(String(reason)) } finally {setBusy(false)}
  }
  const labels: Array<['runInBackground' | 'startAtLogin' | 'checkUpdates', string, string]> = [
    ['runInBackground', ru ? 'Продолжать работу после закрытия окна' : 'Продовжувати роботу після закриття вікна', ru ? 'Крестик скрывает окно в трей. «Полностью выйти» завершает приложение.' : 'Хрестик ховає вікно в трей. «Повністю вийти» завершує застосунок.'],
    ['startAtLogin', ru ? 'Запускать при входе в Windows' : 'Запускати під час входу у Windows', ru ? 'Включает именно эту установленную версию. При включённой фоновой работе — в трее, иначе открывается окно. Старый Preview — отдельное приложение.' : 'Вмикає саме цю встановлену версію. З фоновою роботою — у треї, інакше відкривається вікно. Старий Preview — окремий застосунок.'],
    ['checkUpdates', ru ? 'Проверять обновления в фоне' : 'Перевіряти оновлення у фоні', ru ? 'Раз в 6 часов, пока приложение работает. Загрузка и установка — только вручную.' : 'Раз на 6 годин, поки застосунок працює. Завантаження й встановлення — лише вручну.'],
  ]
  const syncLabel = state?.syncStatus.phase === 'syncing' ? (ru ? 'Синхронизация…' : 'Синхронізація…')
    : state?.syncStatus.phase === 'success' ? (ru ? 'Данные синхронизированы' : 'Дані синхронізовані')
    : state?.syncStatus.message || (ru ? 'Синхронизация использует настройки подключённого профиля' : 'Синхронізація використовує налаштування підключеного профілю')
  return <section className="desktop-background-card">
    <header><Monitor size={22} /><div><h3>{ru ? 'Фоновая работа · Windows' : 'Фонова робота · Windows'}</h3><p>{ru ? 'Трей, автозапуск и быстрые действия' : 'Трей, автозапуск і швидкі дії'}</p></div></header>
    {!state && <p className="desktop-background-note">{ru ? 'В браузере системный трей и автозапуск недоступны. Настоящая проверка выполняется в Windows-приложении.' : 'У браузері системний трей і автозапуск недоступні. Справжня перевірка виконується у Windows-застосунку.'}</p>}
    <div className="desktop-background-options">{labels.map(([key, title, detail]) => <label className="desktop-background-option" data-desktop-option={key} key={key}><span><strong>{title}</strong><small>{detail}{key === 'checkUpdates' && state && !state.updatesSupported ? (ru ? ' Недоступно в тестовой сборке.' : ' Недоступно у тестовій збірці.') : ''}</small></span><Switch checked={Boolean(state?.[key])} disabled={!state || busy || (key === 'startAtLogin' && !state.startupSupported) || (key === 'runInBackground' && !state.trayAvailable) || (key === 'checkUpdates' && !state.updatesSupported)} onChange={(event) => void change(key, event.target.checked)} /></label>)}</div>
    <p className="desktop-background-note">{ru ? 'Работает только пока компьютер включён и не спит. Используется выбранный разблокированный профиль; на экране выбора или блокировки синхронизация и напоминания приостанавливаются. Облачная автосинхронизация и уведомления должны быть включены отдельно в настройках профиля.' : 'Працює лише поки комп’ютер увімкнений і не спить. Використовується обраний розблокований профіль; на екрані вибору або блокування синхронізація й нагадування призупиняються. Хмарну автосинхронізацію та сповіщення потрібно ввімкнути окремо в налаштуваннях профілю.'}</p>
    {state && <div className="desktop-runtime-status"><span><Check size={14} />{state.trayAvailable ? (ru ? 'Трей доступен' : 'Трей доступний') : (ru ? 'Трей недоступен' : 'Трей недоступний')}</span><span>{state.hidden ? (ru ? 'Окно скрыто' : 'Вікно приховане') : (ru ? 'Окно открыто' : 'Вікно відкрите')}</span><p>{syncLabel}</p>{state.paused && <p><BellOff size={14} />{ru ? 'Уведомления на паузе до ' : 'Сповіщення на паузі до '}{new Date(state.pausedUntil).toLocaleTimeString()}</p>}{state.lastUpdateError && <p>{state.lastUpdateError}</p>}</div>}
    {(error || state?.trayError) && <p className="desktop-background-error" role="alert">{error || state?.trayError}</p>}
    {notice && <p className="desktop-background-note" role="status">{notice}</p>}
    {state?.startupPath && <details className="desktop-background-note"><summary>{ru ? 'Какую версию запускает Windows' : 'Яку версію запускає Windows'}</summary><p style={{overflowWrap:'anywhere'}}>{state.startupPath}</p><small>{ru ? 'Если в автозагрузке осталась старая Preview, выключите её в параметрах Windows. Этот переключатель управляет только текущей версией.' : 'Якщо в автозавантаженні залишилася стара Preview, вимкніть її у параметрах Windows. Цей перемикач керує лише поточною версією.'}</small></details>}
    {state && <div className="desktop-background-actions"><button className="secondary-button" type="button" disabled={busy || !state.canSync || state.syncStatus.phase === 'syncing'} onClick={() => void desktopBackground()?.action('sync').catch((reason) => setError(String(reason)))}><RefreshCw size={15} />{ru ? 'Синхронизировать' : 'Синхронізувати'}</button><button className="secondary-button" type="button" disabled={busy} onClick={() => void testNotification()}><Bell size={15} />{ru ? 'Тест уведомления' : 'Тест сповіщення'}</button>{state.paused && <button className="secondary-button" type="button" onClick={() => void desktopBackground()?.action('mute').catch((reason) => setError(String(reason)))}>{ru ? 'Снять паузу' : 'Зняти паузу'}</button>}</div>}
    {state && <button className="secondary-button" type="button" onClick={() => void desktopBackground()?.showTray().catch(e => setError(e.message))}><Monitor size={16} />{ru ? 'Открыть настоящий трей' : 'Відкрити справжній трей'}</button>}
  </section>
}

export function TraySandbox({ language, compact = false }: { language: Language; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const ru = language === 'ru'
  return <>
    <button type="button" className={compact ? 'secondary-button desktop-preview-button' : 'developer-preview-card card'} onClick={() => setOpen(true)}><Monitor size={20} /><span>{ru ? 'Превью системного трея' : 'Прев’ю системного трея'}</span></button>
    <Modal open={open} onClose={() => setOpen(false)} title={ru ? 'Трей · симуляция' : 'Трей · симуляція'} wide><TraySimulation language={language} /></Modal>
  </>
}

function TraySimulation({ language }: { language: Language }) {
  const ru = language === 'ru'
  const lang = language === 'ru' ? 'ru' : language === 'uk' ? 'uk' : 'en'
  const [running, setRunning] = useState(true)
  const [hidden, setHidden] = useState(false)
  const [muted, setMuted] = useState(false)
  const [startup, setStartup] = useState(false)
  const [log, setLog] = useState('')
  const action = (id: string, label: string) => {
    if (id === 'quit') { setRunning(false); setHidden(true) }
    else if (id === 'mute') setMuted((value) => !value)
    else if (id === 'startup') setStartup((value) => !value)
    else if (['open', 'schedule', 'homework', 'settings', 'updates'].includes(id)) setHidden(false)
    setLog((ru ? 'Симуляция: ' : 'Симуляція: ') + label)
  }
  return <div className="tray-sandbox">
    <p className="desktop-background-note"><strong>{ru ? 'Это не настоящий трей Windows.' : 'Це не справжній трей Windows.'}</strong> {ru ? 'Все действия только визуальные: автозапуск не меняется, сеть не используется, приложение не закрывается.' : 'Усі дії лише візуальні: автозапуск не змінюється, мережа не використовується, застосунок не закривається.'}</p>
    <div className="tray-sandbox-layout">
      <section className="tray-window-preview"><Monitor size={28} /><strong>{!running ? (ru ? 'Приложение завершено' : 'Застосунок завершено') : hidden ? (ru ? 'Окно скрыто, работа продолжается' : 'Вікно приховане, робота триває') : (ru ? 'Окно Studelyx открыто' : 'Вікно Studelyx відкрите')}</strong><small>{ru ? 'Состояние в симуляции' : 'Стан у симуляції'}</small>{running ? <button type="button" className="secondary-button" onClick={() => setHidden((value) => !value)}>{hidden ? (ru ? 'Открыть окно' : 'Відкрити вікно') : (ru ? 'Закрыть окно в трей' : 'Закрити вікно у трей')}</button> : <button type="button" className="primary-button" onClick={() => { setRunning(true); setHidden(false); setLog('') }}><Play size={15} />{ru ? 'Начать заново' : 'Почати заново'}</button>}</section>
      <div className="tray-menu-preview" aria-label={ru ? 'Пример меню трея' : 'Приклад меню трея'}><header><Monitor size={16} /><strong>Studelyx</strong><small>DEMO</small></header>{trayItems.map((item) => {
        const label = item.id === 'mute' && muted ? (ru ? item.resumeRu : lang === 'uk' ? item.resumeUk : item.resumeEn)! : item[lang]
        const Icon = item.id === 'quit' ? Power : item.id === 'mute' ? BellOff : item.id === 'sync' ? RefreshCw : Settings2
        return <button type="button" key={item.id} disabled={!running} onClick={() => action(item.id, label)}><Icon size={14} /><span>{label}</span>{item.id === 'startup' && startup && <Check size={14} />}</button>
      })}</div>
    </div>
    <output aria-live="polite" className="tray-sandbox-log">{log || (ru ? 'Выбери действие в меню справа.' : 'Обери дію у меню праворуч.')}</output>
  </div>
}
