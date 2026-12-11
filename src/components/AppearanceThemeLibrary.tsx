import { useState } from 'react';
import { Palette, Plus, Trash2 } from 'lucide-react';
import type { Language, UserSettings } from '../types';
import { Modal } from './Modal';
import { captureAppearance, logoSource, PIXEL_APPEARANCE, STANDARD_APPEARANCE, GAME_APPEARANCES, type AppearanceTheme, type AppearanceThemeData } from '../services/appearanceThemesModel';
import {AMBIENT_TRACKS,gameSoundPath} from '../services/gameAudio';
import {SOUND_PRESETS} from '../services/soundSets';
import { applyAppearanceTheme, deleteAppearanceTheme, saveAppearanceTheme } from '../services/appearanceLibrary';
import { resolveAppFontFamily } from '../services/fonts';
import { INTERFACE_SOUND_PREVIEWS } from '../services/interfaceSounds';
import './AppearanceStudio.css';

export function AppearanceThemeLibrary({ settings, draft, language, onApplied }: {
  settings: UserSettings; draft: AppearanceThemeData; language: Language; onApplied: (value: AppearanceThemeData) => void;
}) {
  const ru = language === 'ru', text = (r: string, u: string) => ru ? r : u;
  const [open, setOpen] = useState(false), [selected, setSelected] = useState<AppearanceTheme | null>(null);
  const [confirm, setConfirm] = useState(false), [creating, setCreating] = useState(false), [name, setName] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('');
  const builtins: AppearanceTheme[] = [
    { id: 'builtin:standard', name: text('Стандартная', 'Стандартна'), updatedAt: '', appearance: STANDARD_APPEARANCE },
    { id: 'builtin:pixel', name: 'Pixel', updatedAt: '', appearance: PIXEL_APPEARANCE },
    ...GAME_APPEARANCES,
  ];
  async function perform(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError('');
    try { await action(); } catch (e) { setError(e instanceof Error ? e.message : text('Не удалось сохранить', 'Не вдалося зберегти')); }
    finally { setBusy(false); }
  }
  const chosen = selected ? captureAppearance(selected.appearance) : null;
  return <>
    <section className="appearance-library-launch">
      <button type="button" className="appearance-library-button" onClick={() => { setOpen(true); setError(''); }}><Palette size={18}/><span><strong>{text('Мои темы', 'Мої теми')}</strong><small>{text('Сохранить или выбрать', 'Зберегти або обрати')}</small></span><span className="appearance-library-count">{settings.appearanceThemes?.length ?? 0}</span></button>
      {message && <p role="status">{message}</p>}
    </section>
    <Modal open={open} title={text('Темы оформления', 'Теми оформлення')} onClose={() => !busy && setOpen(false)} className="appearance-library-dialog">
      <div className="appearance-library-body">
        <p>{text('Нажми на тему, чтобы посмотреть свойства. Она применится только после подтверждения.', 'Натисни на тему, щоб переглянути властивості. Вона застосовується лише після підтвердження.')}</p>
        <div className="appearance-theme-grid">
          {[...builtins, ...(settings.appearanceThemes ?? [])].map(item => <button type="button" className="appearance-theme-card" aria-label={item.name} key={item.id} onClick={() => { setSelected(item); setConfirm(false); setError(''); }}>
            <span className="appearance-theme-sample" style={{ background: item.appearance.surfaceColor || (item.appearance.theme === 'light' ? '#f2f5fa' : '#171f2b'), color: item.appearance.accentColor }}><img src={logoSource(item.appearance)} alt=""/><span style={{ fontFamily: resolveAppFontFamily(item.appearance.fontFamily) }}>Aa Бб</span><i style={{ background: item.appearance.accentColor }}/></span>
            <strong>{item.name}</strong><small>{item.id.startsWith('builtin:') ? text('Системная', 'Системна') : text('Моя тема', 'Моя тема')}</small>
          </button>)}
          <button type="button" className="appearance-theme-card appearance-theme-new" disabled={busy || (settings.appearanceThemes?.length ?? 0) >= 12} onClick={() => { setName(''); setCreating(true); setError(''); }}><Plus/><strong>{text('Сохранить тему', 'Зберегти тему')}</strong><small>{text('Из текущего оформления редактора', 'З поточного оформлення редактора')}</small></button>
        </div>
      </div>
    </Modal>
    <Modal open={creating} title={text('Сохранить тему', 'Зберегти тему')} onClose={() => !busy && setCreating(false)} className="appearance-properties-dialog">
      <div className="appearance-library-body">
        <label>{text('Название темы', 'Назва теми')}<input maxLength={60} value={name} disabled={busy} onChange={e => setName(e.target.value)}/></label>
        <p>{text('Сохраняется снимок настроек редактора, даже если ты ещё не применил их. Само оформление сейчас не изменится.', 'Зберігається знімок налаштувань редактора, навіть якщо ти ще не застосував їх. Саме оформлення зараз не зміниться.')}</p>
        {error && <p role="alert">{error}</p>}
        <div className="appearance-dialog-actions"><button type="button" className="secondary-button" disabled={busy} onClick={() => setCreating(false)}>{text('Отмена', 'Скасувати')}</button><button type="button" className="primary-button" disabled={busy || !name.trim()} onClick={() => void perform(async () => { await saveAppearanceTheme(settings.userId, name, draft); setCreating(false); setMessage(text('Тема сохранена', 'Тему збережено')); })}>{text('Сохранить', 'Зберегти')}</button></div>
      </div>
    </Modal>
    <Modal open={!!selected} title={confirm ? text('Применить тему?', 'Застосувати тему?') : text('Свойства темы', 'Властивості теми')} onClose={() => { if (!busy) { setSelected(null); setConfirm(false); } }} className="appearance-properties-dialog">
      {selected && chosen && <div className="appearance-library-body">
        <h3>{selected.name}</h3>
        {confirm ? <p>{text('Заменить цвета, шрифт, логотип, звуки и музыку главной этой темой? Несохранённые изменения этих параметров будут заменены. Расположение, фон холста, данные и автоматизация не изменятся.', 'Замінити кольори, шрифт, логотип, звуки й музику головної цією темою? Незбережені зміни цих параметрів буде замінено. Розташування, фон полотна, дані та автоматизація не зміняться.')}</p> : <>
          <dl className="appearance-theme-properties">
            <dt>{text('Шрифт', 'Шрифт')}</dt><dd>{chosen.fontFamily === 'Studelyx Custom' ? chosen.customFontName : chosen.fontFamily} · {chosen.fontVariant}</dd>
            <dt>{text('Логотип', 'Логотип')}</dt><dd className="appearance-logo-property"><img src={logoSource(chosen)} alt=""/>{chosen.customLogoName || chosen.appIconVariant}</dd>
            <dt>{text('Цвета', 'Кольори')}</dt><dd><span className="appearance-color-chip" style={{ background: chosen.accentColor }}/>{chosen.accentColor} · {chosen.surfaceColor || text('Авто', 'Авто')}</dd>
            <dt>{text('Градиент', 'Градієнт')}</dt><dd>{chosen.gradientEnabled ? `${chosen.gradientStart} → ${chosen.gradientEnd}` : text('Выключен', 'Вимкнений')}</dd>
            <dt>{text('Режим', 'Режим')}</dt><dd>{chosen.theme} · {chosen.uiScale}% · {chosen.cornerRadius}px</dd>
            <dt>{text('Звуки', 'Звуки')}</dt><dd>{SOUND_PRESETS.find(s=>s.id===chosen.interfaceSoundSet.preset)?.name} · {chosen.interfaceSounds ? `${chosen.interfaceSoundVolume}%` : text('Выключены', 'Вимкнені')}</dd>
            <dt>{text('Музыка главной','Музика головної')}</dt><dd>{chosen.homeAudio.enabled?`${chosen.homeAudio.volume}%`:text('Выключена','Вимкнена')} · {chosen.homeAudio.source==='custom'?chosen.homeAudio.clip?.name:AMBIENT_TRACKS.find(t=>t.id===chosen.homeAudio.source)?.name}</dd>
          </dl>
          <details><summary>{text('Звуки по событиям', 'Звуки за подіями')}</summary><ul className="appearance-sound-properties">{INTERFACE_SOUND_PREVIEWS.map(item => <li key={item.tone}><span>{item[ru ? 'ru' : 'uk']}</span><span>{chosen.interfaceSoundSet.clips[item.tone]?.name || gameSoundPath(chosen.interfaceSoundSet.preset,item.tone)?.split('/').pop() || chosen.interfaceSoundSet.preset}</span></li>)}</ul></details>
          {GAME_APPEARANCES.some(t=>t.id===selected.id)&&<p>{text('Звуки из пользовательских архивов. Неофициальная тема. Музыка по умолчанию выключена.','Звуки з користувацьких архівів. Неофіційна тема. Музику типово вимкнено.')}</p>}
          {selected.id === 'builtin:pixel' && <p>{text('Пиксельный интерфейс, Press Start 2P и собственные синтезированные 8-битные звуки. Не официальный набор Minecraft.', 'Піксельний інтерфейс, Press Start 2P і власні синтезовані 8-бітні звуки. Не офіційний набір Minecraft.')}</p>}
        </>}
        {error && <p role="alert">{error}</p>}
        <div className="appearance-dialog-actions">
          {!confirm && !selected.id.startsWith('builtin:') && <button type="button" className="secondary-button danger-soft" disabled={busy} onClick={() => { if (window.confirm(text('Удалить сохранённую тему? Текущее оформление останется.', 'Видалити збережену тему? Поточне оформлення залишиться.'))) void perform(async () => { await deleteAppearanceTheme(settings.userId, selected); setSelected(null); }); }}><Trash2 size={16}/>{text('Удалить', 'Видалити')}</button>}
          <button type="button" className="secondary-button" disabled={busy} onClick={() => confirm ? setConfirm(false) : setSelected(null)}>{confirm ? text('Отмена', 'Скасувати') : text('Закрыть', 'Закрити')}</button>
          <button type="button" className="primary-button" disabled={busy} onClick={() => { if (!confirm) { setConfirm(true); return; } void perform(async () => { const value = await applyAppearanceTheme(settings.userId, chosen, selected.id.startsWith('builtin:') ? undefined : selected); onApplied(value); setSelected(null); setConfirm(false); setOpen(false); setMessage(text('Тема применена', 'Тему застосовано')); }); }}>{confirm ? text('Да, применить', 'Так, застосувати') : text('Применить', 'Застосувати')}</button>
        </div>
      </div>}
    </Modal>
  </>;
}
