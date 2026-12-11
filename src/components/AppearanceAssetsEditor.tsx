import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ImagePlus, Play, Upload, Volume2 } from 'lucide-react';
import type { Language, UserSettings } from '../types';
import { Switch } from './Switch';
import { Modal } from './Modal';
import { logoSource, type AppearanceThemeData } from '../services/appearanceThemesModel';
import { discardSoundUploads, importSoundClip, readCustomLogo } from '../services/appearanceAssets';
import { deleteSoundSet, saveSoundSet } from '../services/appearanceLibrary';
import { InterfaceAudio } from '../services/interfaceAudio';
import { INTERFACE_SOUND_PREVIEWS, type InterfaceTone } from '../services/interfaceSounds';
import { normalizeSoundSet, SOUND_PRESETS, type SoundPreset } from '../services/soundSets';
import { useAppStore } from '../store/useAppStore';
import {HomeAudioEditor} from './HomeAudioEditor';
import {gameSoundPath} from '../services/gameAudio';

export function AppearanceAssetsEditor({ settings, draft, language, onChange, onSoundUpload }: {
  settings: UserSettings; draft: AppearanceThemeData; language: Language; onChange: (value: Partial<AppearanceThemeData>) => void;
  onSoundUpload: (fileId: string) => void;
}) {
  const ru = language === 'ru', text = (r: string, u: string) => ru ? r : u;
  const [tone, setTone] = useState<InterfaceTone>('click'), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [message, setMessage] = useState(''), [saving, setSaving] = useState(false), [name, setName] = useState('');
  const [savedId, setSavedId] = useState('');
  const logoInput = useRef<HTMLInputElement>(null), soundInput = useRef<HTMLInputElement>(null), player = useRef<InterfaceAudio | null>(null);
  const alive = useRef(true), soundSet = normalizeSoundSet(draft.interfaceSoundSet), clip = soundSet.clips[tone];
  useEffect(() => { alive.current = true; return () => { alive.current = false; player.current?.dispose(); }; }, []);
  const valid = () => alive.current && useAppStore.getState().userId === settings.userId;
  async function perform(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try { await action(); } catch (e) { if (valid()) setError(e instanceof Error ? e.message : text('Не удалось прочитать файл', 'Не вдалося прочитати файл')); }
    finally { if (valid()) setBusy(false); }
  }
  const preview = () => void perform(async () => {
    player.current?.dispose(); player.current = new InterfaceAudio(settings.userId);
    const result = await player.current.play(tone, draft.interfaceSoundVolume, soundSet);
    if (valid()) setMessage(result === 'muted' ? text('Громкость 0% — звук выключен', 'Гучність 0% — звук вимкнено') : result === 'fallback' ? text('Файл недоступен: звучит базовый набор. Выбери файл заново.', 'Файл недоступний: звучить базовий набір. Обери файл знову.') : text('Прослушивание', 'Прослуховування'));
  });
  return <div className="appearance-assets-grid">
    <HomeAudioEditor userId={settings.userId} value={draft.homeAudio} language={language} onChange={homeAudio=>onChange({homeAudio})} onUpload={onSoundUpload}/>
    <details className="appearance-studio-section appearance-logo-editor appearance-fold">
      <summary><ImagePlus size={17}/>{text('Логотип', 'Логотип')}<ChevronDown size={15}/></summary>
      <div className="appearance-fold-content">
      <div className="appearance-logo-preview"><img src={logoSource(draft)} alt={text('Предпросмотр логотипа', 'Попередній перегляд логотипа')}/><span>{draft.customLogoName || text('Логотип Studelyx', 'Логотип Studelyx')}</span></div>
      <p>{text('Внутри приложения. Иконка установленной программы в Windows не меняется. PNG, JPG или WebP, до 5 МБ.', 'Усередині застосунку. Іконка встановленої програми у Windows не змінюється. PNG, JPG або WebP, до 5 МБ.')}</p>
      <input ref={logoInput} type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label={text('Файл логотипа', 'Файл логотипа')} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void perform(async () => { const data = await readCustomLogo(file); if (valid()) onChange({ customLogoData: data, customLogoName: file.name.slice(0, 120) }); }); }}/>
      <div className="appearance-inline-actions"><button type="button" className="secondary-button" disabled={busy} onClick={() => logoInput.current?.click()}><Upload size={16}/>{text('Свой логотип', 'Свій логотип')}</button><button type="button" className="secondary-button" disabled={busy || (!draft.customLogoData && draft.appIconVariant === 'classic')} onClick={() => onChange({ customLogoData: undefined, customLogoName: undefined, appIconVariant: 'classic' })}>{text('Стандартный', 'Стандартний')}</button></div>
      </div>
    </details>
    <details className="appearance-studio-section appearance-sound-editor appearance-fold" data-sound-hover="off">
      <summary><Volume2 size={17}/>{text('Звуковой набор', 'Звуковий набір')}<ChevronDown size={15}/></summary>
      <div className="appearance-fold-content">
      <label className="setting-row"><span>{text('Звуки интерфейса', 'Звуки інтерфейсу')}</span><Switch disabled={busy} checked={draft.interfaceSounds} onChange={e => onChange({ interfaceSounds: e.target.checked })}/></label>
      <p>{text('Клики, меню, достижения и уведомления внутри Studelyx. Звонки уроков и системные уведомления Windows настраиваются отдельно.', 'Кліки, меню, досягнення й сповіщення всередині Studelyx. Дзвінки уроків і системні сповіщення Windows налаштовуються окремо.')}</p>
      <label>{text('Базовый набор', 'Базовий набір')}<select aria-label={text('Базовый набор', 'Базовий набір')} disabled={busy} value={soundSet.preset} onChange={e => { setSavedId(''); onChange({ interfaceSoundSet: { ...soundSet, preset: e.target.value as SoundPreset } }); }}>{SOUND_PRESETS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <small>{text('Minecraft, Half-Life и CS — записи из предоставленных архивов. Studelyx, Pixel, Tactical и Laboratory — синтезированные. Свои замены событий имеют приоритет.', 'Minecraft, Half-Life та CS — записи з наданих архівів. Studelyx, Pixel, Tactical і Laboratory — синтезовані. Власні заміни подій мають пріоритет.')}</small>
      <label>{text('Громкость', 'Гучність')} · {draft.interfaceSoundVolume}%<input type="range" min={0} max={100} disabled={busy} value={draft.interfaceSoundVolume} onChange={e => { player.current?.dispose(); onChange({ interfaceSoundVolume: Number(e.target.value) }); }}/></label>
      <div className="appearance-custom-sounds">
        <label>{text('Событие', 'Подія')}<select aria-label={text('Событие', 'Подія')} value={tone} disabled={busy} onChange={e => { player.current?.dispose(); setTone(e.target.value as InterfaceTone); setMessage(''); }}>{INTERFACE_SOUND_PREVIEWS.map(item => <option key={item.tone} value={item.tone}>{item[ru ? 'ru' : 'uk']}{soundSet.clips[item.tone] ? ' · ●' : ''}</option>)}</select></label>
        <p className="appearance-clip-name">{clip ? `${clip.name} · ${clip.duration.toFixed(1)} s` : gameSoundPath(soundSet.preset,tone)?.split('/').pop() || text('Из базового набора', 'З базового набору')}</p>
        <input ref={soundInput} hidden type="file" accept=".mp3,.wav,.ogg,.m4a,.webm" aria-label={text('Файл звука', 'Файл звуку')} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void perform(async () => { const imported = await importSoundClip(settings.userId, file); if (valid()) { onSoundUpload(imported.fileId); setSavedId(''); onChange({ interfaceSoundSet: { ...soundSet, clips: { ...soundSet.clips, [tone]: imported } } }); } else await discardSoundUploads(settings.userId, [imported.fileId]); }); }}/>
        <div className="appearance-inline-actions" data-sound-click="off"><button type="button" className="secondary-button" disabled={busy} onClick={preview}><Play size={16}/>{text('Прослушать', 'Прослухати')}</button><button type="button" className="secondary-button" disabled={busy} onClick={() => soundInput.current?.click()}><Upload size={16}/>{text('Свой звук', 'Свій звук')}</button>{clip && <button type="button" className="secondary-button" disabled={busy} onClick={() => { const clips = { ...soundSet.clips }; delete clips[tone]; setSavedId(''); onChange({ interfaceSoundSet: { ...soundSet, clips } }); }}>{text('Убрать замену', 'Прибрати заміну')}</button>}</div>
        <small>MP3, WAV, OGG, M4A, WebM · ≤ 2 MB · ≤ 5 s</small>
      </div>
      <details><summary>{text('Мои звуковые наборы', 'Мої звукові набори')} · {settings.savedSoundSets?.length ?? 0}</summary>
        <label>{text('Сохранённый набор', 'Збережений набір')}<select aria-label={text('Сохранённый набор', 'Збережений набір')} disabled={busy} value={savedId} onChange={e => { setSavedId(e.target.value); const item = settings.savedSoundSets?.find(s => s.id === e.target.value); if (item) onChange({ interfaceSoundSet: normalizeSoundSet(item.value) }); }}><option value="">{text('Выбрать…', 'Обрати…')}</option>{settings.savedSoundSets?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <div className="appearance-inline-actions"><button type="button" className="secondary-button" disabled={busy || (settings.savedSoundSets?.length ?? 0) >= 12} onClick={() => { setName(''); setSaving(true); setError(''); }}>{text('Сохранить набор', 'Зберегти набір')}</button>{savedId && <button type="button" className="secondary-button" disabled={busy} onClick={() => { const selected = settings.savedSoundSets?.find(s => s.id === savedId); if (selected && window.confirm(text('Удалить сохранённый набор? Текущие звуки останутся.', 'Видалити збережений набір? Поточні звуки залишаться.'))) void perform(async () => { await deleteSoundSet(settings.userId, selected); setSavedId(''); }); }}>{text('Удалить набор', 'Видалити набір')}</button>}</div>
      </details>
      <p>{text('Изменения начнут работать после «Сохранить» внизу редактора. Прослушивание доступно и при выключенных звуках.', 'Зміни запрацюють після «Зберегти» внизу редактора. Прослуховування доступне й з вимкненими звуками.')}</p>
      </div>
    </details>
    {!saving && error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    <Modal open={saving} title={text('Сохранить звуковой набор', 'Зберегти звуковий набір')} onClose={() => !busy && setSaving(false)} className="appearance-properties-dialog"><div className="appearance-library-body">
      <label>{text('Название набора', 'Назва набору')}<input value={name} maxLength={60} disabled={busy} onChange={e => setName(e.target.value)}/></label>
      <p>{text('Базовый набор и все выбранные файлы. Громкость и включение звуков остаются отдельными настройками.', 'Базовий набір і всі обрані файли. Гучність та ввімкнення звуків залишаються окремими налаштуваннями.')}</p>
      {error && <p role="alert">{error}</p>}
      <div className="appearance-dialog-actions"><button type="button" className="secondary-button" disabled={busy} onClick={() => setSaving(false)}>{text('Отмена', 'Скасувати')}</button><button type="button" className="primary-button" disabled={busy || !name.trim()} onClick={() => void perform(async () => { await saveSoundSet(settings.userId, name, soundSet); setSaving(false); setMessage(text('Набор сохранён', 'Набір збережено')); })}>{text('Сохранить', 'Зберегти')}</button></div>
    </div></Modal>
  </div>;
}
