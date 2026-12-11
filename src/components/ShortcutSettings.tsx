import { useState } from 'react'
import { db } from '../database/db'
import type { Language, UserSettings } from '../types'
import { useDesktopBackgroundState } from '../services/desktopBackground'
import { defaultShortcuts, describeShortcut, profileShortcuts, shortcutFromEvent, validShortcut, type ShortcutAction, type ShortcutPreferences } from '../services/appShortcuts'

const words = {
  ru: { title:'Горячие клавиши', search:'Поиск', lens:'Открыть оверлей', local:'В окне Studelyx', global:'Открывать оверлей также из других приложений Windows', off:'Выключено', record:'Изменить', wait:'Нажми сочетание', disable:'Отключить', reset:'По умолчанию', resetAll:'Сбросить все', hint:'Ctrl (⌘ на Mac) или Alt с буквой или цифрой. Можно добавить Shift. Esc отменяет запись.', conflict:'Это сочетание уже назначено другому действию.', invalid:'Выбери другое сочетание. Разрешены буквы и цифры с модификатором, кроме зарезервированных команд.', failed:'Не удалось сохранить настройку.', occupied:'Windows не предоставила это сочетание. Выбери другое или выключи глобальный вызов.', windows:'Доступно в Studelyx для Windows' },
  uk: { title:'Гарячі клавіші', search:'Пошук', lens:'Відкрити оверлей', local:'У вікні Studelyx', global:'Відкривати оверлей також з інших програм Windows', off:'Вимкнено', record:'Змінити', wait:'Натисни комбінацію', disable:'Вимкнути', reset:'За замовчуванням', resetAll:'Скинути всі', hint:'Ctrl (⌘ на Mac) або Alt з літерою чи цифрою. Можна додати Shift. Esc скасовує запис.', conflict:'Цю комбінацію вже призначено іншій дії.', invalid:'Обери іншу комбінацію. Доступні літери й цифри з модифікатором, крім зарезервованих команд.', failed:'Не вдалося зберегти налаштування.', occupied:'Windows не надала цю комбінацію. Обери іншу або вимкни глобальний виклик.', windows:'Доступно у Studelyx для Windows' },
  en: { title:'Keyboard shortcuts', search:'Search', lens:'Open overlay', local:'In the Studelyx window', global:'Also open the overlay from other Windows apps', off:'Off', record:'Change', wait:'Press a shortcut', disable:'Disable', reset:'Default', resetAll:'Reset all', hint:'Use Ctrl (⌘ on Mac) or Alt with a letter or number. Add Shift if needed. Press Esc to cancel.', conflict:'Another action already uses this shortcut.', invalid:'Choose another shortcut. Use a modifier with a letter or number and avoid reserved commands.', failed:'Could not save this setting.', occupied:'Windows could not register this shortcut. Choose another or turn off global activation.', windows:'Available in Studelyx for Windows' },
}
export function ShortcutSettings({ settings, language }: { settings: UserSettings; language: Language }) {
  const t = words[language === 'uk' || language === 'ru' ? language : 'en']
  const prefs = profileShortcuts(settings.shortcuts)
  const native = useDesktopBackgroundState()
  const [recording, setRecording] = useState<ShortcutAction | null>(null)
  const [message, setMessage] = useState('')
  async function change(patch: Partial<ShortcutPreferences>) {
    setMessage('')
    try {
      await db.transaction('rw', db.settings, async () => {
        const row = await db.settings.get(settings.id)
        if (!row || row.userId !== settings.userId) throw Error('profile')
        const next = { ...profileShortcuts(row.shortcuts), ...patch }
        if (next.lens && next.lens === next.search) { setMessage(t.conflict); return }
        if (!next.lens) next.globalLens = false
        await db.settings.update(row.id, { shortcuts: next })
        setRecording(null)
      })
    } catch { setMessage(t.failed) }
  }
  return <section className="shortcut-settings" aria-label={t.title}>
    <h3>{t.title}</h3>
    {(['search', 'lens'] as const).map(action => {
      const available = action === 'search' || !!native?.lensSupported
      return <div className="setting-row" key={action}>
        <span><strong>{t[action]}</strong><small>{available ? t.local : t.windows} · <kbd>{describeShortcut(prefs[action]) || t.off}</kbd></small></span>
        <div className="settings-actions">
          <button type="button" className="secondary-button" disabled={!available} data-recording-shortcut={recording === action ? '' : undefined}
            aria-label={t[action] + ' · ' + t.record} onClick={() => { setRecording(action); setMessage('') }}
            onBlur={() => setRecording(null)} onKeyDown={event => {
              if (recording !== action || event.key === 'Tab') return
              event.preventDefault(); event.stopPropagation()
              if (event.key === 'Escape') { setRecording(null); setMessage(''); return }
              if (event.repeat || ['Control','Shift','Alt','Meta'].includes(event.key)) return
              const combo = shortcutFromEvent(event.nativeEvent)
              if (!validShortcut(combo)) { setMessage(t.invalid); return }
              void change({ [action]: combo })
            }}>{recording === action ? t.wait : t.record}</button>
          <button type="button" className="secondary-button" disabled={!available || !prefs[action]} aria-label={t[action] + ' · ' + t.disable} onClick={() => void change({ [action]: null })}>{t.disable}</button>
          <button type="button" className="secondary-button" disabled={!available || prefs[action] === defaultShortcuts[action]} aria-label={t[action] + ' · ' + t.reset} onClick={() => void change({ [action]: defaultShortcuts[action] })}>{t.reset}</button>
        </div>
      </div>
    })}
    {recording && <small role="status">{t.hint}</small>}
    {native?.globalLensSupported && <label className="shortcut-global"><input type="checkbox" disabled={!prefs.lens} checked={prefs.globalLens} onChange={event => void change({ globalLens: event.target.checked })}/> {t.global}</label>}
    {native?.globalLensBlocked && prefs.globalLens && <p role="alert">{t.occupied}</p>}
    {message && <p role="alert">{message}</p>}
    <div><button type="button" className="secondary-button" onClick={() => void change(defaultShortcuts)}>{t.resetAll}</button></div>
  </section>
}
