import { db } from '../database/db'
import type { AdminContentStatus, AdminContentType } from './contentAdmin'

export interface AdminDraftFields { type: AdminContentType; status: AdminContentStatus; version: string; title: string; description: string; changes: string; imageData: string }
export interface AdminDraftRecord { id: string; userId: string; ownerUid: string; entryId: string; fields: AdminDraftFields; updatedAt: string }
export const adminDraftId = (userId: string, ownerUid: string, entryId = 'new') => JSON.stringify([userId, ownerUid, entryId])
export async function persistAdminDraft(userId: string, ownerUid: string, entryId: string, fields: AdminDraftFields) {
  if (!ownerUid || !userId) throw new Error('Войдите в аккаунт / Увійдіть в акаунт')
  const id = adminDraftId(userId, ownerUid, entryId)
  await db.adminDrafts.put({ id, userId, ownerUid, entryId, fields: structuredClone(fields), updatedAt: new Date().toISOString() })
}
