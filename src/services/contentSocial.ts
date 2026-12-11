import { collection, deleteDoc, doc, onSnapshot, orderBy, query, setDoc, type Unsubscribe } from "firebase/firestore";
import { firebaseAuth, firestore, requireFirebaseUser } from "./firebase";
import { localSocialIdentity } from "./userDirectory";
import { socialCall } from "./socialBackend";

export interface ContentReaction {
  userId: string;
  userName: string;
  emoji: string;
  updatedAt: string;
}

export const CONTENT_REACTION_GROUPS = [
  { id: "popular", label: "Популярные", icon: "❤️", items: ["❤️", "💞", "😭", "🔥", "💯", "😰", "😍", "😈", "🥺", "🥰", "😡", "🤯", "🤔", "😌", "👍", "👎"] },
  { id: "faces", label: "Эмоции", icon: "😀", items: ["😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😇", "🙂", "🙃", "😉", "😋", "😎", "🤓", "🧐", "😢", "😮", "😱", "🤬", "🥳", "🤩", "🤢"] },
  { id: "hands", label: "Жесты", icon: "👍", items: ["👍", "👎", "👏", "🙌", "🫶", "🙏", "👌", "✌️", "🤝", "👊", "✊", "🤘", "🤙", "💪"] },
  { id: "symbols", label: "Символы", icon: "🎉", items: ["🎉", "✨", "⚡", "🏆", "💔", "❓", "❗", "✅", "❌", "💡", "📚", "🎓", "⭐", "💯"] },
] as const;

export const CONTENT_REACTION_OPTIONS = [...new Set(CONTENT_REACTION_GROUPS.flatMap((group) => [...group.items]))];

export interface ContentComment {
  id: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  text: string;
  createdAt: string;
  parentId?: string;
}

const reactionsCollection = (contentId: string) => collection(firestore, "appContent", contentId, "reactions");
const commentsCollection = (contentId: string) => collection(firestore, "appContent", contentId, "comments");

export function subscribeContentReactions(contentId: string, onChange: (items: ContentReaction[]) => void, onError?: (message: string) => void): Unsubscribe {
  return onSnapshot(reactionsCollection(contentId), (snapshot) => onChange(snapshot.docs.map((item) => item.data() as ContentReaction)), (error) => onError?.(error.message));
}

export function subscribeContentComments(contentId: string, onChange: (items: ContentComment[]) => void, onError?: (message: string) => void): Unsubscribe {
  return onSnapshot(query(commentsCollection(contentId), orderBy("createdAt", "asc")), (snapshot) => onChange(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as ContentComment)), (error) => onError?.(error.message));
}

export async function setContentReaction(contentId: string, emoji: string | null) {
  const user = await requireFirebaseUser();
  const identity = await localSocialIdentity();
  const target = doc(reactionsCollection(contentId), user.uid);
  if (!emoji) return deleteDoc(target);
  if (!(CONTENT_REACTION_OPTIONS as readonly string[]).includes(emoji)) {
    throw new Error("Unsupported reaction");
  }
  await setDoc(target, {
    userId: user.uid,
    userName: identity.name,
    emoji,
    updatedAt: new Date().toISOString(),
  } satisfies ContentReaction);
}

export async function addContentComment(contentId: string, text: string, parentId?: string) {
  const clean = text.trim().slice(0, 500);
  if (!clean) throw new Error("Комментарий не может быть пустым");
  return socialCall<{ id: string }>('contentCommentCreate', { contentId, text: clean, ...(parentId ? { parentId } : {}) });
}

export async function deleteContentComment(contentId: string, commentId: string) {
  await requireFirebaseUser();
  const { moveSocialToTrash } = await import('./socialTrash');
  await moveSocialToTrash('contentComment', contentId, commentId);
}

export async function canModerateContent() {
  try { return ["owner", "admin"].includes((await localSocialIdentity()).role); }
  catch { return false; }
}

export function currentContentUserId() {
  return firebaseAuth.currentUser?.uid;
}
