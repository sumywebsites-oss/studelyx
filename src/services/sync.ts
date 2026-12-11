import {wallpaperFileIds} from './dashboardBackground';
import {soundFileIds} from './soundSets';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { db } from "../database/db";
import { portableFocus, type FocusSession } from './focusModel';
import type { FileRecord, SyncAccount } from "../types";
import { currentDevice } from "./api";
import {
  FIREBASE_SERVER_URL,
  FIREBASE_WEB_CLIENT_ID,
  firebaseAuth,
  firestore,
  requireFirebaseUser,
} from "./firebase";

const PROFILE_TABLES = [
  "books",
  "notebooks",
  "answers",
  "bookmarks",
  "favorites",
  "notes",
  "history",
  "settings",
  "schedules",
  "scheduleLessons",
  "bellSchedules",
  "bellPeriods",
  "scheduleExceptions",
  "homework",
  "focusSessions",
  "lessonReviews",
  "schoolCalendar",
  "schoolEvents",
  "gdzSources",
  "gdzBooks",
  "subgroups",
  "classmates",
  "teachers",
  "moods",
  "grades",
] as const;
const CHUNK_SIZE = 480_000;

type ProfileTableName = (typeof PROFILE_TABLES)[number];
interface FileMetadata extends Omit<FileRecord, "data"> {}

export interface ProfileSnapshot {
  version: 1;
  profileId: string;
  user: Record<string, unknown>;
  customSubjects: Array<Record<string, unknown>>;
  tables: Record<ProfileTableName, Array<Record<string, unknown>>>;
  files: FileMetadata[];
}

interface AccountInfo {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}
interface AccountResponse {
  pairingRequired?: false;
  token: string;
  account: AccountInfo;
}
interface RemoteProfileSummary {
  id: string;
  name: string;
  revision: number;
  updatedAt: string;
}
interface RemoteProfile extends RemoteProfileSummary {
  snapshot: ProfileSnapshot;
}

export interface PendingAccountLogin {
  pairingRequired: true;
  pendingToken: string;
  pairing: {
    id: string;
    code: string;
    expiresAt: string;
    device: { id: string; name: string; platform: string };
  };
  account: AccountInfo;
  serverUrl: string;
}

export interface ReadyAccountLogin extends AccountResponse {
  pairingRequired?: false;
  profiles: RemoteProfileSummary[];
  serverUrl: string;
}

export interface TrustedDevice {
  id: string;
  name: string;
  platform: string;
  status: "trusted" | "pending" | "revoked";
  createdAt: string;
  approvedAt?: string;
  lastSeenAt: string;
}
export interface DevicePairingSummary {
  id: string;
  deviceId: string;
  deviceName: string;
  platform: string;
  createdAt: string;
  expiresAt: string;
}
export interface DevicesResponse {
  devices: TrustedDevice[];
  pairings: DevicePairingSummary[];
  currentDeviceId: string;
}

export class SyncError extends Error {
  status: number;
  payload?: Record<string, unknown>;
  constructor(
    message: string,
    status = 500,
    payload?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "SyncError";
    this.status = status;
    this.payload = payload;
  }
}

export function friendlyFirebaseError(error: unknown) {
  const code =
    typeof error === "object" && error && "code" in error
      ? String((error as { code: unknown }).code)
      : "";
  if (code.includes("email-already-in-use"))
    return "Этот email уже зарегистрирован. Используйте вход в облачный профиль.";
  if (
    code.includes("invalid-credential") ||
    code.includes("wrong-password") ||
    code.includes("user-not-found")
  )
    return "Неверный email или пароль";
  if (code.includes("weak-password"))
    return "Пароль должен содержать не меньше 8 символов";
  if (code.includes("network-request-failed"))
    return "Нет соединения с Firebase. Проверьте интернет.";
  if (code.includes("unauthorized-domain"))
    return "Вход недоступен для этого адреса приложения. Добавьте адрес в Firebase Authentication → Authorized domains.";
  if (code.includes("operation-not-allowed"))
    return "Этот способ входа ещё не включён в Firebase. Включите его в Authentication → Sign-in method или используйте Google/email.";
  if (code.includes("popup-closed")) return "Окно входа было закрыто";
  if (code.includes("popup-blocked")) return "Браузер заблокировал окно входа. Разрешите всплывающие окна и повторите попытку.";
  if (code.includes("account-exists-with-different-credential")) return "Этот email уже используется другим способом входа. Войдите прежним способом. Автоматическое объединение аккаунтов отключено.";
  return error instanceof Error ? error.message : "Ошибка Firebase";
}

function sorted<T extends { id: string }>(items: T[]) {
  return [...items].sort((a, b) => a.id.localeCompare(b.id));
}
function chunks(value: string) {
  return Array.from(
    { length: Math.ceil(value.length / CHUNK_SIZE) },
    (_, index) => value.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE),
  );
}
function profileRef(uid: string, profileId: string) {
  return doc(firestore, "users", uid, "profiles", profileId);
}
function revisionRef(uid: string, profileId: string, revision: number) {
  return doc(
    firestore,
    "users",
    uid,
    "profiles",
    profileId,
    "snapshots",
    String(revision),
  );
}
function fileRef(uid: string, profileId: string, fileId: string) {
  return doc(firestore, "users", uid, "profiles", profileId, "files", fileId);
}

async function blobToBase64(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let result = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000)
    result += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  return btoa(result);
}
function base64ToBlob(value: string, type: string) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}

async function writeChunked(parent: ReturnType<typeof doc>, value: string) {
  const parts = chunks(value);
  await setDoc(parent, { chunkCount: parts.length });
  for (let index = 0; index < parts.length; index += 1)
    await setDoc(doc(parent, "chunks", String(index).padStart(5, "0")), {
      data: parts[index],
    });
  return parts.length;
}
async function readChunked(parent: ReturnType<typeof doc>) {
  const meta = await getDoc(parent);
  if (!meta.exists()) throw new SyncError("Облачная копия не найдена", 404);
  const count = Number(meta.data().chunkCount || 0);
  const parts = await Promise.all(
    Array.from({ length: count }, (_, index) =>
      getDoc(doc(parent, "chunks", String(index).padStart(5, "0"))),
    ),
  );
  if (parts.some((part) => !part.exists()))
    throw new SyncError(
      "Облачная копия повреждена. Отправьте профиль заново.",
      422,
    );
  return parts.map((part) => String(part.data()?.data || "")).join("");
}

export async function createProfileSnapshot(
  userId: string,
): Promise<ProfileSnapshot> {
  const user = await db.users.get(userId);
  if (!user) throw new SyncError("Локальный профиль не найден", 404);
  const customSubjects = await db.subjects
    .where("userId")
    .equals(userId)
    .toArray();
  const tables = {} as ProfileSnapshot["tables"];
  for (const name of PROFILE_TABLES)
    tables[name] = sorted(
      await db.table(name).where("userId").equals(userId).toArray(),
    ) as Array<Record<string, unknown>>;
  const attachmentIds = new Set(
    [
      ...(tables.homework as Array<{ attachments?: string[] }>).flatMap((item) => item.attachments ?? []),
      ...(tables.notebooks as Array<{ fileIds?: string[] }>).flatMap((item) => item.fileIds ?? []),
      ...(tables.answers as Array<{attachmentIds?:string[]}>).flatMap(item=>item.attachmentIds??[]),
      ...wallpaperFileIds((tables.settings as unknown as import('../types').UserSettings[])[0]),
      ...soundFileIds((tables.settings as unknown as import('../types').UserSettings[])[0]),
    ],
  );
  // Timer ownership is local; importing a profile never starts a timer.
  tables.focusSessions = (tables.focusSessions as unknown as FocusSession[]).map(portableFocus) as unknown as Array<Record<string, unknown>>;
  const files = sorted(
    (
      await Promise.all([...attachmentIds].map((id) => db.files.get(id)))
    ).filter(file=>file?.userId===userId) as FileRecord[],
  ).map(({ data: _data, ...metadata }) => metadata);
  return {
    version: 1,
    profileId: userId,
    user: { ...user },
    customSubjects: sorted(customSubjects) as unknown as Array<
      Record<string, unknown>
    >,
    tables,
    files,
  };
}

export async function snapshotHash(snapshot: ProfileSnapshot) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(snapshot)),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function clearProfileData(userId: string) {
  const currentHomework = await db.homework
    .where("userId")
    .equals(userId)
    .toArray();
  const attachmentIds = [
    ...new Set([
      ...currentHomework.flatMap((item) => item.attachments ?? []),
      ...(await db.notebooks.where("userId").equals(userId).toArray()).flatMap((item) => item.fileIds ?? []),
      ...(await db.answers.where('userId').equals(userId).toArray()).flatMap(item=>item.attachmentIds??[]),
      ...wallpaperFileIds(await db.settings.where('userId').equals(userId).first()),
      ...soundFileIds(await db.settings.where('userId').equals(userId).first()),
    ]),
  ];
  const draftFiles=new Set((await db.answerDrafts.where('userId').equals(userId).filter(d=>!d.completed).toArray()).flatMap(d=>d.fields.attachmentIds));
  await Promise.all([
    ...PROFILE_TABLES.map((name) =>
      db.table(name).where("userId").equals(userId).delete(),
    ),
    db.subjects.where("userId").equals(userId).delete(),
    attachmentIds.length
      ? db.files.bulkDelete(attachmentIds.filter(id=>!draftFiles.has(id)))
      : Promise.resolve(),
  ]);
}

async function importSnapshot(snapshot: ProfileSnapshot) {
  if (snapshot.version !== 1 || !snapshot.profileId || !snapshot.user)
    throw new SyncError("Облако вернуло несовместимый профиль", 422);
  const userId = snapshot.profileId;
  const { captureRecoveryPoint } = await import('./recoveryPoints');
  await captureRecoveryPoint(userId, 'Перед загрузкой из облака / Перед завантаженням із хмари');
  await db.transaction(
    "rw",
    db.tables.filter((table) => table.name !== "syncAccounts"),
    async () => {
      await clearProfileData(userId);
      await db.users.put({
        ...snapshot.user,
        id: userId,
        grade: snapshot.user.grade ?? 8,
      } as never);
      if (snapshot.customSubjects.length)
        await db.subjects.bulkPut(snapshot.customSubjects as never[]);
      for (const name of PROFILE_TABLES) {
        const rows = snapshot.tables[name] ?? [];
        if (rows.length) await db.table(name).bulkPut(name === 'focusSessions' ? (rows as unknown as FocusSession[]).map(portableFocus) : rows);
      }
    },
  );
  return userId;
}

async function touchDevice(user: FirebaseUser) {
  const device = currentDevice();
  const now = new Date().toISOString();
  const ref = doc(firestore, "users", user.uid, "devices", device.id);
  const existing = await getDoc(ref);
  await setDoc(ref, {
    id: device.id,
    name: device.name,
    platform: device.platform,
    status: "trusted",
    createdAt: existing.data()?.createdAt ?? now,
    approvedAt: existing.data()?.approvedAt ?? now,
    lastSeenAt: now,
  });
}

async function accountFromUser(
  user: FirebaseUser,
  userId: string,
  revision = 0,
  updatedAt?: string,
): Promise<SyncAccount> {
  await touchDevice(user);
  return {
    id: `sync-${userId}`,
    userId,
    serverUrl: FIREBASE_SERVER_URL,
    accountId: user.uid,
    email: user.email || "",
    displayName: user.displayName || user.email?.split("@")[0] || "Studelyx",
    token: "",
    profileId: userId,
    revision,
    lastLocalHash: "",
    lastSyncedAt: updatedAt,
    autoSync: true,
    deviceId: currentDevice().id,
  };
}

async function listProfiles(
  user: FirebaseUser,
): Promise<RemoteProfileSummary[]> {
  const result = await getDocs(
    collection(firestore, "users", user.uid, "profiles"),
  );
  return result.docs
    .map((item) => ({
      id: item.id,
      name: String(item.data().name || "Studelyx"),
      revision: Number(item.data().revision || 0),
      updatedAt: String(item.data().updatedAt || new Date(0).toISOString()),
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function readyLoginForFirebaseUser(
  user: FirebaseUser,
): Promise<ReadyAccountLogin> {
  await touchDevice(user);
  return {
    pairingRequired: false,
    token: "",
    account: {
      id: user.uid,
      email: user.email || "",
      name: user.displayName || user.email?.split("@")[0] || "Studelyx",
      createdAt: user.metadata.creationTime || new Date().toISOString(),
    },
    profiles: await listProfiles(user),
    serverUrl: FIREBASE_SERVER_URL,
  };
}

async function uploadAttachment(account: SyncAccount, file: FileRecord) {
  const user = await requireFirebaseUser(account.accountId);
  const parent = fileRef(user.uid, account.profileId, file.id);
  const encoded = await blobToBase64(file.data);
  const count = await writeChunked(parent, encoded);
  await setDoc(
    parent,
    {
      id: file.id,
      name: file.name,
      type: file.type,
      size: file.size,
      createdAt: file.createdAt,
      chunkCount: count,
    },
    { merge: true },
  );
}

async function downloadAttachments(
  account: SyncAccount,
  files: FileMetadata[],
) {
  const user = await requireFirebaseUser(account.accountId);
  for (const metadata of files) {
    try {
      const encoded = await readChunked(
        fileRef(user.uid, account.profileId, metadata.id),
      );
      await db.files.put({
        ...metadata,
        userId: account.userId,
        data: base64ToBlob(encoded, metadata.type),
      });
    } catch {
      /* A missing optional attachment must not block the rest of the profile. */
    }
  }
}

async function pushSnapshot(
  account: SyncAccount,
  snapshot: ProfileSnapshot,
  force = false,
) {
  const user = await requireFirebaseUser(account.accountId);
  const ref = profileRef(user.uid, account.profileId);
  const current = await getDoc(ref);
  const remoteRevision = current.exists()
    ? Number(current.data().revision || 0)
    : 0;
  if (!force && remoteRevision !== account.revision)
    throw new SyncError(
      "Данные изменились на другом устройстве. Выберите, какую копию оставить.",
      409,
      { conflict: true },
    );
  const nextRevision = remoteRevision + 1;
  const snapshotText = JSON.stringify(snapshot);
  const hash = await snapshotHash(snapshot);
  const revisionDocument = revisionRef(
    user.uid,
    account.profileId,
    nextRevision,
  );
  const chunkCount = await writeChunked(
    revisionDocument,
    await blobToBase64(new Blob([snapshotText], { type: "application/json" })),
  );
  const files = (
    await Promise.all(snapshot.files.map((file) => db.files.get(file.id)))
  ).filter(Boolean) as FileRecord[];
  for (const file of files) await uploadAttachment(account, file);
  const updatedAt = new Date().toISOString();
  await setDoc(ref, {
    name: String(snapshot.user.name || account.displayName || "Studelyx"),
    revision: nextRevision,
    updatedAt,
    hash,
    chunkCount,
    profileId: account.profileId,
  });
  const updated = {
    ...account,
    revision: nextRevision,
    lastLocalHash: hash,
    lastSyncedAt: updatedAt,
  };
  await db.syncAccounts.put(updated);
  await touchDevice(user);
  return updated;
}

async function fetchRemoteProfile(
  account: SyncAccount,
): Promise<RemoteProfile> {
  const user = await requireFirebaseUser(account.accountId);
  const meta = await getDoc(profileRef(user.uid, account.profileId));
  if (!meta.exists()) throw new SyncError("Облачный профиль не найден", 404);
  const revision = Number(meta.data().revision || 0);
  const encoded = await readChunked(
    revisionRef(user.uid, account.profileId, revision),
  );
  const snapshot = JSON.parse(
    await base64ToBlob(encoded, "application/json").text(),
  ) as ProfileSnapshot;
  return {
    id: account.profileId,
    name: String(meta.data().name || "Studelyx"),
    revision,
    updatedAt: String(meta.data().updatedAt || new Date().toISOString()),
    snapshot,
  };
}

async function pullProfile(account: SyncAccount, remote?: RemoteProfile) {
  const result = remote ?? (await fetchRemoteProfile(account));
  await importSnapshot(result.snapshot);
  await downloadAttachments(account, result.snapshot.files ?? []);
  const hash = await snapshotHash(await createProfileSnapshot(account.userId));
  const updated = {
    ...account,
    revision: result.revision,
    lastLocalHash: hash,
    lastSyncedAt: result.updatedAt,
  };
  await db.syncAccounts.put(updated);
  return updated;
}

export async function registerAndLinkProfile(input: {
  userId: string;
  email: string;
  password: string;
  name: string;
  serverUrl?: string;
}) {
  let credential;
  try {
    credential = await createUserWithEmailAndPassword(
      firebaseAuth,
      input.email.trim(),
      input.password,
    );
  } catch (error) {
    throw new SyncError(friendlyFirebaseError(error), 400);
  }
  if (input.name.trim())
    await updateProfile(credential.user, { displayName: input.name.trim() });
  const account = await accountFromUser(credential.user, input.userId);
  await db.syncAccounts.put(account);
  try {
    return await pushSnapshot(
      account,
      await createProfileSnapshot(input.userId),
      true,
    );
  } catch (error) {
    await db.syncAccounts.delete(account.id);
    await deleteUser(credential.user).catch(() => undefined);
    throw error;
  }
}

export async function registerAccount(input: {
  email: string;
  password: string;
  name?: string;
}): Promise<ReadyAccountLogin> {
  let credential;
  try {
    credential = await createUserWithEmailAndPassword(
      firebaseAuth,
      input.email.trim(),
      input.password,
    );
    if (input.name?.trim())
      await updateProfile(credential.user, { displayName: input.name.trim() });
    return await readyLoginForFirebaseUser(credential.user);
  } catch (error) {
    throw new SyncError(friendlyFirebaseError(error), 400);
  }
}

export async function loginToAccount(input: {
  email: string;
  password: string;
  serverUrl?: string;
}): Promise<ReadyAccountLogin | PendingAccountLogin> {
  try {
    return readyLoginForFirebaseUser(
      (
        await signInWithEmailAndPassword(
          firebaseAuth,
          input.email.trim(),
          input.password,
        )
      ).user,
    );
  } catch (error) {
    throw new SyncError(friendlyFirebaseError(error), 401);
  }
}

export async function completePendingLogin(
  _login: PendingAccountLogin,
): Promise<ReadyAccountLogin | null> {
  return null;
}

export async function restoreProfileFromAccount(
  login: ReadyAccountLogin,
  profileId: string,
) {
  const user = await requireFirebaseUser(login.account.id);
  const account = await accountFromUser(user, profileId);
  const remote = await fetchRemoteProfile(account);
  await importSnapshot(remote.snapshot);
  account.revision = remote.revision;
  account.lastSyncedAt = remote.updatedAt;
  await downloadAttachments(account, remote.snapshot.files ?? []);
  account.lastLocalHash = await snapshotHash(
    await createProfileSnapshot(profileId),
  );
  await db.syncAccounts.put(account);
  return profileId;
}

export async function linkReadyAccountToProfile(
  userId: string,
  login: ReadyAccountLogin,
) {
  const user = await requireFirebaseUser(login.account.id);
  const account = await accountFromUser(user, userId);
  await db.syncAccounts.put(account);
  try {
    return await pushSnapshot(
      account,
      await createProfileSnapshot(userId),
      true,
    );
  } catch (error) {
    await db.syncAccounts.delete(account.id);
    throw error;
  }
}

const ongoingSyncs = new Map<string, Promise<SyncAccount>>();
export function syncNow(userId: string) {
  const existing = ongoingSyncs.get(userId);
  if (existing) return existing;
  const task = performSync(userId).finally(() => { ongoingSyncs.delete(userId); });
  ongoingSyncs.set(userId, task);
  return task;
}

async function performSync(userId: string) {
  const account = await db.syncAccounts.where("userId").equals(userId).first();
  if (!account) throw new SyncError("Синхронизация не подключена", 404);
  const user = await requireFirebaseUser(account.accountId);
  const [snapshot, remoteMeta] = await Promise.all([
    createProfileSnapshot(userId),
    getDoc(profileRef(user.uid, account.profileId)),
  ]);
  const localHash = await snapshotHash(snapshot);
  if (!remoteMeta.exists())
    return pushSnapshot({ ...account, revision: 0 }, snapshot, true);
  const remoteRevision = Number(remoteMeta.data().revision || 0);
  const localChanged = Boolean(
    account.lastLocalHash && localHash !== account.lastLocalHash,
  );
  const remoteChanged = remoteRevision > account.revision;
  if (localChanged && remoteChanged)
    throw new SyncError(
      "Данные изменились и здесь, и на другом устройстве. Выберите, какую копию оставить.",
      409,
      { conflict: true },
    );
  if (remoteChanged) return pullProfile(account);
  if (localChanged || !account.lastLocalHash)
    return pushSnapshot(account, snapshot);
  const updated = { ...account, lastSyncedAt: new Date().toISOString() };
  await db.syncAccounts.put(updated);
  await touchDevice(user);
  return updated;
}

export async function forceUpload(userId: string) {
  const account = await db.syncAccounts.where("userId").equals(userId).first();
  if (!account) throw new SyncError("Синхронизация не подключена", 404);
  return pushSnapshot(account, await createProfileSnapshot(userId), true);
}
export async function forceDownload(userId: string) {
  const account = await db.syncAccounts.where("userId").equals(userId).first();
  if (!account) throw new SyncError("Синхронизация не подключена", 404);
  return pullProfile(account);
}
export async function disconnectSync(userId: string) {
  await db.syncAccounts.where("userId").equals(userId).delete();
  await signOut(firebaseAuth).catch(() => undefined);
}

export async function listTrustedDevices(
  account: SyncAccount,
): Promise<DevicesResponse> {
  const user = await requireFirebaseUser(account.accountId);
  const result = await getDocs(
    collection(firestore, "users", user.uid, "devices"),
  );
  return {
    devices: result.docs
      .map((item) => item.data() as TrustedDevice)
      .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt)),
    pairings: [],
    currentDeviceId: currentDevice().id,
  };
}
export async function approveDeviceCode(
  _account: SyncAccount,
  _code: string,
): Promise<{ ok: true; device: TrustedDevice }> {
  throw new SyncError(
    "В Firebase новые устройства подтверждаются безопасным входом Google.",
    422,
  );
}
export async function denyDevicePairing(
  _account: SyncAccount,
  _pairingId: string,
) {
  return { ok: true as const };
}
export async function revokeTrustedDevice(
  account: SyncAccount,
  deviceId: string,
) {
  const user = await requireFirebaseUser(account.accountId);
  await deleteDoc(doc(firestore, "users", user.uid, "devices", deviceId));
  return { ok: true as const };
}

export async function googleAuthConfig(_serverUrl = "") {
  return { enabled: true, clientId: FIREBASE_WEB_CLIENT_ID };
}
export async function createGoogleAuthNonce(_serverUrl = "") {
  return {
    nonce: crypto.randomUUID(),
    expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
  };
}
export async function loginWithGoogleIdToken(input: {
  idToken: string;
  serverUrl?: string;
}): Promise<ReadyAccountLogin> {
  try {
    return readyLoginForFirebaseUser(
      (
        await signInWithCredential(
          firebaseAuth,
          GoogleAuthProvider.credential(input.idToken),
        )
      ).user,
    );
  } catch (error) {
    throw new SyncError(friendlyFirebaseError(error), 401);
  }
}

export async function authenticatedSyncRequest<T>(
  _account: SyncAccount,
  _path: string,
  _init: RequestInit = {},
): Promise<T> {
  throw new SyncError(
    "Эта функция уже использует Firebase и не требует отдельного сервера.",
    410,
  );
}
