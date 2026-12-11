export const TRASH_TABLES = ["books", "notebooks", "answers", "bookmarks", "favorites", "notes", "history", "gdzBooks", "files", "homework", "teachers", "classmates", "subgroups", "scheduleLessons", "schoolEvents", "grades", "subjects", "gdzSources", "bellSchedules", "bellPeriods", "scheduleExceptions", "schoolCalendar", "notificationHistory"] as const;
export type TrashTable = typeof TRASH_TABLES[number];
export type TrashRow = { id: string; userId?: string };
export type TrashPayload = Partial<Record<TrashTable, TrashRow[]>>;
export interface TrashItem {
  id: string;
  userId: string;
  title: string;
  kind: TrashTable;
  deletedAt: string;
  payload: TrashPayload;
  groupMemberships?: Array<{ classmateId: string; groupId: string }>;
  attachmentLinks?: Array<{ homeworkId: string; fileId: string }>;
  /** Rows introduced by a replace/import operation; undo removes only unchanged replacements. */
  replacements?: TrashPayload;
  activeBellChange?: { before?: string; after?: string };
}
