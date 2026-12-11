import type {DashboardLayoutDocument} from '../types/index.ts';
import {cleanTemplateLayout} from './dashboardTemplatesModel.ts';
import {cleanDesignExtras, type DesignExtras} from './designPresetsModel.ts';
import {soundFileIds} from './soundSets.ts';

export const MAX_DESIGN_FILE_BYTES = 90 * 1024 * 1024;
export const MAX_DESIGN_ASSET_BYTES = 60 * 1024 * 1024;
export type DesignAsset = {id: string; kind: 'wallpaper' | 'audio'; data: string};
export type DesignPackage = DesignExtras & {
  kind: 'studelyx-design'; version: 1; name: string;
  layout?: DashboardLayoutDocument; assets: DesignAsset[];
};
export type TransferDesign = DesignExtras & {layout?: DashboardLayoutDocument};
const fail = () => Error('Некорректный или неполный файл оформления / Некоректний або неповний файл оформлення / Invalid or incomplete design file');
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Only visual settings; never copy a profile, automation or account configuration. */
export function cleanTransferDesign(value: TransferDesign): TransferDesign {
  if (!object(value) || (!value.layout && !value.appearance)) throw fail();
  if (value.appearance && !object(value.appearance) || value.navigation && !object(value.navigation)) throw fail();
  const design = {...cleanDesignExtras(value), ...(value.layout ? {layout: cleanTemplateLayout(value.layout)} : {})};
  const source = value.appearance, appearance = design.appearance;
  if (source && appearance) {
    if (source.customFontData && source.customFontData !== appearance.customFontData
      || source.customLogoData && source.customLogoData !== appearance.customLogoData
      || appearance.fontFamily === 'Studelyx Custom' && !appearance.customFontData) throw fail();
    for (const [tone, clip] of Object.entries(source.interfaceSoundSet?.clips ?? {})) {
      if (!object(clip) || !Object.values(appearance.interfaceSoundSet.clips).some(c => c.fileId === clip.fileId)
        || !(tone in appearance.interfaceSoundSet.clips)) throw fail();
    }
    if (source.homeAudio?.clip && !appearance.homeAudio.clip
      || appearance.homeAudio.source === 'custom' && !appearance.homeAudio.clip) throw fail();
  }
  const background = value.layout?.canvas?.background;
  if (background && background.kind !== design.layout?.canvas?.background?.kind) throw fail();
  return design;
}

export function designReferences(design: TransferDesign) {
  const refs = new Map<string, 'wallpaper' | 'audio'>();
  for (const id of soundFileIds(design.appearance)) refs.set(id, 'audio');
  const wallpaper = design.layout?.canvas?.background?.mediaId;
  if (wallpaper) {
    if (refs.has(wallpaper)) throw fail();
    refs.set(wallpaper, 'wallpaper');
  }
  return refs;
}

export function remapDesignAssets(design: TransferDesign, ids: Map<string, string>): TransferDesign {
  const next = cleanTransferDesign(design);
  const remap = (id: string) => {const mapped = ids.get(id); if (!mapped) throw fail(); return mapped;};
  for (const clip of Object.values(next.appearance?.interfaceSoundSet.clips ?? {})) clip.fileId = remap(clip.fileId);
  if (next.appearance?.homeAudio.clip) next.appearance.homeAudio.clip.fileId = remap(next.appearance.homeAudio.clip.fileId);
  const background = next.layout?.canvas?.background;
  if (background?.mediaId) background.mediaId = remap(background.mediaId);
  return next;
}

export function decodeDesignAsset(asset: DesignAsset) {
  const match = /^data:([a-z0-9.+/-]+);base64,([A-Za-z0-9+/]+={0,2})$/i.exec(asset.data);
  if (!match || match[2].length % 4 || match[2].length > Math.ceil(25 * 1024 * 1024 / 3) * 4) throw fail();
  const type = match[1].toLowerCase();
  if (asset.kind === 'wallpaper' ? !/^(image\/gif|video\/(mp4|webm))$/.test(type)
    : !/^(audio\/(mpeg|mp3|wav|wave|x-wav|ogg|mp4|m4a|x-m4a|webm)|video\/webm|application\/ogg)$/.test(type)) throw fail();
  let binary: string;
  try {binary = atob(match[2]);} catch {throw fail();}
  if (!binary.length || binary.length > (asset.kind === 'wallpaper' ? 20 : 25) * 1024 * 1024) throw fail();
  return new Blob([Uint8Array.from(binary, c => c.charCodeAt(0))], {type});
}

export function readDesignPackage(value: unknown): DesignPackage {
  if (!object(value) || value.kind !== 'studelyx-design' || value.version !== 1
    || typeof value.name !== 'string' || !value.name.trim() || value.name.trim().length > 80
    || !Array.isArray(value.assets) || value.assets.length > 32) throw fail();
  const design = cleanTransferDesign(value as TransferDesign), refs = designReferences(design);
  const seen = new Set<string>(); let total = 0;
  const assets = value.assets.map((raw: unknown): DesignAsset => {
    if (!object(raw) || typeof raw.id !== 'string' || seen.has(raw.id)
      || refs.get(raw.id) !== raw.kind || typeof raw.data !== 'string') throw fail();
    seen.add(raw.id);
    const asset = {id: raw.id, kind: raw.kind as DesignAsset['kind'], data: raw.data};
    total += decodeDesignAsset(asset).size;
    if (total > MAX_DESIGN_ASSET_BYTES) throw fail();
    return asset;
  });
  if (seen.size !== refs.size) throw fail();
  return {kind: 'studelyx-design', version: 1, name: value.name.trim(), ...design, assets};
}
