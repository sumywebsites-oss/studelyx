import { socialCall } from './socialBackend'
import { useAppStore } from '../store/useAppStore'
import { offerUndoDelete } from './undoDelete'
import { db } from '../database/db'

export type SocialTrashKind = 'post' | 'profileComment' | 'contentComment' | 'group' | 'membership' | 'news' | 'content' | 'report'
export interface SocialTrashRow { id: string; kind: SocialTrashKind; title: string; deletedAt: string; expiresAt: string }
export const listSocialTrash = () => socialCall<SocialTrashRow[]>('trashList')
export async function restoreSocialTrash(trashId: string) {
  await socialCall('trashRestore', { trashId })
  window.dispatchEvent(new Event('studelyx:social-restored'))
}
export const purgeSocialTrash = (trashId: string) => socialCall('trashPurge', { trashId })
export async function moveSocialToTrash(kind: SocialTrashKind, parentId: string, id: string) {
  const userId = useAppStore.getState().userId!
  const settings = await db.settings.where('userId').equals(userId).first()
  const result = await socialCall<{ trashId: string }>('trashMove', { kind, parentId, id, days: settings?.trashRetentionDays || 30 })
  offerUndoDelete({ userId, message: 'Запись в сетевой корзине / Запис у мережевому кошику', undo: () => restoreSocialTrash(result.trashId) })
  return result
}
