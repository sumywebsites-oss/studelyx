import { INTERFACE_SOUND_PREVIEWS, type InterfaceTone } from './interfaceSounds.ts';
import {normalizeHomeAudio, type HomeAudioSettings} from './homeAudio.ts';

export type SoundPreset = 'system' | 'pixel' | 'tactical' | 'laboratory' | 'minecraft' | 'half-life' | 'cs';
export type SoundClip = { fileId: string; name: string; duration: number };
export type SoundSet = { preset: SoundPreset; clips: Partial<Record<InterfaceTone, SoundClip>> };
export type SavedSoundSet = { id: string; name: string; value: SoundSet };
export const SOUND_PRESETS: Array<{ id: SoundPreset; name: string }> = [
  { id: 'system', name: 'Studelyx' }, { id: 'pixel', name: 'Pixel' },
  { id: 'tactical', name: 'Tactical' }, { id: 'laboratory', name: 'Laboratory' },
  { id: 'minecraft', name: 'Minecraft · архив' }, { id: 'half-life', name: 'Half-Life · архив' }, { id: 'cs', name: 'CS · архив' },
];
export function isInterfaceTone(value: unknown): value is InterfaceTone {
  return INTERFACE_SOUND_PREVIEWS.some(item => item.tone === value);
}
export function normalizeSoundSet(value?: Partial<SoundSet> | null): SoundSet {
  const preset = SOUND_PRESETS.some(item => item.id === value?.preset) ? value!.preset! : 'system';
  const clips: SoundSet['clips'] = {};
  for (const { tone } of INTERFACE_SOUND_PREVIEWS) {
    const clip = value?.clips?.[tone];
    if (clip && typeof clip.fileId === 'string' && clip.fileId.length <= 120 && typeof clip.name === 'string'
      && Number.isFinite(clip.duration) && clip.duration > 0 && clip.duration <= 5) {
      clips[tone] = { fileId: clip.fileId, name: clip.name.slice(0, 120), duration: clip.duration };
    }
  }
  return { preset, clips };
}
export function soundFileIds(settings?: {
  interfaceSoundSet?: SoundSet; savedSoundSets?: SavedSoundSet[];
  homeAudio?: HomeAudioSettings;
  appearanceThemes?: Array<{ appearance: { interfaceSoundSet: SoundSet; homeAudio?: HomeAudioSettings } }>;
  dashboardLayoutTemplates?: Array<{appearance?:{interfaceSoundSet:SoundSet;homeAudio?:HomeAudioSettings}}>;
}) {
  const designs=(settings?.dashboardLayoutTemplates??[]).flatMap(t=>t.appearance?[t.appearance]:[]);
  const clips = [settings?.interfaceSoundSet, ...(settings?.savedSoundSets ?? []).map(s => s.value),
    ...(settings?.appearanceThemes ?? []).map(t => t.appearance.interfaceSoundSet),...designs.map(t=>t.interfaceSoundSet)]
    .flatMap(set => Object.values(normalizeSoundSet(set).clips).map(clip => clip.fileId));
  const music=[settings?.homeAudio,...(settings?.appearanceThemes??[]).map(t=>t.appearance.homeAudio),...designs.map(t=>t.homeAudio)].flatMap(value=>{const clip=normalizeHomeAudio(value).clip;return clip?[clip.fileId]:[]});
  return [...new Set([...clips,...music])];
}
