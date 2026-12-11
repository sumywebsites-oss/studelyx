import { db } from '../database/db';
import { useAppStore } from '../store/useAppStore';
import type { SoundClip } from './soundSets';
import { soundFileIds } from './soundSets';

export async function readCustomLogo(file: File) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || !file.size || file.size > 5 * 1024 * 1024)
    throw Error('PNG, JPG, WebP · ≤ 5 MB');
  const bitmap = await createImageBitmap(file);
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 25000000) throw Error('≤ 25 MP');
    const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally { bitmap.close(); }
}
export async function importSoundClip(userId: string, file: File): Promise<SoundClip> {
  if (!file.size || file.size > 2 * 1024 * 1024 || !/\.(mp3|wav|ogg|m4a|webm)$/i.test(file.name))
    throw Error('MP3, WAV, OGG, M4A, WebM · ≤ 2 MB · ≤ 5 s');
  const context = new AudioContext();
  let duration: number;
  try {
    const bytes = await file.arrayBuffer();
    const buffer = await context.decodeAudioData(bytes);
    duration = buffer.duration;
    if (!Number.isFinite(duration) || duration <= 0 || duration > 5) throw Error('≤ 5 s');
  } finally { await context.close(); }
  const id = crypto.randomUUID();
  await db.transaction('rw', db.files, db.settings, async () => {
    if (useAppStore.getState().userId !== userId || !await db.settings.where('userId').equals(userId).first()) throw Error('Профиль изменился / Профіль змінився');
    await db.files.add({ id, userId, name: file.name.slice(0, 120), type: file.type || 'audio/mpeg', size: file.size, data: file, createdAt: new Date().toISOString() });
    if (useAppStore.getState().userId !== userId) throw Error('Профиль изменился / Профіль змінився');
  });
  return { fileId: id, name: file.name.slice(0, 120), duration };
}

/** Metadata validation without decoding an entire long track into memory. */
export async function importHomeMusic(userId:string,file:File):Promise<SoundClip> {
  if (!file.size || file.size>25*1024*1024 || !/\.(mp3|wav|ogg|m4a|webm)$/i.test(file.name)) throw Error('MP3, WAV, OGG, M4A, WebM · ≤ 25 MB · ≤ 30 min');
  const url=URL.createObjectURL(file),audio=new Audio();
  let duration:number;
  try { duration=await new Promise<number>((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Не удалось прочитать аудио / Не вдалося прочитати аудіо')),10000);
    audio.onloadedmetadata=()=>{clearTimeout(timer);const d=audio.duration;if(!Number.isFinite(d)||d<=0||d>1800)reject(Error('≤ 30 min'));else resolve(d)};
    audio.onerror=()=>{clearTimeout(timer);reject(Error('Неподдерживаемое аудио / Непідтримуване аудіо'))};audio.preload='metadata';audio.src=url;
  }); } finally {audio.onloadedmetadata=null;audio.onerror=null;audio.removeAttribute('src');audio.load();URL.revokeObjectURL(url)}
  const id=crypto.randomUUID();
  await db.transaction('rw',db.files,db.settings,async()=>{
    if(useAppStore.getState().userId!==userId||!await db.settings.where('userId').equals(userId).first())throw Error('Профиль изменился / Профіль змінився');
    await db.files.add({id,userId,name:file.name.slice(0,120),type:file.type||'audio/mpeg',size:file.size,data:file,createdAt:new Date().toISOString()});
    if(useAppStore.getState().userId!==userId)throw Error('Профиль изменился / Профіль змінився');
  });
  return {fileId:id,name:file.name.slice(0,120),duration};
}

/** Only removes this editor's temporary uploads, never library or active assets. */
export async function discardSoundUploads(userId: string, ids: string[]) {
  if (!ids.length) return;
  await db.transaction('rw', db.settings, db.files, async () => {
    const settings = await db.settings.where('userId').equals(userId).first();
    const retained = new Set(soundFileIds(settings));
    for (const id of ids) {
      const file = await db.files.get(id);
      if (file?.userId === userId && !retained.has(id)) await db.files.delete(id);
    }
  });
}
