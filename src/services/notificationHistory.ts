import { db } from "../database/db";
import { moveToTrash } from './trash';
import { useAppStore } from '../store/useAppStore';
import type {
  NotificationHistoryEntry,
  NotificationHistoryType,
} from "../types";

const HISTORY_LIMIT = 200;

export async function recordNotificationHistory(input: {
  userId: string;
  type: NotificationHistoryType;
  title: string;
  body?: string;
  sourceKey: string;
  actionPath?: string;
}) {
  const sourceKey = `${input.userId}:${input.sourceKey}`;
  const existing = await db.notificationHistory
    .where("sourceKey")
    .equals(sourceKey)
    .first();
  if (existing) return existing;

  const entry: NotificationHistoryEntry = {
    id: crypto.randomUUID(),
    userId: input.userId,
    type: input.type,
    title: input.title,
    body: input.body?.trim() ?? "",
    sourceKey,
    actionPath: input.actionPath,
    read: false,
    createdAt: new Date().toISOString(),
  };
  await db.notificationHistory.add(entry);

  await pruneNotificationHistory(input.userId);
  return entry;
}

export async function pruneNotificationHistory(userId: string) {

  const all = await db.notificationHistory
    .where("userId")
    .equals(userId)
    .toArray();
  if (all.length > HISTORY_LIMIT) {
    const obsolete = all
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .slice(HISTORY_LIMIT)
      .map((item) => item.id);
    await moveToTrash(userId, 'notificationHistory', obsolete, 'Архив уведомлений / Архів сповіщень', useAppStore.getState().language, false);
  }
}

export async function markNotificationHistoryRead(id: string) {
  await db.notificationHistory.update(id, { read: true });
}

export async function markAllNotificationHistoryRead(userId: string) {
  const unread = await db.notificationHistory
    .where("userId")
    .equals(userId)
    .filter((item) => !item.read)
    .toArray();
  if (unread.length) {
    await db.notificationHistory.bulkPut(
      unread.map((item) => ({ ...item, read: true })),
    );
  }
}

export async function deleteNotificationHistoryEntry(id: string) {
  const entry = await db.notificationHistory.get(id);
  if (entry && entry.userId === useAppStore.getState().userId) await moveToTrash(entry.userId, 'notificationHistory', [id], entry.title, useAppStore.getState().language);
}

export async function clearNotificationHistory(userId: string) {
  const entries = await db.notificationHistory.where('userId').equals(userId).primaryKeys();
  await moveToTrash(userId, 'notificationHistory', entries, useAppStore.getState().language === 'ru' ? 'Уведомления' : 'Сповіщення', useAppStore.getState().language);
}
