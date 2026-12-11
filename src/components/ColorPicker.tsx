import { androidApp } from '../config/android';
import {OverlayEditor} from './OverlayEditor';
import { ControlMorphIcon } from './ControlMorphIcon';
import {
  Check,
  ChevronDown,
  LayoutDashboard,
  Monitor,
  Moon,
  PanelLeft,
  Palette,
  Pipette,
  Plus,
  Settings2,
  Sun,
  Trash2,
  RotateCcw,
  GripVertical,
  EyeOff,
  PanelTop,
  PanelBottom,
  PanelRight,
} from "lucide-react";
import type { AppIconVariant, DashboardCanvasSettings, DashboardItemId, DashboardLayoutRevision, DashboardPlacement, DashboardSectionId, DashboardWidgetSize, Language } from "../types";
import { HomeLayoutEditor, type HomeLayoutValue, type LayoutEditorController } from "./HomeLayoutEditor";
import {SettingsLayoutStudio} from './SettingsLayoutStudio';
import './AppearanceCategories.css';
import './AppearanceStudio.css';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

const PRESET_COLORS = [
  "#6f98dc",
  "#4f7df3",
  "#2798e5",
  "#14b8a6",
  "#48b875",
  "#84b547",
  "#e1ad39",
  "#eb7a3d",
  "#e55c76",
  "#d65acd",
  "#9565e8",
  "#64748b",
  "#334155",
  "#111827",
  "#f3f4f6",
];

interface GradientColorOptions {
  enabled: boolean;
  start: string;
  end: string;
  onEnabledChange: (enabled: boolean) => void;
  onStartChange: (value: string) => void;
  onEndChange: (value: string) => void;
  solidLabel: string;
  gradientLabel: string;
  startLabel: string;
  endLabel: string;
}

interface AppearanceTools {
  preview?: ReactNode;
  themeLibrary?: ReactNode;
  renderLibrary?: (current:HomeLayoutValue,onLoad:(value:HomeLayoutValue)=>void,disabled:boolean)=>ReactNode;
  externalDirty?: boolean;
  onDiscard?:()=>HomeLayoutValue|undefined;
  motion?: {value:boolean;onChange:(value:boolean)=>void};
  logo?:string;
  controllerRef?:RefObject<LayoutEditorController|null>;
  onDirtyChange?:(value:boolean)=>void;
  assetsEditor?: ReactNode;
  language: Language;
  fontFamily: string;
  fontVariant: "normal" | "bold" | "italic" | "oblique";
  fontRendering: "balanced" | "legible";
  fonts: Array<{ value: string; label: string; sample: string }>;
  resolveFontFamily: (value: string) => string | undefined;
  customFontName?: string;
  hasCustomFont: boolean;
  onFontChange: (value: string) => void;
  onFontVariantChange: (value: "normal" | "bold" | "italic" | "oblique") => void;
  onFontRenderingChange: (value: "balanced" | "legible") => void;
  onChooseFont: () => void;
  onRemoveCustomFont: () => void;
  theme: "light" | "dark" | "system";
  onThemeChange: (value: "light" | "dark" | "system") => void;
  fontSize: "small" | "normal" | "large";
  onFontSizeChange: (value: "small" | "normal" | "large") => void;
  uiScale: number;
  onUiScaleChange: (value: number) => void;
  surfaceColor: string;
  onSurfaceColorChange: (value: string) => void;
  onResetTheme: () => void;
  onApply: () => void;
  labels: {
    colors: string;
    personalization: string;
    fonts: string;
    display: string;
    sidebar: string;
    resetTheme: string;
    addFont: string;
    removeFont: string;
    light: string;
    dark: string;
    system: string;
    textSize: string;
    interfaceScale: string;
    small: string;
    normal: string;
    large: string;
    fontStyle: string;
    regular: string;
    bold: string;
    italic: string;
    oblique: string;
    homeScreen: string;
    homeScreenHint: string;
    date: string;
    time: string;
    weather: string;
    streak: string;
    hide: string;
    cornerRadius: string;
    appIcon: string;
    lesson: string;
    continue: string;
    today: string;
    academic: string;
    homework: string;
    stats: string;
    recent: string;
    favorites: string;
  };
  dashboard: {
    order: Array<"date" | "time" | "weather" | "streak">;
    hidden: Array<"date" | "time" | "weather" | "streak">;
    sizes: Partial<Record<"date" | "time" | "weather" | "streak", "small" | "normal" | "large">>;
    onOrderChange: (value: Array<"date" | "time" | "weather" | "streak">) => void;
    onHiddenChange: (value: Array<"date" | "time" | "weather" | "streak">) => void;
    onSizeChange: (id: "date" | "time" | "weather" | "streak", value: "small" | "normal" | "large") => void;
    placements: Partial<Record<DashboardItemId, DashboardPlacement>>;
    canvas?: DashboardCanvasSettings;
    profileId?: string;
    revisions?: DashboardLayoutRevision[];
    onLayoutSave: (value: HomeLayoutValue) => void | Promise<void>;
  };
  sections: {
    order: DashboardSectionId[];
    hidden: DashboardSectionId[];
    sizes: Partial<Record<DashboardSectionId, DashboardWidgetSize>>;
    onOrderChange: (value: DashboardSectionId[]) => void;
    onHiddenChange: (value: DashboardSectionId[]) => void;
    onSizeChange: (id: DashboardSectionId, value: DashboardWidgetSize) => void;
  };
  navigation: {
    order: string[];
    items: Array<{ path: string; label: string }>;
    groups: Array<{ id: string; name: string; itemPaths: string[] }>;
    hiddenPaths: string[];
    labels: Record<string, string>;
    position: "left" | "right" | "top" | "bottom";
    autoHide?:boolean;
    onAutoHideChange?:(value:boolean)=>void;
    onOrderChange: (value: string[]) => void;
    onGroupsChange: (value: Array<{ id: string; name: string; itemPaths: string[] }>) => void;
    onHiddenPathsChange: (value: string[]) => void;
    onLabelsChange: (value: Record<string, string>) => void;
    onPositionChange: (value: "left" | "right" | "top" | "bottom") => void;
  };
  cornerRadius: number;
  onCornerRadiusChange: (value: number) => void;
  appIconVariant: AppIconVariant;
  onAppIconVariantChange: (value: AppIconVariant) => void;
}

function normalizeHex(value: string) {
  const normalized = value.trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(normalized) ? normalized : "#6f98dc";
}

function hexToHsv(hex: string) {
  const value = normalizeHex(hex).slice(1);
  const red = Number.parseInt(value.slice(0, 2), 16) / 255;
  const green = Number.parseInt(value.slice(2, 4), 16) / 255;
  const blue = Number.parseInt(value.slice(4, 6), 16) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let hue = 0;
  if (delta) {
    if (max === red) hue = 60 * (((green - blue) / delta) % 6);
    else if (max === green) hue = 60 * ((blue - red) / delta + 2);
    else hue = 60 * ((red - green) / delta + 4);
  }
  return { h: hue < 0 ? hue + 360 : hue, s: max ? delta / max : 0, v: max };
}

function hsvToHex(hue: number, saturation: number, value: number) {
  const chroma = value * saturation;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const match = value - chroma;
  const [red, green, blue] =
    hue < 60
      ? [chroma, x, 0]
      : hue < 120
        ? [x, chroma, 0]
        : hue < 180
          ? [0, chroma, x]
          : hue < 240
            ? [0, x, chroma]
            : hue < 300
              ? [x, 0, chroma]
              : [chroma, 0, x];
  return `#${[red, green, blue]
    .map((part) =>
      Math.round((part + match) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

export function ColorPicker({
  value,
  onChange,
  label,
  compact = false,
  inline = false,
  gradient,
  appearanceTools,
  requestedPanel,
  motionRequest,
  navigationKey,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  compact?: boolean;
  inline?: boolean;
  gradient?: GradientColorOptions;
  appearanceTools?: AppearanceTools;
  requestedPanel?: string;
  motionRequest?: string;
  navigationKey?: string;
}) {
  const [open, setOpen] = useState(inline);
  const [appearanceSection, setAppearanceSection] = useState<'style' | 'media' | 'display'>('style');
  const [activePanel, setActivePanel] = useState<"colors" | "fonts" | "display" | "media" | "editor">("colors");
  useEffect(() => { if (requestedPanel && ['colors','fonts','display','media','editor'].includes(requestedPanel)) { setActivePanel(requestedPanel as typeof activePanel); setAppearanceSection(requestedPanel==='display'?'display':requestedPanel==='media'?'media':'style'); } }, [requestedPanel, navigationKey]);
  const [editorVisited, setEditorVisited] = useState(false);
  useEffect(() => { if (activePanel === 'editor') setEditorVisited(true); }, [activePanel]);
  const [activeStop, setActiveStop] = useState<"start" | "end">("start");
  const [colorTarget, setColorTarget] = useState<"accent" | "gradient" | "surface">(
    gradient?.enabled ? "gradient" : "accent",
  );
  useEffect(() => {
    if (!gradient?.enabled) setColorTarget(current => current === 'gradient' ? 'accent' : current);
  }, [gradient?.enabled]);
  const editableValue = colorTarget === "surface"
    ? appearanceTools?.surfaceColor || "#20262f"
    : colorTarget === "gradient" && gradient
      ? activeStop === "start" ? gradient.start : gradient.end
      : value;
  const [draft, setDraft] = useState(normalizeHex(editableValue));
  const [selectedHue, setSelectedHue] = useState(() => hexToHsv(editableValue).h);
  const selfCommittedValueRef = useRef<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (requestedPanel === 'display') {
      const disclosure = rootRef.current?.querySelector<HTMLDetailsElement>('.appearance-popover-display');
      if (disclosure) disclosure.open = true;
    }
  }, [requestedPanel, navigationKey, activePanel]);
  const hsv = useMemo(() => hexToHsv(draft), [draft]);
  const previewBackground = gradient?.enabled
    ? `linear-gradient(135deg, ${gradient.start}, ${gradient.end})`
    : draft;

  useEffect(() => {
    const normalized = normalizeHex(editableValue);
    setDraft(normalized);
    if (selfCommittedValueRef.current === normalized) {
      selfCommittedValueRef.current = null;
      return;
    }
    setSelectedHue(hexToHsv(normalized).h);
  }, [editableValue]);
  useEffect(() => {
    if (!open || inline) return;
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [inline, open]);

  const updateDraft = (next: string) => {
    setDraft(normalizeHex(next));
  };

  const commit = (next: string) => {
    const normalized = normalizeHex(next);
    setDraft(normalized);
    selfCommittedValueRef.current = normalized;
    if (colorTarget === "surface" && appearanceTools) {
      appearanceTools.onSurfaceColorChange(normalized);
    } else if (colorTarget === "gradient" && gradient) {
      if (activeStop === "start") gradient.onStartChange(normalized);
      else gradient.onEndChange(normalized);
    } else {
      onChange(normalized);
    }
  };
  const updateSaturation = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.type === "pointermove" && event.buttons === 0) return;
    if (event.type === "pointerdown")
      event.currentTarget.setPointerCapture(event.pointerId);
    const rect = event.currentTarget.getBoundingClientRect();
    const saturation = Math.min(
      1,
      Math.max(0, (event.clientX - rect.left) / rect.width),
    );
    const brightness = Math.min(
      1,
      Math.max(0, 1 - (event.clientY - rect.top) / rect.height),
    );
    const hex = hsvToHex(selectedHue, saturation, brightness);
    if (event.type === "pointerup" || appearanceTools) {
      commit(hex);
    } else {
      updateDraft(hex);
    }
  };

  return (
    <div
      className={`study-color-picker ${compact ? "compact" : ""}${inline ? " inline" : ""}`}
      ref={rootRef}
    >
      {!inline && <button
        type="button"
        className="study-color-trigger"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        {appearanceTools ? (
          <span className="appearance-menu-trigger-icon"><Palette size={16} /></span>
        ) : (
          <i style={{ background: previewBackground }} />
        )}
        {!compact && (
          <strong>
            {appearanceTools
              ? appearanceTools.labels.personalization
              : gradient?.enabled
              ? `${gradient.start.toUpperCase()} → ${gradient.end.toUpperCase()}`
              : draft.toUpperCase()}
          </strong>
        )}
        <ChevronDown size={14} />
      </button>}
      {(inline || open) && (
        <div
          className={`study-color-popover${appearanceTools ? ` appearance-studio panel-${activePanel}` : ""}`}
          role="dialog"
          aria-label={label}
        >
          <header>
            <span>
              <Pipette size={15} />
              {appearanceTools?.labels.personalization ?? label}
            </span>
            {!appearanceTools && <i style={{ background: previewBackground }} />}
          </header>
          {appearanceTools && (
            <div className="appearance-popover-tabs appearance-category-cards" role="tablist" aria-label={appearanceTools.language==='ru'?'Разделы оформления':'Розділи оформлення'}>
              {([
                ["colors", Palette, appearanceTools.language === 'ru' ? 'Оформление' : appearanceTools.language === 'uk' ? 'Оформлення' : 'Appearance'],
                ["editor", LayoutDashboard, appearanceTools.language === "uk" ? "Редактор" : appearanceTools.language === "ru" ? "Редактор" : "Editor"],
              ] as const).map(([panel, Icon, text]) => (
                <button
                  type="button"
                  role="tab"
                  aria-label={text}
                  aria-selected={panel === 'editor' ? activePanel === 'editor' : activePanel !== 'editor'}
                  className={(panel === 'editor' ? activePanel === 'editor' : activePanel !== 'editor') ? "active" : ""}
                  onClick={() => setActivePanel(panel)}
                  key={panel}
                >
                  <Icon size={15} />
                  <span><strong>{text}</strong><small>{(appearanceTools.language==='ru'?{colors:'Цвета, шрифт, логотип и звуки',editor:'Главная, меню и свои макеты'}:appearanceTools.language==='uk'?{colors:'Кольори, шрифт, логотип і звуки',editor:'Головна, меню та свої макети'}:{colors:'Colors, font, logo and sounds',editor:'Home, navigation and saved layouts'})[panel]}</small></span>
                </button>
              ))}
            </div>
          )}
          <div className={appearanceTools && activePanel !== 'editor' ? 'appearance-compact-workspace' : undefined}>
          <div className={appearanceTools && activePanel !== 'editor' ? 'appearance-compact-panel' : undefined}>
          {appearanceTools && activePanel !== 'editor' && <nav className="appearance-section-nav" aria-label={appearanceTools.language==='ru'?'Инструменты оформления':'Інструменти оформлення'}>{(['style','media','display'] as const).map(section=><button type="button" aria-pressed={appearanceSection===section} key={section} onClick={()=>setAppearanceSection(section)}>{(appearanceTools.language==='ru'?{style:'Цвет и шрифт',media:'Логотип и аудио',display:'Размер и вид'}:appearanceTools.language==='uk'?{style:'Колір і шрифт',media:'Логотип і аудіо',display:'Розмір і вигляд'}:{style:'Color & font',media:'Logo & audio',display:'Size & shape'})[section]}</button>)}</nav>}
          <div className={appearanceTools ? 'appearance-unified-grid' : undefined} data-appearance-section={appearanceSection}>
          {(!appearanceTools || activePanel !== "editor" && appearanceSection === "style") && <section className={`appearance-unified-colors${appearanceTools ? ' is-appearance' : ''}`}>
          {gradient && (
            <>
              <div
                className="color-mode-switch"
                role="group"
                aria-label={label}
              >
                <button
                  type="button"
                  className={colorTarget === "accent" ? "active" : ""}
                  onClick={() => {
                    gradient.onEnabledChange(false);
                    setColorTarget("accent");
                  }}
                >
                  {gradient.solidLabel}
                </button>
                <button
                  type="button"
                  className={colorTarget === "gradient" ? "active" : ""}
                  onClick={() => { gradient.onEnabledChange(true); setColorTarget("gradient"); }}
                >
                  {gradient.gradientLabel}
                </button>
                {appearanceTools && <button
                  type="button"
                  className={colorTarget === "surface" ? "active" : ""}
                  onClick={() => setColorTarget("surface")}
                >{appearanceTools.language === "uk" ? "Інтерфейс" : appearanceTools.language === "ru" ? "Интерфейс" : "Interface"}</button>}
              </div>
              {colorTarget === "gradient" && (
                <div className="gradient-color-stops">
                  <button
                    type="button"
                    className={activeStop === "start" ? "active" : ""}
                    onClick={() => setActiveStop("start")}
                  >
                    <i style={{ background: gradient.start }} />
                    <span>
                      <small>{gradient.startLabel}</small>
                      <strong>{gradient.start.toUpperCase()}</strong>
                    </span>
                    {activeStop === "start" && <Check size={13} />}
                  </button>
                  <button
                    type="button"
                    className={activeStop === "end" ? "active" : ""}
                    onClick={() => setActiveStop("end")}
                  >
                    <i style={{ background: gradient.end }} />
                    <span>
                      <small>{gradient.endLabel}</small>
                      <strong>{gradient.end.toUpperCase()}</strong>
                    </span>
                    {activeStop === "end" && <Check size={13} />}
                  </button>
                </div>
              )}
            </>
          )}
          <div
            className="color-saturation-field"
            style={{ backgroundColor: `hsl(${selectedHue} 100% 50%)` }}
            onPointerDown={updateSaturation}
            onPointerMove={updateSaturation}
            onPointerUp={updateSaturation}
          >
            <i
              style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
            />
          </div>
          <input
            className="color-hue-slider"
            type="range"
            min="0"
            max="359"
            value={Math.round(selectedHue)}
            aria-label={`${label}: hue`}
            onChange={(event) => {
              const nextHue = Number(event.target.value);
              setSelectedHue(nextHue);
              commit(hsvToHex(nextHue, hsv.s, hsv.v));
            }}
            onMouseUp={(event) =>
              commit(hsvToHex(Number((event.target as HTMLInputElement).value), hsv.s, hsv.v))
            }
            onTouchEnd={(event) =>
              commit(hsvToHex(Number((event.target as HTMLInputElement).value), hsv.s, hsv.v))
            }
          />
          <div className="color-presets">
            {PRESET_COLORS.map((color) => (
              <button
                type="button"
                key={color}
                aria-label={color}
                className={draft === color ? "active" : ""}
                style={{ background: color }}
                onClick={() => {
                  setSelectedHue(hexToHsv(color).h);
                  commit(color);
                }}
              >
                {draft === color && <Check size={12} />}
              </button>
            ))}
          </div>
          <label className="color-hex-field">
            <span>HEX</span>
            <input
              value={draft.toUpperCase()}
              maxLength={7}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={() => {
                setSelectedHue(hexToHsv(draft).h);
                commit(draft);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  setSelectedHue(hexToHsv(draft).h);
                  commit(draft);
                }
              }}
            />
            {appearanceTools && colorTarget === 'surface' && <button type="button" className="appearance-auto-surface" aria-pressed={!appearanceTools.surfaceColor} onClick={() => appearanceTools.onSurfaceColorChange('')}>Авто</button>}
          </label>
          </section>}
          {appearanceTools && activePanel !== "editor" && appearanceSection === "style" && (
            <div className="appearance-popover-fonts">
              <h3>{appearanceTools.labels.fonts}<small>{appearanceTools.fontFamily === 'Studelyx Custom' ? appearanceTools.customFontName : appearanceTools.fontFamily}</small></h3>
              <div className="appearance-popover-font-grid">
                {[
                  ...appearanceTools.fonts,
                  ...(appearanceTools.hasCustomFont
                    ? [{ value: "Studelyx Custom", label: appearanceTools.customFontName ?? "Custom", sample: "Aa" }]
                    : []),
                ].map((font) => (
                  <button
                    type="button"
                    className={appearanceTools.fontFamily === font.value ? "active" : ""}
                    title={font.label}
                    aria-pressed={appearanceTools.fontFamily === font.value}
                    onClick={() => appearanceTools.onFontChange(font.value)}
                    style={{ fontFamily: appearanceTools.resolveFontFamily(font.value), fontStyle: "normal", fontWeight: 400 }}
                    key={font.value}
                  >
                    <strong>{font.sample}</strong>
                    <small>{font.label}</small>
                    {appearanceTools.fontFamily === font.value && <Check size={13} />}
                  </button>
                ))}
                <button
                  type="button"
                  className="appearance-add-font"
                  onClick={appearanceTools.onChooseFont}
                >
                  <Plus size={19} />
                  <small>{appearanceTools.labels.addFont}</small>
                </button>
              </div>
              <details className="appearance-fold appearance-font-case">
              <summary>{appearanceTools.labels.fontStyle}<ChevronDown size={15}/></summary>
              <div className="appearance-font-variants">
                {(["normal", "bold", "italic", "oblique"] as const).map((variant) => (
                  <button
                    type="button"
                    className={appearanceTools.fontVariant === variant ? "active" : ""}
                    onClick={() => appearanceTools.onFontVariantChange(variant)}
                    key={variant}
                  >
                    <strong className={`font-variant-preview ${variant}`} style={{ fontFamily: appearanceTools.resolveFontFamily(appearanceTools.fontFamily) }}>Aa</strong>
                    <small>{appearanceTools.labels[variant === "normal" ? "regular" : variant]}</small>
                  </button>
                ))}
              </div>
              </details>
              {appearanceTools.hasCustomFont && (
                <button
                  type="button"
                  className="appearance-remove-font"
                  onClick={appearanceTools.onRemoveCustomFont}
                >
                  <Trash2 size={14} />
                  {appearanceTools.labels.removeFont}
                </button>
              )}
            </div>
          )}
          {appearanceTools && activePanel !== "editor" && appearanceSection === "display" && (
            <details open className="appearance-popover-display appearance-fold">
              <summary><Settings2 size={16}/>{appearanceTools.language === 'ru' ? 'Размер и вид' : appearanceTools.language === 'uk' ? 'Розмір і вигляд' : 'Size and display'}<ChevronDown size={15}/></summary>
              <div className="appearance-fold-content">
              <div className="appearance-display-themes">
                {([
                  ["light", Sun, appearanceTools.labels.light],
                  ["dark", Moon, appearanceTools.labels.dark],
                  ["system", Monitor, appearanceTools.labels.system],
                ] as const).map(([theme, Icon, text]) => (
                  <button
                    type="button"
                    className={appearanceTools.theme === theme ? "active" : ""}
                    onClick={() => appearanceTools.onThemeChange(theme)}
                    key={theme}
                  >
                    <Icon size={16} />
                    <span>{text}</span>
                    {appearanceTools.theme === theme && <Check size={12} />}
                  </button>
                ))}
              </div>
              <label className="appearance-display-label">{appearanceTools.labels.textSize}</label>
              <div className="appearance-display-sizes">
                {(["small", "normal", "large"] as const).map((size) => (
                  <button
                    type="button"
                    className={appearanceTools.fontSize === size ? "active" : ""}
                    onClick={() => appearanceTools.onFontSizeChange(size)}
                    key={size}
                  >
                    {appearanceTools.labels[size]}
                  </button>
                ))}
              </div>
              <label className="appearance-scale-control appearance-font-rendering">
                <span>{appearanceTools.language === "ru" ? "Читаемость текста" : appearanceTools.language === "uk" ? "Читабельність тексту" : "Text readability"}</span>
                <select value={appearanceTools.fontRendering} onChange={(event) => appearanceTools.onFontRenderingChange(event.target.value as "balanced" | "legible")}>
                  <option value="balanced">{appearanceTools.language === "ru" ? "Стандартная" : appearanceTools.language === "uk" ? "Стандартна" : "Standard"}</option>
                  <option value="legible">{appearanceTools.language === "ru" ? "Комфортная: плотнее и свободнее" : appearanceTools.language === "uk" ? "Комфортна: щільніше й вільніше" : "Comfort: heavier and more spaced"}</option>
                </select>
              </label>
              <div className="text-readability-preview" style={{fontFamily:appearanceTools.resolveFontFamily(appearanceTools.fontFamily),fontWeight:appearanceTools.fontVariant==='bold'?700:appearanceTools.fontRendering==='legible'?500:400,letterSpacing:appearanceTools.fontRendering==='legible'?'0.01em':'normal',textRendering:appearanceTools.fontRendering==='legible'?'optimizeLegibility':'auto',padding:12,border:'1px solid var(--line-strong)',borderRadius:12}}>
                <p style={{margin:0}}>Aa Бб Іі Її Єє · 08:50–09:30</p><p style={{margin:'6px 0 0'}}>Алгебра · § 12 · x² + y² = 25</p>
              </div>
              <details className="settings-inline-help"><summary>ⓘ {appearanceTools.language==='ru'?'О качестве текста':appearanceTools.language==='uk'?'Про якість тексту':'About text quality'}</summary><p className="lesson-quiet-hint">{appearanceTools.language==='ru'?'Комфортный режим меняет толщину и межбуквенный интервал, сохраняя выбранный шрифт. Сглаживание зависит от Windows и дисплея; пиксельный шрифт не станет гладким. Для обычного текста попробуй Inter или System.':appearanceTools.language==='uk'?'Комфортний режим змінює товщину й міжлітерний інтервал, зберігаючи обраний шрифт. Згладжування залежить від Windows і дисплея; піксельний шрифт не стане гладким. Для звичайного тексту спробуй Inter або System.':'Comfort adjusts weight and spacing without replacing your font. Smoothing depends on the OS/display; a pixel font stays pixelated. Try Inter or System for regular text.'}</p></details>
              <label className="appearance-scale-control">
                <span>{appearanceTools.labels.interfaceScale}<strong>{appearanceTools.uiScale}%</strong></span>
                <input
                  type="range"
                  min="80"
                  max="120"
                  step="5"
                  value={appearanceTools.uiScale}
                  onChange={(event) => appearanceTools.onUiScaleChange(Number(event.target.value))}
                />
              </label>
              <label className="appearance-scale-control">
                <span>{appearanceTools.labels.cornerRadius}<strong>{appearanceTools.cornerRadius}px</strong></span>
                <input type="range" min="4" max="32" step="2" value={appearanceTools.cornerRadius} onChange={(event) => appearanceTools.onCornerRadiusChange(Number(event.target.value))} />
              </label>
              <button type="button" className="appearance-reset-theme" onClick={appearanceTools.onResetTheme}><RotateCcw size={15} />{appearanceTools.labels.resetTheme}</button>
              </div>
            </details>
          )}
          {appearanceTools && activePanel !== 'editor' && <div hidden={appearanceSection !== 'media'}>{appearanceTools.assetsEditor}</div>}
          </div>
          </div>
          {appearanceTools && activePanel !== 'editor' && appearanceTools.preview}
          </div>
          {appearanceTools && (editorVisited || activePanel==='editor') && <div hidden={activePanel!=='editor'}><UnifiedLayoutEditor tools={appearanceTools} motionRequest={motionRequest} /></div>}
        </div>
      )}
    </div>
  );
}

function UnifiedLayoutEditor({ tools, motionRequest }: { tools: AppearanceTools; motionRequest?: string }) {
  const [fullscreen, setFullscreen] = useState(false);
  const [portalHost] = useState(() => document.createElement('div'));
  const inlineAnchor = useRef<HTMLDivElement>(null);
  // Move a stable portal host, not the React editor tree: fullscreen must preserve its draft/undo.
  useLayoutEffect(() => {
    (fullscreen ? document.body : inlineAnchor.current)?.appendChild(portalHost);
    return () => portalHost.remove();
  }, [fullscreen, portalHost]);
  const [activeArea, setActiveArea] = useState<"home" | "settings" | "overlay">("home");
  useEffect(() => { if (motionRequest) setActiveArea("home"); }, [motionRequest]);
  const uk = tools.language === "uk";
  const ru = tools.language === "ru";
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !(event.target as HTMLElement)?.closest('[role="dialog"]')) setFullscreen(false); };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);
  const AreaIcon = activeArea === "home" ? LayoutDashboard : activeArea==='settings'?Settings2:PanelLeft;
  const editor = <section className={`unified-layout-editor${fullscreen ? " is-fullscreen" : ""}`}>
    <header className="unified-layout-editor-header">
      <div><span><AreaIcon size={18} /></span><div><strong>{uk ? "Редактор інтерфейсу" : ru ? "Редактор интерфейса" : "Interface editor"}</strong><small>{activeArea === "home" ? tools.labels.homeScreenHint : activeArea==='settings'?(ru?'Расположение и размеры блоков настроек':'Розташування й розміри блоків налаштувань'):(uk ? 'Картки й оформлення оверлея' : ru ? 'Карточки и оформление оверлея' : 'Overlay cards and appearance')}</small></div></div>
      <div className="unified-layout-editor-actions"><b title="09.10.2026 · Unified design library, canvas menu, widget styles">0.5.0 beta</b><button type="button" className="icon-button" onClick={() => setFullscreen((current) => !current)} title={fullscreen ? (ru ? "Выйти из полноэкранного режима" : "Вийти з повноекранного режиму") : (ru ? "На весь экран" : "На весь екран")}><ControlMorphIcon kind="fullscreen" size={17} active={fullscreen} reduced={tools.motion?.value}/></button></div>
    </header>
    <div className="unified-layout-editor-tabs" role="tablist">
      <button type="button" role="tab" aria-selected={activeArea === "home"} className={activeArea === "home" ? "active" : ""} onClick={() => setActiveArea("home")}><LayoutDashboard size={16} /><span>{tools.labels.homeScreen}</span></button>
      <button type="button" role="tab" aria-selected={activeArea === "settings"} className={activeArea === "settings" ? "active" : ""} onClick={() => setActiveArea("settings")}><Settings2 size={16}/>{ru?'Настройки':uk?'Налаштування':'Settings'}</button>
      {!androidApp && <button type="button" role="tab" aria-selected={activeArea==='overlay'} className={activeArea==='overlay'?'active':''} onClick={()=>setActiveArea('overlay')}><PanelLeft size={16}/>{ru||uk?'Оверлей':'Overlay'}</button>}
    </div>
    <div className="unified-layout-editor-workspace" data-area={activeArea}>
      <div hidden={activeArea!=='home'}><HomeLayoutEditor open embedded externalSaveBar={!fullscreen} showTitle={false} language={tools.language} widgetOrder={tools.dashboard.order} hiddenWidgets={tools.dashboard.hidden} widgetSizes={tools.dashboard.sizes} sectionOrder={tools.sections.order} hiddenSections={tools.sections.hidden} sectionSizes={tools.sections.sizes} placements={tools.dashboard.placements} canvas={tools.dashboard.canvas} profileId={tools.dashboard.profileId} revisions={tools.dashboard.revisions} onClose={() => {}} onSave={tools.dashboard.onLayoutSave} renderLibrary={tools.renderLibrary} externalDirty={tools.externalDirty} onDiscard={tools.onDiscard} controllerRef={tools.controllerRef} onDirtyChange={tools.onDirtyChange} motion={tools.motion} navigationEditor={<SidebarCanvas tools={tools} showTitle={false}/>} /></div>
      {!androidApp && activeArea==='overlay'&&tools.dashboard.profileId&&<OverlayEditor key={tools.dashboard.profileId} userId={tools.dashboard.profileId} language={tools.language}/>}
      {activeArea==='settings'&&tools.dashboard.profileId&&<SettingsLayoutStudio userId={tools.dashboard.profileId} language={tools.language}/>}
    </div>
  </section>;
  return <><div ref={inlineAnchor} />{createPortal(editor, portalHost)}</>;
}

function SidebarCanvas({ tools, showTitle = true }: { tools: AppearanceTools; showTitle?: boolean }) {
  const [dragged, setDragged] = useState<string | null>(null);
  const [selected,setSelected]=useState(tools.navigation.order[0]??'/');
  const uk = tools.language === "uk";
  const selectedItem=tools.navigation.items.find(item=>item.path===selected);
  const selectedGroup=tools.navigation.groups.find(group=>group.itemPaths.includes(selected));
  const groupPaths=tools.navigation.order.filter(path=>selectedGroup?.itemPaths.includes(path));
  const shift=(delta:number)=>{const index=groupPaths.indexOf(selected),target=groupPaths[index+delta];if(!target)return;const order=[...tools.navigation.order],a=order.indexOf(selected),b=order.indexOf(target);[order[a],order[b]]=[order[b],order[a]];tools.navigation.onOrderChange(order)};
  const move = (target: string) => {
    if (!dragged || dragged === target) return;
    const order = [...tools.navigation.order];
    const from = order.indexOf(dragged);
    const to = order.indexOf(target);
    if (from < 0 || to < 0) return;
    order.splice(from, 1);
    order.splice(to, 0, dragged);
    tools.navigation.onOrderChange(order);
  };
  const setGroup = (path: string, groupId: string) => tools.navigation.onGroupsChange(tools.navigation.groups.map((group) => ({
    ...group,
    itemPaths: group.id === groupId ? [...group.itemPaths.filter((item) => item !== path), path] : group.itemPaths.filter((item) => item !== path),
  })));
  const removeGroup = (groupId: string) => {
    if (tools.navigation.groups.length <= 1) return;
    const removed = tools.navigation.groups.find((group) => group.id === groupId);
    const replacement = tools.navigation.groups.find((group) => group.id !== groupId);
    if (!replacement) return;
    tools.navigation.onGroupsChange(tools.navigation.groups
      .filter((group) => group.id !== groupId)
      .map((group) => group.id === replacement.id
        ? { ...group, itemPaths: [...new Set([...group.itemPaths, ...(removed?.itemPaths ?? [])])] }
        : group));
  };
  return <section className="sidebar-canvas-editor canvas-menu-workbench">
    {showTitle && <header><PanelLeft size={19} /><div><strong>{uk ? "Редактор бічного меню" : "Редактор бокового меню"}</strong><small>{uk ? "Перетягуйте пункти — сусідні елементи посунуться автоматично" : "Перетаскивайте пункты — соседние элементы сдвинутся автоматически"}</small></div></header>}
    <div className="sidebar-canvas-controls">
      <div className="sidebar-position-picker" role="group" aria-label={uk ? "Розташування меню" : "Расположение меню"}>
        {([['left', PanelLeft, uk ? 'Ліворуч' : 'Слева'], ['right', PanelRight, uk ? 'Праворуч' : 'Справа'], ['top', PanelTop, uk ? 'Зверху' : 'Сверху'], ['bottom', PanelBottom, uk ? 'Знизу' : 'Снизу']] as const).map(([position, Icon, positionLabel]) => <button type="button" className={tools.navigation.position === position ? "active" : ""} onClick={() => tools.navigation.onPositionChange(position)} key={position}><Icon size={15} /><span>{positionLabel}</span>{tools.navigation.position === position && <Check size={12} />}</button>)}
      </div>
      {tools.navigation.onAutoHideChange&&<label className="canvas-menu-autohide"><input type="checkbox" checked={tools.navigation.autoHide??false} disabled={tools.navigation.position==='top'||tools.navigation.position==='bottom'} onChange={e=>tools.navigation.onAutoHideChange?.(e.target.checked)}/><span>{uk?'Автоприховування компактного меню':'Автоскрытие компактного меню'}<small>{uk?'Для згорнутого меню ліворуч або праворуч.':'Для свёрнутого меню слева или справа.'}</small></span></label>}
      <details className="sidebar-canvas-categories"><summary>{uk?'Категорії меню':'Категории меню'}</summary>
        {tools.navigation.groups.map((group) => <div className="sidebar-canvas-category-row" key={group.id}><label><span>{uk ? "Категорія" : "Категория"}</span><input value={group.name} onChange={(event) => tools.navigation.onGroupsChange(tools.navigation.groups.map((item) => item.id === group.id ? { ...item, name: event.target.value } : item))} /></label><button type="button" className="icon-button danger-soft" disabled={tools.navigation.groups.length <= 1} onClick={() => removeGroup(group.id)} aria-label={uk ? "Видалити категорію" : "Удалить категорию"}><Trash2 size={15} /></button></div>)}
        <button type="button" className="secondary-button" onClick={() => tools.navigation.onGroupsChange([...tools.navigation.groups, { id: crypto.randomUUID(), name: uk ? "Нова категорія" : "Новая категория", itemPaths: [] }])}><Plus size={14} />{uk ? "Додати" : "Добавить"}</button>
      </details>
    </div>
    <div className="sidebar-canvas-shell" data-position={tools.navigation.position} aria-label={uk?'Макет меню':'Макет меню'}>
      <div className="sidebar-canvas-brand"><img src={tools.logo??'/studelyx-logo.png'} alt=""/><strong>Studelyx</strong></div>
      {tools.navigation.groups.map((group) => {
        const paths = tools.navigation.order.filter((path) => group.itemPaths.includes(path));
        if (!paths.length) return null;
        return <section key={group.id}><h4>{group.name}</h4>{paths.map((path) => {
          const item = tools.navigation.items.find((entry) => entry.path === path);
          if (!item) return null;
          const hidden = tools.navigation.hiddenPaths.includes(path);
          return <button type="button" draggable aria-pressed={selected===path} className={`canvas-menu-item${dragged === path ? " dragging" : ""}${hidden ? " is-hidden" : ""}`} onClick={()=>setSelected(path)} onDragStart={(event) => {setSelected(path);setDragged(path);event.dataTransfer.effectAllowed="move";event.dataTransfer.setData('text/plain',path)}} onDrop={event=>{event.preventDefault();move(path);setDragged(null)}} onDragOver={event=>event.preventDefault()} onDragEnd={()=>setDragged(null)} key={path}><GripVertical size={16}/><span>{tools.navigation.labels[path]||item.label}</span>{hidden&&<EyeOff size={14}/>}</button>;
        })}</section>;
      })}
    </div>
    {selectedItem&&<aside className="canvas-menu-inspector"><h3>{uk?'Властивості пункту':'Свойства пункта'}</h3><small>{selectedItem.label}</small><label>{uk?'Назва':'Название'}<input aria-label={uk?'Назва пункту':'Название пункта'} maxLength={80} value={tools.navigation.labels[selected]??selectedItem.label} onChange={e=>tools.navigation.onLabelsChange({...tools.navigation.labels,[selected]:e.target.value})}/></label><label>{uk?'Категорія':'Категория'}<select value={selectedGroup?.id??''} onChange={e=>setGroup(selected,e.target.value)}>{tools.navigation.groups.map(group=><option key={group.id} value={group.id}>{group.name}</option>)}</select></label><label className="canvas-menu-visibility"><input type="checkbox" checked={!tools.navigation.hiddenPaths.includes(selected)} onChange={e=>tools.navigation.onHiddenPathsChange(e.target.checked?tools.navigation.hiddenPaths.filter(path=>path!==selected):[...tools.navigation.hiddenPaths,selected])}/>{uk?'Показувати в меню':'Показывать в меню'}</label><div className="canvas-menu-move"><button type="button" className="secondary-button" disabled={groupPaths.indexOf(selected)<=0} onClick={()=>shift(-1)}>{uk?'↑ Раніше':'↑ Раньше'}</button><button type="button" className="secondary-button" disabled={groupPaths.indexOf(selected)>=groupPaths.length-1} onClick={()=>shift(1)}>{uk?'↓ Пізніше':'↓ Позже'}</button></div><button type="button" className="secondary-button" onClick={()=>{const labels={...tools.navigation.labels};delete labels[selected];tools.navigation.onLabelsChange(labels)}}>{uk?'Початкова назва':'Исходное название'}</button></aside>}
  </section>;
}
