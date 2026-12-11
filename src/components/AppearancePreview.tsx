import { useEffect, useId, useState, type CSSProperties } from 'react';
import { Bell, BookOpen, Check, Clock3, Palette } from 'lucide-react';
import type { Language } from '../types';
import { captureAppearance, logoSource, type AppearanceThemeData } from '../services/appearanceThemesModel';
import { resolveAppFontFamily } from '../services/fonts';

/** A draft-only sample: never applies tokens to the application or starts real lesson actions. */
export function AppearancePreview({ value, language }: { value: AppearanceThemeData; language: Language }) {
  const ru = language === 'ru', text = (r: string, u: string) => ru ? r : u;
  const draft = captureAppearance(value);
  const [systemLight, setSystemLight] = useState(() => matchMedia('(prefers-color-scheme: light)').matches);
  const fontId = useId().replace(/[^a-z0-9]/gi, '');
  const [loadedFont, setLoadedFont] = useState('');
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: light)'), update = () => setSystemLight(media.matches);
    media.addEventListener('change', update); return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    let cancelled = false;
    setLoadedFont('');
    if (draft.fontFamily !== 'Studelyx Custom' || !draft.customFontData) return;
    const font = new FontFace(`StudelyxPreview${fontId}`, `url("${draft.customFontData}")`);
    void font.load().then(loaded => {
      if (!cancelled) { document.fonts.add(loaded); setLoadedFont(loaded.family); }
    }).catch(() => { /* The sample remains readable if a font cannot be decoded. */ });
    return () => { cancelled = true; document.fonts.delete(font); };
  }, [draft.fontFamily, draft.customFontData, fontId]);
  const light = draft.theme === 'light' || (draft.theme === 'system' && systemLight);
  const surface = draft.surfaceColor, base = light ? '#eef3f9' : '#090d14', panel = light ? '#ffffff' : '#151d29';
  const font = loadedFont ? `"${loadedFont}", sans-serif` : resolveAppFontFamily(draft.fontFamily) ?? '"Inter Variable", sans-serif';
  const styles = {
    '--preview-bg': surface ? `color-mix(in srgb, ${surface} ${light ? 8 : 20}%, ${base})` : base,
    '--preview-panel': surface ? `color-mix(in srgb, ${surface} ${light ? 12 : 30}%, ${panel})` : panel,
    '--preview-text': light ? '#172033' : '#f5f7fb', '--preview-muted': light ? '#46546a' : '#b9c2cf',
    '--preview-accent': draft.accentColor, '--preview-radius': `${draft.cornerRadius}px`,
    '--preview-line': light ? '#c4cad4' : '#46505f', '--app-font': font,
    '--app-font-style': draft.fontVariant === 'italic' || draft.fontVariant === 'oblique' ? draft.fontVariant : 'normal',
    '--app-font-weight': draft.fontVariant === 'bold' ? 700 : draft.fontRendering === 'legible' ? 500 : 400,
    fontFamily: font, fontSize: `${(draft.fontSize === 'small' ? 12 : draft.fontSize === 'large' ? 16 : 14) * draft.uiScale / 100}px`,
    fontStyle: draft.fontVariant === 'italic' || draft.fontVariant === 'oblique' ? draft.fontVariant : 'normal',
    fontWeight: draft.fontVariant === 'bold' ? 700 : draft.fontRendering === 'legible' ? 500 : 400,
    letterSpacing: draft.fontRendering === 'legible' ? '.01em' : 'normal',
  } as CSSProperties;
  return <details open className="appearance-preview" aria-label={text('Предпросмотр оформления', 'Попередній перегляд оформлення')}>
    <summary><Palette size={17}/><strong>{text('Твой стиль', 'Твій стиль')}</strong><span>{text('Предпросмотр', 'Перегляд')}</span></summary>
    <div className="appearance-preview-app" style={styles} data-theme={light ? 'light' : 'dark'}>
      <div className="appearance-preview-nav"><img src={logoSource(draft)} alt=""/><strong>Studelyx</strong><Bell size={18}/></div>
      <section className="appearance-preview-welcome"><small>{text('ПРИМЕР ГЛАВНОЙ', 'ПРИКЛАД ГОЛОВНОЇ')}</small><h3>{text('Всё для твоего дня', 'Усе для твого дня')}</h3><p>{text('Учись в своём ритме', 'Навчайся у своєму ритмі')}</p></section>
      <section className="appearance-preview-card"><small><Clock3 size={14}/>{text('СЕЙЧАС УРОК', 'ЗАРАЗ УРОК')}</small><h3>{text('Алгебра', 'Алгебра')}</h3><p>09:40–10:20</p><strong className="appearance-preview-time">24:35</strong><div className="appearance-preview-progress"><i style={{ background: draft.gradientEnabled ? `linear-gradient(90deg, ${draft.gradientStart}, ${draft.gradientEnd})` : draft.accentColor }}/></div><span className="appearance-preview-action"><BookOpen size={16}/>{text('К уроку', 'До уроку')}</span></section>
      <section className="appearance-preview-task"><Check size={18}/><span><strong>{text('Задание выполнено', 'Завдання виконано')}</strong><small>{text('Так выглядит текст уведомления', 'Так виглядає текст сповіщення')}</small></span></section>
    </div>
    <p className="appearance-preview-note">{text('Изменения видны здесь сразу. Нажми «Сохранить», чтобы применить их в приложении. Это пример, не твой текущий урок.', 'Зміни видно тут одразу. Натисни «Зберегти», щоб застосувати їх у застосунку. Це приклад, не твій поточний урок.')}</p>
  </details>;
}
