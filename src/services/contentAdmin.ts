import { collection, doc, getDoc, getDocs, onSnapshot, query, setDoc, where, type Unsubscribe } from "firebase/firestore";
import { moveSocialToTrash } from './socialTrash';
import { firebaseAuth, firestore, requireFirebaseUser } from "./firebase";

export type AdminContentType = "update" | "news" | "announcement";
export type AdminContentStatus = "draft" | "published" | "hidden";
export interface AdminContentEntry { id: string; type: AdminContentType; status: AdminContentStatus; version?: string; title: string; description: string; changes: string[]; imageData?: string; createdAt: string; updatedAt: string; publishAt?: string; }

export const STUDYFLOW_ADMIN_EMAIL = "sumywebsites@gmail.com";
const contentCollection = collection(firestore, "appContent");

function firestoreValue<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => firestoreValue(item)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, item]) => item !== undefined)
        .map(([key, item]) => [key, firestoreValue(item)]),
    ) as T;
  }
  return value;
}

function byNewest(entries: AdminContentEntry[]) { return entries.filter(entry => !(entry as AdminContentEntry & { deletedAt?: string }).deletedAt).sort((a, b) => (b.publishAt ?? b.updatedAt).localeCompare(a.publishAt ?? a.updatedAt)); }
function parseEntry(id: string, data: Record<string, unknown>): AdminContentEntry {
  if (data.deletedAt) return { id, deletedAt: String(data.deletedAt) } as unknown as AdminContentEntry;
  return { id, type: (data.type as AdminContentType) ?? "news", status: (data.status as AdminContentStatus) ?? "draft", version: typeof data.version === "string" ? data.version : undefined, title: String(data.title ?? ""), description: String(data.description ?? ""), changes: Array.isArray(data.changes) ? data.changes.map(String) : [], imageData: typeof data.imageData === "string" ? data.imageData : undefined, createdAt: String(data.createdAt ?? new Date(0).toISOString()), updatedAt: String(data.updatedAt ?? new Date(0).toISOString()), publishAt: typeof data.publishAt === "string" ? data.publishAt : undefined };
}
function isOwnerEmail() { return firebaseAuth.currentUser?.emailVerified === true && firebaseAuth.currentUser.email?.toLowerCase() === STUDYFLOW_ADMIN_EMAIL; }
async function userRole() { const user = await requireFirebaseUser(); if (user.emailVerified && user.email?.toLowerCase() === STUDYFLOW_ADMIN_EMAIL) return "owner"; const profile = await getDoc(doc(firestore, "publicProfiles", user.uid)); return String(profile.data()?.role || "user"); }
async function requireDeveloper() { const user = await requireFirebaseUser(); const role = await userRole(); if (role !== "owner" && role !== "admin") throw new Error("Эта панель доступна только администратору Studelyx"); return user; }

export function canManageAdminContent() { return isOwnerEmail(); }
export async function canManageAdminContentAsync() { try { const role = await userRole(); return role === "owner" || role === "admin"; } catch { return false; } }
export async function getAdminContent() { await requireDeveloper(); const snapshot = await getDocs(contentCollection); return byNewest(snapshot.docs.map((item) => parseEntry(item.id, item.data()))); }
export function subscribeAdminContent(onChange: (entries: AdminContentEntry[]) => void, onError?: (message: string) => void): Unsubscribe {
  if (!firebaseAuth.currentUser) { onChange([]); return () => undefined; }
  return onSnapshot(contentCollection, (snapshot) => onChange(byNewest(snapshot.docs.map((item) => parseEntry(item.id, item.data())))), (error) => onError?.(error.message));
}
export function subscribePublishedAdminContent(onChange: (entries: AdminContentEntry[]) => void, type?: AdminContentType, onError?: (message: string) => void): Unsubscribe {
  const constraints = [where("status", "==", "published")];
  if (type) constraints.push(where("type", "==", type));
  return onSnapshot(query(contentCollection, ...constraints), (snapshot) => onChange(byNewest(snapshot.docs.map((item) => parseEntry(item.id, item.data())))), (error) => onError?.(error.message));
}
export async function saveAdminContent(input: Omit<AdminContentEntry, "id" | "createdAt" | "updatedAt"> & { id?: string }) {
  await requireDeveloper(); const now = new Date().toISOString(); const id = input.id ?? crypto.randomUUID(); const existing = input.id ? (await getAdminContent()).find((item) => item.id === input.id) : undefined;
  const entry: AdminContentEntry = { ...input, id, createdAt: existing?.createdAt ?? now, updatedAt: now, publishAt: input.status === "published" ? (input.publishAt ?? existing?.publishAt ?? now) : input.publishAt };
  await setDoc(doc(contentCollection, id), firestoreValue(entry));
}
export async function deleteAdminContent(id: string) { await requireDeveloper(); await moveSocialToTrash('content', id, id); }
export async function setAdminContentStatus(id: string, status: AdminContentStatus) { await requireDeveloper(); const entry = (await getAdminContent()).find((item) => item.id === id); if (!entry) return; const now = new Date().toISOString(); await setDoc(doc(contentCollection, id), firestoreValue({ ...entry, status, publishAt: status === "published" ? (entry.publishAt ?? now) : entry.publishAt, updatedAt: now })); }
