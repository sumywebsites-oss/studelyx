import { parentalFeatureBlocked, requireParentalFeature } from './parentalControl';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../database/db";
import { useAppStore } from "../store/useAppStore";
import type { PrivacyAudience, User, UserPresenceStatus } from "../types";
import { firebaseAuth, firestore, requireFirebaseUser } from "./firebase";
import { effectiveSocialPrivacy } from './ghostMode';
import { socialCall, socialUsernameCall, friendAction } from './socialBackend';

export interface PublicStudelyxProfile {
  uid: string;
  username: string;
  displayName: string;
  avatar?: string;
  bio?: string;
  bannerColor?: string;
  bannerImage?: string;
  profileColor?: string;
  role: "user" | "admin" | "owner";
  publicProfile: boolean;
  grade?: number;
  averageGrade?: number;
  achievementCount?: number;
  friendIds: string[];
  confirmedFriendIds?: string[];
  updatedAt: string;
  lastSeenAt: string;
  profileVisibility?: PrivacyAudience;
  statisticsVisibility?: PrivacyAudience;
  lastSeenVisibility?: PrivacyAudience;
  friendRequestVisibility?: PrivacyAudience;
  reputationVisibility?: PrivacyAudience;
  commentVisibility?: PrivacyAudience;
  presenceStatus?: UserPresenceStatus;
}

export interface PublicProfileCapabilities {
  isOwn: boolean;
  isFriend: boolean;
  canViewProfile: boolean;
  canViewStatistics: boolean;
  canViewLastSeen: boolean;
  canAddFriend: boolean;
  canGiveReputation: boolean;
  canComment: boolean;
}

export interface PublicProfileComment {
  id: string;
  profileUid: string;
  authorUid: string;
  authorName: string;
  authorAvatar?: string;
  text: string;
  createdAt: string;
}

export interface PublicProfilePost {
  id: string;
  profileUid: string;
  authorUid: string;
  authorName: string;
  authorAvatar?: string;
  text: string;
  imageData?: string;
  createdAt: string;
}

export interface PublicProfileReputation { count: number; mine: boolean }

export const normalizeUsername = (value: string) =>
  value.trim().toLocaleLowerCase().replace(/^@/, "");

function audienceAllows(
  audience: PrivacyAudience | undefined,
  profile: PublicStudelyxProfile,
  viewerUid: string,
  fallback: PrivacyAudience,
) {
  if (viewerUid === profile.uid) return true;
  const selected = audience ?? fallback;
  if (selected === "everyone") return true;
  if (selected === "friends") return (profile.friendIds ?? []).includes(viewerUid);
  return false;
}

export function publicProfileCapabilities(
  profile: PublicStudelyxProfile,
  viewerUid: string,
): PublicProfileCapabilities {
  const isOwn = Boolean(viewerUid && viewerUid === profile.uid);
  const isFriend = Boolean(viewerUid && (profile.friendIds ?? []).includes(viewerUid));
  const canViewProfile = isOwn || audienceAllows(
    profile.profileVisibility,
    profile,
    viewerUid,
    profile.publicProfile ? "everyone" : "nobody",
  );
  return {
    isOwn,
    isFriend,
    canViewProfile,
    canViewStatistics: canViewProfile && audienceAllows(
      profile.statisticsVisibility,
      profile,
      viewerUid,
      "everyone",
    ),
    canViewLastSeen: canViewProfile && audienceAllows(
      profile.lastSeenVisibility,
      profile,
      viewerUid,
      "friends",
    ),
    canAddFriend: Boolean(viewerUid) && !isOwn && canViewProfile && audienceAllows(
      profile.friendRequestVisibility,
      profile,
      viewerUid,
      "everyone",
    ),
    canGiveReputation: Boolean(viewerUid) && !isOwn && canViewProfile && audienceAllows(
      profile.reputationVisibility,
      profile,
      viewerUid,
      "everyone",
    ),
    canComment: Boolean(viewerUid) && canViewProfile && audienceAllows(
      profile.commentVisibility,
      profile,
      viewerUid,
      "everyone",
    ),
  };
}

export function validateUsername(value: string) {
  const username = normalizeUsername(value);
  if (username.length < 3)
    throw new Error("Минимум 3 символа");
  if (username.length > 30)
    throw new Error("Максимум 30 символов");
  if (!/^[a-z0-9][a-z0-9_.-]*[a-z0-9]$/.test(username))
    throw new Error("Только латинские буквы, цифры, ., _ и -. Начните и закончите буквой или цифрой");
  if (/[._-]{2,}/.test(username))
    throw new Error("Знаки ., _ и - нельзя ставить подряд");
  return username;
}

export async function assertUsernameAvailable(value: string, currentUid?: string) {
  const username = validateUsername(value);
  const cloud = await requireFirebaseUser(currentUid);
  await socialUsernameCall('checkUsername', username, cloud.uid);
  return username;
}

export async function localSocialIdentity(profileId?: string) {
  const localId = profileId ?? useAppStore.getState().userId;
  requireParentalFeature(localId, 'community');
  const local = localId ? await db.users.get(localId) : undefined;
  const cloud = await requireFirebaseUser();
  const connection = localId
    ? await db.syncAccounts.where("userId").equals(localId).first()
    : undefined;
  if (!connection || connection.accountId !== cloud.uid)
    throw new Error("Подключите облачный аккаунт к выбранному профилю");
  const remote = await getDoc(
    doc(firestore, "publicProfiles", cloud.uid),
  ).catch(() => null);
  const remoteRole = remote?.exists() ? remote.data()?.role : undefined;
  return {
    uid: cloud.uid,
    name:
      local?.cloudDisplayName ||
      local?.name ||
      cloud.displayName ||
      cloud.email?.split("@")[0] ||
      "Studelyx",
    photo: local?.cloudAvatar || local?.avatarImage || local?.avatarUrl || "",
    username: normalizeUsername(
      local?.username || remote?.data()?.username || '',
    ),
    role: (cloud.emailVerified && cloud.email?.toLocaleLowerCase() === "sumywebsites@gmail.com"
      ? "owner"
      : remoteRole ||
        "user") as PublicStudelyxProfile["role"],
    local,
  };
}

export async function publishLocalProfile(local: User) {
  const cloud = await requireFirebaseUser();
  const connection = await db.syncAccounts.where("userId").equals(local.id).first();
  if (!connection || connection.accountId !== cloud.uid)
    throw new Error("Подключите облачный аккаунт к выбранному профилю");
  const identity = await localSocialIdentity(local.id);
  const previous = await getDoc(doc(firestore, "publicProfiles", cloud.uid));
  const requestedUsername = normalizeUsername(local.username || identity.username);
  const username = requestedUsername ? validateUsername(requestedUsername) : '';
  if (username) await socialUsernameCall('reserveUsername', username, cloud.uid);
  else if (previous.data()?.username) await socialUsernameCall('releaseUsername', '', cloud.uid);
  const grades = await db.grades.where("userId").equals(local.id).toArray();
  const numericGrades = grades
    .map((item) => Number(item.value))
    .filter((value) => Number.isFinite(value));
  const settings = await db.settings.where("userId").equals(local.id).first();
  const now = new Date().toISOString();
  const privacy = effectiveSocialPrivacy(local);
  const profileVisibility = privacy.profileVisibility;
  const profile: PublicStudelyxProfile = {
    uid: cloud.uid,
    username,
    displayName: local.cloudDisplayName || local.name,
    avatar: local.cloudAvatar || local.avatarImage || "",
    bio: local.publicBio || "",
    bannerColor: local.profileBannerColor || local.accent || "#587bb2",
    bannerImage: local.profileBannerImage || "",
    profileColor: local.profileAccentColor || local.accent || "#6f91d8",
    role:
      cloud.emailVerified && cloud.email?.toLocaleLowerCase() === "sumywebsites@gmail.com"
        ? "owner"
        : (previous.data()?.role as
            PublicStudelyxProfile["role"] | undefined) || "user",
    publicProfile: (local.publicProfile ?? true) && profileVisibility === "everyone",
    grade: local.grade,
    averageGrade: numericGrades.length
      ? Math.round(
          (numericGrades.reduce((sum, value) => sum + value, 0) /
            numericGrades.length) *
            10,
        ) / 10
      : 0,
    achievementCount: Object.keys(settings?.unlockedAchievements ?? {}).length,
    friendIds: Array.isArray(previous.data()?.friendIds)
      ? previous.data()!.friendIds
      : [],
    updatedAt: now,
    lastSeenAt: now,
    profileVisibility,
    statisticsVisibility: privacy.statisticsVisibility,
    lastSeenVisibility: privacy.lastSeenVisibility,
    friendRequestVisibility: privacy.friendRequestVisibility,
    reputationVisibility: local.reputationVisibility ?? "everyone",
    commentVisibility: local.commentVisibility ?? "everyone",
    presenceStatus: privacy.presenceStatus,
  };
  await requireFirebaseUser(cloud.uid);
  await setDoc(doc(firestore, "publicProfiles", cloud.uid), profile, {
    merge: true,
  });
  await db.users.update(local.id, { username, cloudRole: profile.role });
  return profile;
}

export async function searchPublicProfiles(search: string) {
  const raw = search.trim();
  const value = /^ST-/i.test(raw) ? raw : normalizeUsername(raw);
  if (!value) return [];
  return socialCall<PublicStudelyxProfile[]>('search', { query: value });
}

export async function loadPublicProfile(uid: string) {
  if (firebaseAuth.currentUser?.uid !== uid) return socialCall<PublicStudelyxProfile | null>('profile', { uid });
  const snapshot = await getDoc(doc(firestore, "publicProfiles", uid));
  return snapshot.exists()
    ? ({ ...(snapshot.data() as PublicStudelyxProfile), friendIds: snapshot.data().confirmedFriendIds ?? [], uid: snapshot.id } as PublicStudelyxProfile)
    : null;
}

export async function loadOwnPublicProfile() {
  const cloud = await requireFirebaseUser();
  return loadPublicProfile(cloud.uid);
}

export async function loadFriends() {
  return socialCall<PublicStudelyxProfile[]>('friends');
}

export async function updateCurrentPresence(
  preferredStatus: UserPresenceStatus,
  background = false,
) {
  if (parentalFeatureBlocked(useAppStore.getState().userId, 'community')) return;
  const current = firebaseAuth.currentUser;
  if (!current) return;
  const reference = doc(firestore, "publicProfiles", current.uid);
  const snapshot = await getDoc(reference).catch(() => null);
  if (!snapshot?.exists()) return;
  const presenceStatus = preferredStatus === "invisible" || preferredStatus === "dnd"
    ? preferredStatus
    : background
      ? "away"
      : preferredStatus;
  await updateDoc(reference, {
    presenceStatus,
    lastSeenAt: new Date().toISOString(),
  });
}

export async function loadDirectoryMetrics() {
  const current = await localSocialIdentity();
  const ownProfile = await getDoc(
    doc(firestore, "publicProfiles", current.uid),
  );
  const role =
    current.role === "owner"
      ? "owner"
      : String(ownProfile.data()?.role || current.role);
  if (role !== "owner" && role !== "admin")
    throw new Error("Недостаточно прав");
  const snapshot = await getDocs(
    query(collection(firestore, "publicProfiles"), limit(500)),
  );
  const profiles = snapshot.docs.map(
    (item) => item.data() as PublicStudelyxProfile,
  );
  const activeSince = Date.now() - 30 * 24 * 60 * 60 * 1000;
  return {
    total: profiles.length,
    active30Days: profiles.filter(
      (item) => new Date(item.lastSeenAt).getTime() >= activeSince,
    ).length,
    admins: profiles.filter((item) => item.role !== "user").length,
  };
}

export async function toggleFriend(targetUid: string) {
  const current = await localSocialIdentity();
  const own = await loadPublicProfile(current.uid);
  const adding = !own?.friendIds.includes(targetUid);
  await friendAction(targetUid, adding ? 'request' : 'remove');
  return adding;
}

export async function loadProfileComments(profileUid: string) {
  const snapshot = await getDocs(
    collection(firestore, "publicProfiles", profileUid, "comments"),
  );
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }) as PublicProfileComment)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 50);
}

export async function addProfileComment(profileUid: string, text: string) {
  const identity = await localSocialIdentity();
  const target = await loadPublicProfile(profileUid);
  if (!target || !publicProfileCapabilities(target, identity.uid).canComment)
    throw new Error("Пользователь ограничил комментарии");
  const value = text.trim().slice(0, 500);
  if (!value) throw new Error("Введите комментарий");
  await socialCall<{ id: string }>('profileCommentCreate', { profileUid, text: value });
}

export async function loadProfilePosts(profileUid: string) {
  const snapshot = await getDocs(collection(firestore, "publicProfiles", profileUid, "posts"));
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }) as PublicProfilePost)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 50);
}

export async function addProfilePost(profileUid: string, text: string) {
  const identity = await localSocialIdentity();
  if (identity.uid !== profileUid) throw new Error("Публиковать записи можно только в своём профиле");
  const value = text.trim().slice(0, 2000);
  if (!value) throw new Error("Добавьте текст публикации");
  await socialCall<{ id: string }>('profilePostCreate', { profileUid, text: value });
}

export async function deleteProfilePost(profileUid: string, postId: string) {
  const identity = await localSocialIdentity();
  if (identity.uid !== profileUid) throw new Error("Удалять можно только свои публикации");
  const { moveSocialToTrash } = await import('./socialTrash');
  await moveSocialToTrash('post', profileUid, postId);
}

export async function loadProfileReputation(profileUid: string): Promise<PublicProfileReputation> {
  const identity = await localSocialIdentity();
  const [all, mine] = await Promise.all([
    getDocs(collection(firestore, "publicProfiles", profileUid, "reputation")),
    getDoc(doc(firestore, "publicProfiles", profileUid, "reputation", identity.uid)),
  ]);
  return { count: all.size, mine: mine.exists() };
}

export async function toggleProfileReputation(profileUid: string) {
  const identity = await localSocialIdentity();
  if (identity.uid === profileUid) throw new Error("Нельзя повысить репутацию самому себе");
  const target = await loadPublicProfile(profileUid);
  if (!target || !publicProfileCapabilities(target, identity.uid).canGiveReputation)
    throw new Error("Пользователь ограничил повышение репутации");
  const reference = doc(firestore, "publicProfiles", profileUid, "reputation", identity.uid);
  const existing = await getDoc(reference);
  if (existing.exists()) await deleteDoc(reference);
  else await setDoc(reference, { giverUid: identity.uid, createdAt: new Date().toISOString() });
  return !existing.exists();
}

export async function grantAdminByUsername(username: string) {
  const current = await localSocialIdentity();
  const isOwner =
    current.role === "owner" ||
    firebaseAuth.currentUser?.email?.toLowerCase() === "sumywebsites@gmail.com";
  if (!isOwner)
    throw new Error("Только владелец Studelyx может назначать администраторов");
  const found = await searchPublicProfiles(username);
  const target = /^ST-/i.test(username.trim())
    ? found[0]
    : found.find((item) => item.username === normalizeUsername(username));
  if (!target) throw new Error("Пользователь не найден");
  await updateDoc(doc(firestore, "publicProfiles", target.uid), {
    role: "admin",
    updatedAt: new Date().toISOString(),
  });
}
