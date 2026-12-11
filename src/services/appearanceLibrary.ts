import { db } from '../database/db';
import { useAppStore } from '../store/useAppStore';
import { captureAppearance, type AppearanceTheme, type AppearanceThemeData } from './appearanceThemesModel';
import { normalizeSoundSet, soundFileIds, type SoundSet, type SavedSoundSet } from './soundSets';
import type { UserSettings } from '../types';

export async function changeAppearanceLibrary(userId: string, change: (settings: UserSettings) => Partial<UserSettings>) {
  await db.transaction('rw', db.settings, async () => {
    const settings = await db.settings.where('userId').equals(userId).first();
    if (!settings || useAppStore.getState().userId !== userId) throw Error('Профиль изменился / Профіль змінився');
    await db.settings.update(settings.id, change(settings));
    if (useAppStore.getState().userId !== userId) throw Error('Профиль изменился / Профіль змінився');
  });
}
function cleanName(name: string, existing: Array<{ name: string }>) {
  const cleaned = name.trim().slice(0, 60);
  if (!cleaned) throw Error('Введите название / Введіть назву');
  if (existing.some(item => item.name.toLocaleLowerCase() === cleaned.toLocaleLowerCase())) throw Error('Название уже есть / Назва вже є');
  if (existing.length >= 12) throw Error('Максимум 12 / Щонайбільше 12');
  return cleaned;
}
export function saveAppearanceTheme(userId: string, name: string, appearance: AppearanceThemeData) {
  return changeAppearanceLibrary(userId, settings => ({ appearanceThemes: [...(settings.appearanceThemes ?? []), {
    id: crypto.randomUUID(), name: cleanName(name, settings.appearanceThemes ?? []), updatedAt: new Date().toISOString(), appearance: captureAppearance(appearance),
  }] }));
}
export function saveSoundSet(userId: string, name: string, value: SoundSet) {
  return changeAppearanceLibrary(userId, settings => ({ savedSoundSets: [...(settings.savedSoundSets ?? []), {
    id: crypto.randomUUID(), name: cleanName(name, settings.savedSoundSets ?? []), value: normalizeSoundSet(value),
  }] }));
}
export function deleteAppearanceTheme(userId: string, expected: AppearanceTheme) {
  return changeAppearanceLibrary(userId, settings => {
    if (JSON.stringify(settings.appearanceThemes?.find(t => t.id === expected.id)) !== JSON.stringify(expected)) throw Error('Тема изменилась / Тема змінилась');
    return { appearanceThemes: settings.appearanceThemes?.filter(t => t.id !== expected.id) };
  });
}
export function deleteSoundSet(userId: string, expected: SavedSoundSet) {
  return changeAppearanceLibrary(userId, settings => {
    if (JSON.stringify(settings.savedSoundSets?.find(s => s.id === expected.id)) !== JSON.stringify(expected)) throw Error('Набор изменился / Набір змінився');
    return { savedSoundSets: settings.savedSoundSets?.filter(s => s.id !== expected.id) };
  });
}
export async function applyAppearanceTheme(userId: string, input: AppearanceThemeData, expected?: AppearanceTheme) {
  const appearance = captureAppearance(input);
  await db.transaction('rw', db.settings, db.files, async () => {
    const settings = await db.settings.where('userId').equals(userId).first();
    if (!settings || useAppStore.getState().userId !== userId) throw Error('Профиль изменился / Профіль змінився');
    if (expected && JSON.stringify(settings.appearanceThemes?.find(t => t.id === expected.id)) !== JSON.stringify(expected)) throw Error('Тема изменилась / Тема змінилась');
    for (const id of soundFileIds(appearance)) {
      const file = await db.files.get(id);
      if (!file || file.userId !== userId) throw Error('Файл звука недоступен / Файл звуку недоступний');
    }
    await db.settings.update(settings.id, appearance);
    if (useAppStore.getState().userId !== userId) throw Error('Профиль изменился / Профіль змінився');
  });
  if (useAppStore.getState().userId === userId) useAppStore.setState({ theme: appearance.theme, fontFamily: appearance.fontFamily });
  return appearance;
}
