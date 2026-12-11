import {db} from '../database/db';
import {useAppStore} from '../store/useAppStore';
import type {DashboardLayoutDocument, FileRecord} from '../types';
import {cleanDashboardTemplates} from './dashboardTemplatesModel';
import {prepareWallpaperMedia} from './wallpaperMedia';
import {cleanTransferDesign, decodeDesignAsset, designReferences, MAX_DESIGN_FILE_BYTES, readDesignPackage, remapDesignAssets, type DesignPackage, type TransferDesign} from './designTransferModel';

const profileError = () => Error('Профиль изменился / Профіль змінився / Profile changed');
const checkProfile = (userId: string) => {if (useAppStore.getState().userId !== userId) throw profileError();};
const dataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader(); reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob);
});
export type PreparedDesign = {file: DesignPackage; files: Map<string, Blob>};

/** Decode before confirmation, without storing anything or changing the current design. */
export async function prepareDesignImport(value: unknown): Promise<PreparedDesign> {
  const file = readDesignPackage(value), files = new Map<string, Blob>();
  for (const asset of file.assets) {
    const blob = decodeDesignAsset(asset);
    if (asset.kind === 'wallpaper') {
      const prepared = await prepareWallpaperMedia(new File([blob], 'wallpaper', {type: blob.type}));
      const background = file.layout?.canvas?.background;
      if (!background || background.kind !== prepared.kind) throw Error('Wallpaper format mismatch');
      background.poster = prepared.poster;
    } else {
      const clips = Object.values(file.appearance?.interfaceSoundSet.clips ?? {}).filter(c => c.fileId === asset.id);
      const music = file.appearance?.homeAudio.clip;
      if (clips.length && blob.size > 2 * 1024 * 1024) throw Error('Звук события: до 2 МБ / Event sound: up to 2 MB');
      // Metadata for music avoids decoding a full 30-minute track into memory.
      const url = URL.createObjectURL(blob), audio = new Audio();
      try {
        const duration = await new Promise<number>((resolve, reject) => {
          const timer = setTimeout(() => reject(Error('Не удалось прочитать аудио / Cannot read audio')), 10000);
          audio.onloadedmetadata = () => {clearTimeout(timer); resolve(audio.duration);};
          audio.onerror = () => {clearTimeout(timer); reject(Error('Неподдерживаемое аудио / Unsupported audio'));};
          audio.preload = 'metadata'; audio.src = url;
        });
        if (!Number.isFinite(duration) || duration <= 0 || duration > (clips.length ? 5 : 1800)) throw Error('Недопустимая длительность аудио / Invalid audio duration');
        for (const clip of clips) clip.duration = duration;
        if (music?.fileId === asset.id) music.duration = duration;
      } finally {audio.onloadedmetadata = null; audio.onerror = null; audio.removeAttribute('src'); audio.load(); URL.revokeObjectURL(url);}
    }
    files.set(asset.id, blob);
  }
  if (file.appearance?.customFontData) await new FontFace('StudelyxImportCheck', `url("${file.appearance.customFontData}")`).load();
  if (file.appearance?.customLogoData) {
    const asset = await (await fetch(file.appearance.customLogoData)).blob();
    const bitmap = await createImageBitmap(asset); bitmap.close();
  }
  return {file, files};
}

export async function exportDesignPackage(userId: string, name: string, value: TransferDesign) {
  checkProfile(userId);
  const design = cleanTransferDesign(value), ids = new Map<string, string>(), assets: DesignPackage['assets'] = [];
  for (const [id, kind] of designReferences(design)) {
    const file = await db.files.get(id);
    if (!file || file.userId !== userId || !file.data.size || file.data.size > (kind === 'wallpaper' ? 20 : 25) * 1024 * 1024)
      throw Error('Файл оформления недоступен. Выбери его заново. / Design asset unavailable. Choose it again.');
    const portable = `${kind === 'wallpaper' ? 'wallpaper' : 'sound'}-asset-${ids.size}`;
    ids.set(id, portable);
    assets.push({id: portable, kind, data: await dataUrl(new Blob([file.data], {type: file.data.type || file.type}))});
  }
  const result = readDesignPackage({kind: 'studelyx-design', version: 1, name, ...remapDesignAssets(design, ids), assets});
  if (new Blob([JSON.stringify(result)]).size > MAX_DESIGN_FILE_BYTES) throw Error('Оформление больше 90 МБ / Design exceeds 90 MB');
  checkProfile(userId);
  return result;
}

/** Assets and library entry commit together; cancellation and failed saves leave no orphan uploads. */
export async function saveImportedDesign(userId: string, name: string, prepared: PreparedDesign, fallback: DashboardLayoutDocument) {
  checkProfile(userId);
  const file = readDesignPackage(prepared.file), ids = new Map<string, string>(), records: FileRecord[] = [];
  const now = new Date().toISOString();
  for (const asset of file.assets) {
    const blob = prepared.files.get(asset.id);
    if (!blob) throw Error('Missing prepared asset');
    const id = asset.kind === 'wallpaper' ? `wallpaper-${crypto.randomUUID()}` : crypto.randomUUID();
    ids.set(asset.id, id);
    records.push({id, userId, name: asset.kind === 'wallpaper' ? 'Imported wallpaper' : 'Imported design audio', type: blob.type, size: blob.size, data: blob, createdAt: now});
  }
  const design = remapDesignAssets(file, ids);
  const next = {id: crypto.randomUUID(), name: name.trim(), updatedAt: now, ...design, layout: design.layout ?? fallback};
  await db.transaction('rw', db.settings, db.files, async () => {
    checkProfile(userId);
    const settings = await db.settings.where('userId').equals(userId).first();
    if (!settings) throw profileError();
    if (settings.dashboardLayoutTemplates?.some(t => t.name.toLocaleLowerCase() === next.name.toLocaleLowerCase())) throw Error('Такое имя уже есть / Така назва вже є / Name already exists');
    const templates = cleanDashboardTemplates([...(settings.dashboardLayoutTemplates ?? []), next]);
    const wallpaperBytes = records.filter(r => r.id.startsWith('wallpaper-')).reduce((sum, r) => sum + r.size, 0);
    if (wallpaperBytes) {
      const existing = await db.files.where('userId').equals(userId).filter(f => f.id.startsWith('wallpaper-')).toArray();
      if (existing.reduce((sum, r) => sum + r.size, 0) + wallpaperBytes > 100 * 1024 * 1024) throw Error('Обои занимают более 100 МБ / Wallpapers exceed 100 MB');
    }
    await db.files.bulkAdd(records);
    await db.settings.update(settings.id, {dashboardLayoutTemplates: templates});
    checkProfile(userId);
  });
  return next.id;
}
