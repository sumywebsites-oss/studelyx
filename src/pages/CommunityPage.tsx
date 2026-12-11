import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import {
  Search,
  UserPlus,
  UserMinus,
  UsersRound,
  ShieldCheck,
  AtSign,
  Star,
  GraduationCap,
  MessageCircle,
  Pencil,
  Send,
  ThumbsUp,
  Trash2,
  Flag,
  ShieldAlert,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { firebaseAuth } from "../services/firebase";
import { FriendRequestsPanel } from '../components/FriendRequestsPanel';
import { createSocialReport, friendAction, type SocialReportKind } from '../services/socialBackend';
import { moveSocialToTrash } from '../services/socialTrash';
import '../components/SocialPrivacy.css';
import {
  loadFriends,
  loadProfileComments,
  addProfileComment,
  addProfilePost,
  deleteProfilePost,
  loadProfilePosts,
  loadProfileReputation,
  loadPublicProfile,
  loadOwnPublicProfile,
  publishLocalProfile,
  publicProfileCapabilities,
  searchPublicProfiles,
  toggleFriend,
  toggleProfileReputation,
  type PublicStudelyxProfile,
  type PublicProfileComment,
  type PublicProfilePost,
  type PublicProfileReputation,
} from "../services/userDirectory";
import { db } from "../database/db";
import { useAppStore } from "../store/useAppStore";
import { useTranslation } from "../i18n";
import { UserAvatar } from "../components/UserAvatar";
import { ProfileAvatar, ProfilePresence } from "../components/ProfilePresence";
import { Modal } from "../components/Modal";

interface ReportDraft {
  targetKind: SocialReportKind;
  targetUid?: string;
  parentId?: string;
  targetId?: string;
  label: string;
}

export function CommunityPage() {
  const { language } = useTranslation();
  const ru = language === "ru";
  const userId = useAppStore((state) => state.userId)!;
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PublicStudelyxProfile[]>([]);
  const [friends, setFriends] = useState<PublicStudelyxProfile[]>([]);
  const [own, setOwn] = useState<PublicStudelyxProfile | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [selectedProfile, setSelectedProfile] =
    useState<PublicStudelyxProfile | null>(null);
  const [comments, setComments] = useState<PublicProfileComment[]>([]);
  const [commentText, setCommentText] = useState("");
  const [posts, setPosts] = useState<PublicProfilePost[]>([]);
  const [postText, setPostText] = useState("");
  const [reputation, setReputation] = useState<PublicProfileReputation>({ count: 0, mine: false });
  const [policyAction, setPolicyAction] = useState<'post' | 'comment' | null>(null);
  const [policyConfirmed, setPolicyConfirmed] = useState(false);
  const [reportDraft, setReportDraft] = useState<ReportDraft | null>(null);
  const [cloudUser, setCloudUser] = useState<FirebaseUser | null>(firebaseAuth.currentUser);
  const profileRequest = useRef(0);
  const localProfile = useLiveQuery(async () => ({
    user: await db.users.get(userId),
    settings: await db.settings.where("userId").equals(userId).first(),
    syncAccount: await db.syncAccounts.where("userId").equals(userId).first(),
  }), [userId]);
  const activeCloudUser = cloudUser && localProfile?.syncAccount?.accountId === cloudUser.uid
    ? cloudUser
    : null;
  const currentUid = activeCloudUser?.uid ?? "";
  const selectedCapabilities = selectedProfile
    ? publicProfileCapabilities(selectedProfile, currentUid)
    : null;
  const localAchievementCount = Object.values(localProfile?.settings?.unlockedAchievements ?? {}).filter(Boolean).length;
  const selectedIsOwn = Boolean(selectedCapabilities?.isOwn);
  const policyKey = currentUid ? `studelyx-community-rules:${currentUid}:v1` : '';

  const rulesAccepted = () => Boolean(policyKey && localStorage.getItem(policyKey) === 'accepted');
  const requestPublishPermission = (action: 'post' | 'comment') => {
    if (rulesAccepted()) return true;
    setPolicyConfirmed(false);
    setPolicyAction(action);
    return false;
  };

  useEffect(() => onAuthStateChanged(firebaseAuth, setCloudUser), []);
  const refresh = useCallback(async () => {
    if (!currentUid || firebaseAuth.currentUser?.uid !== currentUid) return;
    const [profile, list] = await Promise.all([
      loadOwnPublicProfile(),
      loadFriends(),
    ]);
    if (firebaseAuth.currentUser?.uid !== currentUid || useAppStore.getState().userId !== userId) return;
    setOwn(profile);
    setFriends(list);
  }, [currentUid, userId]);
  useEffect(() => {
    profileRequest.current++;
    setSelectedProfile(null);
    setResults([]);
    setComments([]);
    setPosts([]);
    setOwn(null);
    setFriends([]);
    if (!currentUid) {
      setOwn(null);
      setFriends([]);
      return;
    }
    void refresh().catch(e => setMessage(e.message));
  }, [currentUid, userId, refresh]);
  const prepareProfile = async () => {
    const local = await db.users.get(userId);
    if (!local) return;
    await publishLocalProfile(local);
    await refresh();
  };
  const runSearch = async () => {
    if (!query.trim()) return;
    setBusy(true);
    setMessage("");
    try {
      setResults(await searchPublicProfiles(query));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };
  const changeFriend = async (profile: PublicStudelyxProfile) => {
    setBusy(true);
    try {
      const added = await toggleFriend(profile.uid);
      await refresh();
      setMessage(
        added
          ? ru
            ? "Запрос отправлен. Пользователь должен подтвердить дружбу."
            : "Запит надіслано. Користувач має підтвердити дружбу."
          : ru
            ? "Пользователь удалён из друзей"
            : "Користувача видалено з друзів",
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };
  const openProfile = useCallback(async (profile: PublicStudelyxProfile, fromDeepLink = false) => {
    if (!fromDeepLink)
      navigate(`/community?profile=${encodeURIComponent(profile.uid)}`, { replace: true });
    const request = ++profileRequest.current;
    // Show exactly the card that was clicked immediately. A slower request for
    // the own profile must not be able to replace a foreign profile afterwards.
    setSelectedProfile(profile);
    setComments([]);
    setPosts([]);
    const [freshProfile, profileComments, profilePosts, profileReputation] = await Promise.all([
      loadPublicProfile(profile.uid).catch(() => null),
      loadProfileComments(profile.uid).catch(() => []),
      loadProfilePosts(profile.uid).catch(() => []),
      loadProfileReputation(profile.uid).catch(() => ({ count: 0, mine: false })),
    ]);
    if (request !== profileRequest.current) return;
    if (!freshProfile) { setSelectedProfile(null); navigate('/community', { replace: true }); setMessage(ru ? 'Профиль недоступен' : 'Профіль недоступний'); return; }
    setSelectedProfile(freshProfile);
    setComments(profileComments); setPosts(profilePosts); setReputation(profileReputation);
  }, [navigate, ru]);
  useEffect(() => {
    const refreshRestored = () => { if (selectedProfile) void openProfile(selectedProfile, true) };
    window.addEventListener('studelyx:social-restored', refreshRestored);
    return () => window.removeEventListener('studelyx:social-restored', refreshRestored);
  }, [selectedProfile, openProfile]);
  useEffect(() => {
    const requestedProfile = new URLSearchParams(location.search).get("profile");
    if (!currentUid || !requestedProfile || requestedProfile === "guest") return;
    if (requestedProfile === "me") {
      if (own && selectedProfile?.uid !== own.uid) void openProfile(own, true);
      return;
    }
    if (selectedProfile?.uid === requestedProfile) return;
    let cancelled = false;
    void loadPublicProfile(requestedProfile)
      .then((profile) => {
        if (cancelled) return;
        if (profile) return openProfile(profile, true);
        setMessage(ru ? "Профиль не найден или скрыт" : "Профіль не знайдено або приховано");
        navigate("/community", { replace: true });
      })
      .catch(() => {
        if (cancelled) return;
        setMessage(ru ? "Этот профиль недоступен" : "Цей профіль недоступний");
        navigate("/community", { replace: true });
      });
    return () => { cancelled = true; };
  }, [location.search, navigate, openProfile, own, ru, selectedProfile?.uid, currentUid]);
  const publishPost = async () => {
    if (!selectedProfile || !postText.trim()) return;
    setBusy(true);
    try {
      await addProfilePost(selectedProfile.uid, postText);
      setPostText("");
      setPosts(await loadProfilePosts(selectedProfile.uid));
    } catch (error) { setMessage(error instanceof Error ? error.message : String(error)); }
    finally { setBusy(false); }
  };
  const sendPost = async () => {
    if (!requestPublishPermission('post')) return;
    await publishPost();
  };
  const removeProfileEntry = async (kind: 'post' | 'profileComment', id: string) => {
    if (!selectedProfile || busy) return;
    const uid = selectedProfile.uid, request = profileRequest.current;
    setBusy(true);
    setMessage('');
    try {
      if (kind === 'post') await deleteProfilePost(uid, id);
      else await moveSocialToTrash(kind, uid, id);
      if (kind === 'post') {
        const nextPosts = await loadProfilePosts(uid);
        if (request === profileRequest.current) setPosts(nextPosts);
      } else {
        const nextComments = await loadProfileComments(uid);
        if (request === profileRequest.current) setComments(nextComments);
      }
    } catch (error) {
      if (request === profileRequest.current) setMessage(error instanceof Error ? error.message : String(error));
    } finally { setBusy(false); }
  };
  const changeReputation = async () => {
    if (!selectedProfile) return;
    setBusy(true);
    try { await toggleProfileReputation(selectedProfile.uid); setReputation(await loadProfileReputation(selectedProfile.uid)); }
    catch (error) { setMessage(error instanceof Error ? error.message : String(error)); }
    finally { setBusy(false); }
  };
  const publishComment = async () => {
    if (!selectedProfile || !commentText.trim()) return;
    setBusy(true);
    try {
      await addProfileComment(selectedProfile.uid, commentText);
      setCommentText("");
      setComments(await loadProfileComments(selectedProfile.uid));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };
  const sendComment = async () => {
    if (!requestPublishPermission('comment')) return;
    await publishComment();
  };
  const acceptRulesAndContinue = async () => {
    if (!policyAction || !policyConfirmed || !policyKey) return;
    const action = policyAction;
    localStorage.setItem(policyKey, 'accepted');
    setPolicyAction(null);
    if (action === 'post') await publishPost();
    else await publishComment();
  };
  const submitReport = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reportDraft || busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await createSocialReport({
        targetKind: reportDraft.targetKind,
        targetUid: reportDraft.targetUid,
        parentId: reportDraft.parentId,
        targetId: reportDraft.targetId,
        category: String(form.get('category') || 'other'),
        reason: String(form.get('reason') || ''),
      });
      setReportDraft(null);
      setMessage(ru ? 'Жалоба отправлена модератору' : 'Скаргу надіслано модератору');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally { setBusy(false); }
  };
  if (!activeCloudUser)
    return (
      <main className="page community-page">
        <div className="page-heading card community-heading-card">
          <div>
            <span className="eyebrow">
              <UsersRound size={16} />
              Studelyx
            </span>
            <div className="community-title-row"><h1>{ru ? "Сообщество" : "Спільнота"}</h1><span className="community-beta-badge">BETA</span></div>
            <p>
              {ru
                ? "Локальный гостевой профиль. Социальные действия доступны после подключения аккаунта."
                : "Локальний гостьовий профіль. Соціальні дії доступні після підключення акаунта."}
            </p>
          </div>
        </div>
        {localProfile?.user && (
          <section className="card community-guest-profile">
            <div
              className="public-profile-banner"
              style={{
                backgroundColor: localProfile.user.profileBannerColor || localProfile.user.accent,
                backgroundImage: localProfile.user.profileBannerImage ? `url(${localProfile.user.profileBannerImage})` : undefined,
              }}
            />
            <div className="community-guest-profile-main">
              <UserAvatar user={localProfile.user} className="community-avatar public-profile-avatar" />
              <div>
                <div className="guest-name-row"><h2>{localProfile.user.name}</h2><span className="community-guest-badge">{ru ? "ГОСТЬ" : "ГІСТЬ"}</span></div>
                <p>{ru ? "Этот профиль хранится только на устройстве" : "Цей профіль зберігається лише на пристрої"}</p>
              </div>
            </div>
            <div className="community-guest-locks">
              <span><UserPlus size={17} />{ru ? "Друзья недоступны" : "Друзі недоступні"}</span>
              <span><ThumbsUp size={17} />{ru ? "+rep недоступен" : "+rep недоступний"}</span>
              <span><MessageCircle size={17} />{ru ? "Публикации недоступны" : "Публікації недоступні"}</span>
            </div>
            <button className="primary-button" onClick={() => navigate("/settings")}>
              {ru ? "Подключить аккаунт" : "Підключити акаунт"}
            </button>
          </section>
        )}
      </main>
    );
  return (
    <main className="page community-page">
      <div className="page-heading card community-heading-card">
        <div>
          <span className="eyebrow">
            <UsersRound size={16} />
            Studelyx
          </span>
          <div className="community-title-row"><h1>{ru ? "Сообщество" : "Спільнота"}</h1><span className="community-beta-badge">BETA</span></div>
          <p>
            {ru
              ? "Находите пользователей по @имени и смотрите открытую учебную статистику."
              : "Знаходьте користувачів за @іменем і переглядайте відкриту навчальну статистику."}
          </p>
        </div>
      </div>
      {!own && (
        <section className="card community-setup">
          <AtSign size={24} />
          <div>
            <strong>
              {ru ? "Опубликуйте профиль сообщества" : "Опублікуйте профіль спільноти"}
            </strong>
            <p>
              {ru
                ? "@имя необязательно: без него вас смогут найти по постоянному ID."
                : "@ім’я необов’язкове: без нього вас зможуть знайти за постійним ID."}
            </p>
          </div>
          <button
            className="primary-button"
            onClick={() => void prepareProfile().catch(e => setMessage(e.message))}
          >
            {ru ? "Опубликовать профиль" : "Опублікувати профіль"}
          </button>
        </section>
      )}
      {own && (
        <section
          className="card community-own"
          role="button"
          tabIndex={0}
          onClick={() => void openProfile(own)}
          onKeyDown={(event) => event.key === "Enter" && void openProfile(own)}
          title={ru ? "Открыть свой профиль" : "Відкрити свій профіль"}
        >
          <ProfileAvatar profile={own} viewerUid={currentUid} ru={ru} />
          <div>
            <strong>{own.displayName}</strong>
            <span>{own.username ? `@${own.username}` : (ru ? 'Без публичного @имени' : 'Без публічного @імені')}</span>
            <ProfilePresence profile={own} viewerUid={currentUid} ru={ru} />
          </div>
          <div className="community-metric">
            <GraduationCap size={17} />
            <b>{own.averageGrade || "—"}</b>
            <small>{ru ? "средняя" : "середня"}</small>
          </div>
          <div className="community-metric">
            <Star size={17} />
            <b>{localProfile?.settings ? localAchievementCount : own.achievementCount ?? 0}</b>
            <small>{ru ? "достижений" : "досягнень"}</small>
          </div>
        </section>
      )}
      <section className="card community-search">
        <div className="community-searchbar">
          <Search size={19} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void runSearch();
            }}
            placeholder={
              ru
                ? "@username или постоянный ID"
                : "@username або постійний ID"
            }
          />
          <button
            className="primary-button"
            disabled={busy || !query.trim()}
            onClick={() => void runSearch()}
          >
            {ru ? "Найти" : "Знайти"}
          </button>
        </div>
        {message && <p className="community-message">{message}</p>}
      </section>
       <FriendRequestsPanel key={currentUid} uid={currentUid} ru={ru} friends={friends} onOpen={openProfile} initialQuery={new URLSearchParams(location.search).get('friend') || ''} onChanged={() => void refresh().catch(e => setMessage(e.message))} />
      <ProfileGrid
        title={ru ? "Результаты" : "Результати"}
        profiles={results}
        friendIds={new Set(friends.map((item) => item.uid))}
        onFriend={changeFriend}
        busy={busy}
        ru={ru}
        onOpen={openProfile}
        ownUid={currentUid}
      />
      <Modal
        open={Boolean(selectedProfile)}
        title={ru ? "Профиль" : "Профіль"}
        onClose={() => { profileRequest.current += 1; setSelectedProfile(null); navigate("/community", { replace: true }); }}
        wide
        className="community-profile-modal"
      >
        {selectedProfile && (
          <div className="public-profile-view">
            <div className="public-profile-banner" style={{ backgroundColor: selectedProfile.bannerColor || selectedProfile.profileColor || "#587bb2", backgroundImage: selectedProfile.bannerImage ? `url(${selectedProfile.bannerImage})` : undefined }} />
            <section className="public-profile-main">
              <ProfileAvatar profile={selectedProfile} viewerUid={currentUid} ru={ru} large />
              <div>
                <h2>{selectedProfile.displayName}</h2>
                <span>{selectedProfile.username ? `@${selectedProfile.username}` : (ru ? 'Без публичного @имени' : 'Без публічного @імені')}</span>
                {!selectedIsOwn && <div className="profile-social-actions"><button className="secondary-button danger-soft" disabled={busy} onClick={() => { const target = selectedProfile.uid; setBusy(true); void friendAction(target, 'block').then(() => { setSelectedProfile(null); navigate('/community', { replace: true }); setResults(rows => rows.filter(p => p.uid !== target)); return refresh() }).catch(e => setMessage(e.message)).finally(() => setBusy(false)) }}><ShieldCheck size={15} />{ru ? 'Заблокировать' : 'Заблокувати'}</button><button className="secondary-button" disabled={busy} onClick={() => setReportDraft({ targetKind: 'user', targetUid: selectedProfile.uid, label: selectedProfile.displayName })}><Flag size={15} />{ru ? 'Пожаловаться' : 'Поскаржитися'}</button></div>}
                <ProfilePresence profile={selectedProfile} viewerUid={currentUid} ru={ru} />
                {selectedProfile.bio && <p>{selectedProfile.bio}</p>}
                {selectedIsOwn && <button type="button" className="icon-button public-profile-edit" title={ru ? 'Редактировать профиль' : 'Редагувати профіль'} aria-label={ru ? 'Редактировать профиль' : 'Редагувати профіль'} onClick={() => { setSelectedProfile(null); navigate('/settings'); }}><Pencil size={17} /></button>}
              </div>
              {!selectedIsOwn && selectedCapabilities?.canGiveReputation && <button type="button" className={reputation.mine ? "profile-reputation active" : "profile-reputation"} disabled={busy} onClick={() => void changeReputation()}><ThumbsUp size={17} />+rep <b>{reputation.count}</b></button>}
              {!selectedIsOwn && !selectedCapabilities?.canGiveReputation && <span className="profile-reputation readonly"><ThumbsUp size={17} />{ru ? "+rep закрыт" : "+rep закрито"}</span>}
              {selectedIsOwn && <span className="profile-reputation readonly"><ThumbsUp size={17} /><b>{reputation.count}</b> rep</span>}
            </section>
            {selectedCapabilities?.canViewStatistics ? <div className="public-profile-stats">
              <span>
                <GraduationCap />
                <strong>{selectedProfile.grade ?? "—"}</strong>
                <small>{ru ? "класс" : "клас"}</small>
              </span>
              <span>
                <Star />
                <strong>{selectedProfile.averageGrade ?? "—"}</strong>
                <small>{ru ? "средняя" : "середня"}</small>
              </span>
              <span>
                <ShieldCheck />
                <strong>{selectedIsOwn && localProfile?.settings ? localAchievementCount : selectedProfile.achievementCount ?? 0}</strong>
                <small>{ru ? "достижений" : "досягнень"}</small>
              </span>
            </div> : <div className="public-profile-private"><ShieldCheck size={18} /><span>{ru ? "Учебная статистика скрыта настройками приватности" : "Навчальну статистику приховано налаштуваннями приватності"}</span></div>}
            <section className="public-profile-posts">
              <h3>{ru ? "Публикации" : "Публікації"}</h3>
              {selectedIsOwn && <div className="profile-post-form"><textarea value={postText} maxLength={2000} onChange={(event) => setPostText(event.target.value)} placeholder={ru ? "Поделитесь новостью или мыслью…" : "Поділіться новиною або думкою…"} /><button className="primary-button" disabled={busy || !postText.trim()} onClick={() => void sendPost()}><Send size={15} />{ru ? "Опубликовать" : "Опублікувати"}</button></div>}
              <div className="profile-post-list">{posts.length ? posts.map((post) => <article key={post.id}><header><UserAvatar user={{ name: post.authorName, avatar: post.authorAvatar || "", avatarImage: post.authorAvatar, accent: "#6f91d8" }} className="community-avatar" /><div><strong>{post.authorName}</strong><small>{new Date(post.createdAt).toLocaleString()}</small></div><div className="social-entry-actions">{post.authorUid !== currentUid && <button type="button" className="icon-button" disabled={busy} title={ru ? "Пожаловаться на публикацию" : "Поскаржитися на допис"} onClick={() => setReportDraft({ targetKind: 'post', parentId: selectedProfile.uid, targetId: post.id, label: post.text.slice(0, 80) })}><Flag size={14} /></button>}{post.authorUid === currentUid && <button type="button" className="icon-button danger-soft" disabled={busy} title={ru ? "Удалить публикацию" : "Видалити публікацію"} onClick={() => void removeProfileEntry('post', post.id)}><Trash2 size={14} /></button>}</div></header><p>{post.text}</p>{post.imageData && <img src={post.imageData} alt="" />}</article>) : <p className="profile-post-empty">{ru ? "Публикаций пока нет" : "Публікацій поки немає"}</p>}</div>
            </section>
            <section className="public-profile-comments">
              <h3>
                <MessageCircle size={17} />
                {ru ? "Комментарии" : "Коментарі"}
              </h3>
              {selectedCapabilities?.canComment ? <div className="profile-comment-form">
                <input
                  value={commentText}
                  onChange={(event) => setCommentText(event.target.value)}
                  onKeyDown={(event) =>
                    event.key === "Enter" && void sendComment()
                  }
                  maxLength={500}
                  placeholder={
                    ru ? "Написать комментарий…" : "Написати коментар…"
                  }
                />
                <button
                  className="primary-button"
                  disabled={busy || !commentText.trim()}
                  onClick={() => void sendComment()}
                >
                  {ru ? "Отправить" : "Надіслати"}
                </button>
              </div> : <div className="public-profile-private"><MessageCircle size={18} /><span>{ru ? "Пользователь ограничил комментарии" : "Користувач обмежив коментарі"}</span></div>}
              <div className="profile-comments-list">
                {comments.length ? (
                  comments.map((comment) => (
                    <article key={comment.id}>
                      <UserAvatar
                        user={{
                          name: comment.authorName,
                          avatar: comment.authorAvatar || "",
                          avatarImage: comment.authorAvatar,
                          accent: "#6f91d8",
                        }}
                        className="community-avatar"
                      />
                      <div>
                        <strong>{comment.authorName}</strong>
                        <p>{comment.text}</p>
                        <small>
                          {new Date(comment.createdAt).toLocaleString()}
                        </small>
                      </div>
                      <div className="social-entry-actions">
                        {comment.authorUid !== currentUid && <button type="button" className="icon-button" disabled={busy} title={ru ? 'Пожаловаться на комментарий' : 'Поскаржитися на коментар'} onClick={() => setReportDraft({ targetKind: 'profileComment', parentId: selectedProfile.uid, targetId: comment.id, label: comment.text.slice(0, 80) })}><Flag size={14} /></button>}
                        {(comment.authorUid === currentUid || selectedIsOwn) && <button type="button" className="icon-button danger-soft" disabled={busy} title={ru ? 'Удалить комментарий' : 'Видалити коментар'} onClick={() => void removeProfileEntry('profileComment', comment.id)}><Trash2 size={15} /></button>}
                      </div>
                    </article>
                  ))
                ) : (
                  <p>
                    {ru
                      ? "Будьте первым, кто оставит комментарий."
                      : "Залиште перший коментар."}
                  </p>
                )}
              </div>
            </section>
          </div>
        )}
      </Modal>
      <Modal open={Boolean(policyAction)} title={ru ? 'Правила сообщества' : 'Правила спільноти'} onClose={() => setPolicyAction(null)}>
        <div className="community-rules-confirmation">
          <ShieldAlert size={30} />
          <p>{ru ? 'Перед первой публикацией подтвердите правила. Не размещайте травлю, угрозы, спам, чужие персональные данные и незаконные материалы. На публикацию можно пожаловаться; модератор увидит только социальный материал и описание жалобы, но не ваши локальные учебные данные.' : 'Перед першою публікацією підтвердьте правила. Не розміщуйте цькування, погрози, спам, чужі персональні дані та незаконні матеріали. На публікацію можна поскаржитися; модератор побачить лише соціальний матеріал і опис скарги, але не ваші локальні навчальні дані.'}</p>
          <label><input type="checkbox" checked={policyConfirmed} onChange={(event) => setPolicyConfirmed(event.target.checked)} /><span>{ru ? 'Я понял правила и отвечаю за публикуемый материал' : 'Я зрозумів правила й відповідаю за опублікований матеріал'}</span></label>
          <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setPolicyAction(null)}>{ru ? 'Отменить' : 'Скасувати'}</button><button type="button" className="primary-button" disabled={!policyConfirmed || busy} onClick={() => void acceptRulesAndContinue()}>{ru ? 'Принять и опубликовать' : 'Прийняти й опублікувати'}</button></div>
        </div>
      </Modal>
      <Modal open={Boolean(reportDraft)} title={ru ? 'Отправить жалобу' : 'Надіслати скаргу'} onClose={() => setReportDraft(null)}>
        {reportDraft && <form className="community-report-form" onSubmit={submitReport}>
          <p><Flag size={18} />{reportDraft.label}</p>
          <label><span>{ru ? 'Причина' : 'Причина'}</span><select name="category" defaultValue="harassment"><option value="harassment">{ru ? 'Травля или оскорбления' : 'Цькування або образи'}</option><option value="spam">{ru ? 'Спам' : 'Спам'}</option><option value="danger">{ru ? 'Угрозы или опасный материал' : 'Погрози або небезпечний матеріал'}</option><option value="privacy">{ru ? 'Чужие персональные данные' : 'Чужі персональні дані'}</option><option value="impersonation">{ru ? 'Выдаёт себя за другого' : 'Видає себе за іншу людину'}</option><option value="other">{ru ? 'Другое' : 'Інше'}</option></select></label>
          <label><span>{ru ? 'Что произошло' : 'Що сталося'}</span><textarea name="reason" minLength={10} maxLength={1200} required rows={5} placeholder={ru ? 'Опишите проблему без паролей и лишних персональных данных' : 'Опишіть проблему без паролів і зайвих персональних даних'} /></label>
          <small>{ru ? 'В жалобу попадёт копия выбранного социального материала. Локальные оценки, расписание и файлы не отправляются.' : 'До скарги потрапить копія вибраного соціального матеріалу. Локальні оцінки, розклад і файли не надсилаються.'}</small>
          <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setReportDraft(null)}>{ru ? 'Отменить' : 'Скасувати'}</button><button className="primary-button" disabled={busy}><Flag size={15} />{ru ? 'Отправить' : 'Надіслати'}</button></div>
        </form>}
      </Modal>
    </main>
  );
}

function ProfileGrid({
  title,
  profiles,
  friendIds,
  onFriend,
  busy,
  ru,
  onOpen,
  ownUid,
}: {
  title: string;
  profiles: PublicStudelyxProfile[];
  friendIds: Set<string>;
  onFriend: (profile: PublicStudelyxProfile) => void;
  busy: boolean;
  ru: boolean;
  onOpen: (profile: PublicStudelyxProfile) => void;
  ownUid: string;
}) {
  if (!profiles.length) return null;
  return (
    <section className="community-section">
      <h2>{title}</h2>
      <div className="community-grid">
        {profiles.map((profile) => (
          <article className="card community-profile" key={profile.uid}>
            <header
              role="button"
              tabIndex={0}
              onClick={() => onOpen(profile)}
              onKeyDown={(event) => event.key === "Enter" && onOpen(profile)}
            >
              <ProfileAvatar profile={profile} viewerUid={ownUid} ru={ru} />
              <div>
                <strong>{profile.displayName}</strong>
                 <span>{profile.username ? `@${profile.username}` : (ru ? 'Без публичного @имени' : 'Без публічного @імені')}</span>
                <ProfilePresence profile={profile} viewerUid={ownUid} ru={ru} />
              </div>
              {profile.role !== "user" && (
                <ShieldCheck className="community-role" size={18} />
              )}
            </header>
            {profile.bio && <p>{profile.bio}</p>}
            {publicProfileCapabilities(profile, ownUid).canViewStatistics ? <div className="community-profile-stats">
              <span>
                {ru ? "Класс" : "Клас"}: <b>{profile.grade ?? "—"}</b>
              </span>
              <span>
                {ru ? "Средняя" : "Середня"}:{" "}
                <b>{profile.averageGrade ?? "—"}</b>
              </span>
              <span>
                {ru ? "Достижения" : "Досягнення"}:{" "}
                <b>{profile.achievementCount ?? 0}</b>
              </span>
            </div> : <div className="public-profile-private"><ShieldCheck size={16} /><span>{ru ? "Статистика скрыта" : "Статистику приховано"}</span></div>}
            {profile.uid === ownUid ? (
              <button
                className="secondary-button"
                type="button"
                onClick={() => onOpen(profile)}
              >
                <ShieldCheck size={16} />
                {ru ? "Это ваш профиль" : "Це ваш профіль"}
              </button>
            ) : (
              <button
                className={
                  friendIds.has(profile.uid)
                    ? "secondary-button"
                    : "primary-button"
                }
                disabled={busy || (!friendIds.has(profile.uid) && !publicProfileCapabilities(profile, ownUid).canAddFriend)}
                title={!friendIds.has(profile.uid) && !publicProfileCapabilities(profile, ownUid).canAddFriend ? (ru ? "Пользователь ограничил добавление в друзья" : "Користувач обмежив додавання в друзі") : undefined}
                onClick={() => onFriend(profile)}
              >
                {friendIds.has(profile.uid) ? (
                  <UserMinus size={16} />
                ) : (
                  <UserPlus size={16} />
                )}{" "}
                {friendIds.has(profile.uid)
                  ? ru
                    ? "Удалить из друзей"
                    : "Видалити з друзів"
                  : ru
                    ? "Отправить запрос"
                    : "Надіслати запит"}
              </button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
