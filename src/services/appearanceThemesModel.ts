import type { UserSettings } from '../types';
import { normalizeSoundSet, type SoundSet } from './soundSets.ts';
import { normalizeHomeAudio, type HomeAudioSettings } from './homeAudio.ts';

/** Appearance only. Applying a theme must not move widgets, change a profile or enable automation. */
export type AppearanceThemeData = {
  theme: UserSettings['theme']; accentColor: string; surfaceColor: string;
  gradientEnabled: boolean; gradientStart: string; gradientEnd: string;
  fontFamily: string; fontVariant: NonNullable<UserSettings['fontVariant']>;
  fontRendering: NonNullable<UserSettings['fontRendering']>; fontSize: UserSettings['fontSize'];
  uiScale: number; cornerRadius: number; customFontName?: string; customFontData?: string;
  appIconVariant: NonNullable<UserSettings['appIconVariant']>; customLogoData?: string; customLogoName?: string;
  interfaceSounds: boolean; interfaceSoundVolume: number; interfaceSoundSet: SoundSet;
  homeAudio: HomeAudioSettings;
};
export type AppearanceTheme = { id: string; name: string; updatedAt: string; appearance: AppearanceThemeData };
const hex = (value: unknown, fallback: string) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
const bounded = (value: unknown, fallback: number, min: number, max: number) => typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
export const safeLogo = (value: unknown): value is string => typeof value === 'string' && value.length <= 400000 && /^data:image\/png;base64,[a-z0-9+/]+=*$/i.test(value);
export function captureAppearance(value: Partial<AppearanceThemeData>): AppearanceThemeData {
  const customFontData = typeof value.customFontData === 'string' && value.customFontData.length <= 9000000
    && /^data:[a-z0-9.+/-]+;base64,[a-z0-9+/]+=*$/i.test(value.customFontData) ? value.customFontData : undefined;
  return {
    theme: value.theme === 'light' || value.theme === 'system' ? value.theme : 'dark',
    accentColor: hex(value.accentColor, '#6f98dc'), surfaceColor: hex(value.surfaceColor, ''),
    gradientEnabled: value.gradientEnabled === true, gradientStart: hex(value.gradientStart, '#8aade6'), gradientEnd: hex(value.gradientEnd, '#4f73b3'),
    fontFamily: typeof value.fontFamily === 'string' ? value.fontFamily.slice(0, 100) : 'System',
    fontVariant: ['normal', 'bold', 'italic', 'oblique'].includes(value.fontVariant ?? '') ? value.fontVariant! : 'normal',
    fontRendering: value.fontRendering === 'legible' ? 'legible' : 'balanced',
    fontSize: value.fontSize === 'large' || value.fontSize === 'small' ? value.fontSize : 'normal',
    uiScale: bounded(value.uiScale, 100, 80, 120), cornerRadius: bounded(value.cornerRadius, 18, 4, 32),
    customFontData, customFontName: typeof value.customFontName === 'string' ? value.customFontName.slice(0, 120) : undefined,
    appIconVariant: ['classic', 'cloud', 'pixel', 'light'].includes(value.appIconVariant ?? '') ? value.appIconVariant! : 'classic',
    customLogoData: safeLogo(value.customLogoData) ? value.customLogoData : undefined,
    customLogoName: typeof value.customLogoName === 'string' ? value.customLogoName.slice(0, 120) : undefined,
    interfaceSounds: value.interfaceSounds !== false, interfaceSoundVolume: bounded(value.interfaceSoundVolume, 28, 0, 100),
    interfaceSoundSet: normalizeSoundSet(value.interfaceSoundSet),
    homeAudio: normalizeHomeAudio(value.homeAudio),
  };
}
export const STANDARD_APPEARANCE = captureAppearance({});
export const PIXEL_APPEARANCE = captureAppearance({ ...STANDARD_APPEARANCE, accentColor: '#78be58', surfaceColor: '#263426',
  fontFamily: 'Press Start 2P', fontSize: 'small', cornerRadius: 4, interfaceSoundSet: { preset: 'pixel', clips: {} } });
export const GAME_APPEARANCES = [
 {id:'builtin:minecraft',name:'Minecraft',updatedAt:'',appearance:captureAppearance({...PIXEL_APPEARANCE,interfaceSoundSet:{preset:'minecraft',clips:{}}})},
 {id:'builtin:half-life',name:'Half-Life',updatedAt:'',appearance:captureAppearance({...STANDARD_APPEARANCE,accentColor:'#eaa348',surfaceColor:'#30281e',interfaceSoundSet:{preset:'half-life',clips:{}},homeAudio:{enabled:false,volume:15,source:'half-life-lab'}})},
 {id:'builtin:cs',name:'CS',updatedAt:'',appearance:captureAppearance({...STANDARD_APPEARANCE,accentColor:'#d7b568',surfaceColor:'#252b31',cornerRadius:8,interfaceSoundSet:{preset:'cs',clips:{}},homeAudio:{enabled:false,volume:15,source:'cs-water'}})},
];
export function logoSource(value?: Partial<Pick<AppearanceThemeData, 'customLogoData' | 'appIconVariant'>>) {
  if (safeLogo(value?.customLogoData)) return value.customLogoData;
  return value?.appIconVariant && value.appIconVariant !== 'classic' && ['cloud', 'pixel', 'light'].includes(value.appIconVariant)
    ? `/icons/studyflow-${value.appIconVariant}.png` : '/studelyx-logo.png';
}
