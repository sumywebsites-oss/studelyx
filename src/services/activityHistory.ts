import { db } from "../database/db";
import type { HistoryEntry } from "../types";

type ActivityInput = Omit<HistoryEntry, "id" | "createdAt"> & {
  id?: string;
  createdAt?: string;
};

const lastRecorded = new Map<string, number>();

export async function recordActivity(input: ActivityInput) {
  const now = Date.now();
  const dedupeKey = `${input.userId}:${input.type}:${input.entityId ?? ""}:${input.title}`;
  if (now - (lastRecorded.get(dedupeKey) ?? 0) < 1_500) return;
  lastRecorded.set(dedupeKey, now);
  await db.history.add({
    ...input,
    id: input.id ?? crypto.randomUUID(),
    createdAt: input.createdAt ?? new Date(now).toISOString(),
  });
}
