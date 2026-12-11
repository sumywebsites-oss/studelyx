import { useLiveQuery } from "dexie-react-hooks";
import {
  BellRing,
  CalendarClock,
  Check,
  Clipboard,
  Cloud,
  CornerUpLeft,
  GraduationCap,
  Home,
  ImagePlus,
  LogOut,
  Megaphone,
  MessageCircle,
  Newspaper,
  Plus,
  RefreshCw,
  Send,
  SmilePlus,
  Search,
  Trash2,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState } from "../components/EmptyState";
import { EmojiPicker } from "../components/EmojiPicker";
import { Modal } from "../components/Modal";
import { PageHeader } from "../components/PageHeader";
import { db } from "../database/db";
import {
  applyNewsChange,
  changeMemberRole,
  createSpace,
  deleteSpace,
  joinSpace,
  leaveSpace,
  loadSpaceMembers,
  markSpaceNewsRead,
  publishNews,
  refreshNews,
  type SpaceMember,
} from "../services/news";
import { profileInitials } from "../services/profile";
import {
  getTelegramNewsState,
  refreshTelegramNews,
  type TelegramNewsState,
} from "../services/telegramNews";
import { useAppStore } from "../store/useAppStore";
import type { Language, NewsItem, NewsType, StudySpace } from "../types";
import { useTranslation } from "../i18n";
import { subscribePublishedAdminContent, type AdminContentEntry } from "../services/contentAdmin";
import { prepareAttachedImage } from "../services/imageAttachments";
import { addContentComment, canModerateContent, currentContentUserId, deleteContentComment, setContentReaction, subscribeContentComments, subscribeContentReactions, type ContentComment, type ContentReaction } from "../services/contentSocial";

import './NewsPolish.css';

const EMPTY_SPACES: StudySpace[] = [];
const EMPTY_NEWS: NewsItem[] = [];

export function NewsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { language } = useTranslation();
  const userId = useAppStore((state) => state.userId)!;
  const syncAccount = useLiveQuery(
    async () => (await db.syncAccounts.where("userId").equals(userId).first()) ?? null,
    [userId],
  );
  const spaces =
    useLiveQuery(
      () => db.spaces.where("userId").equals(userId).toArray(),
      [userId],
    ) ?? EMPTY_SPACES;
  const news =
    useLiveQuery(
      () =>
        db.news.where("userId").equals(userId).reverse().sortBy("createdAt"),
      [userId],
    ) ?? EMPTY_NEWS;
  const [selectedSpace, setSelectedSpace] = useState("");
  const [spaceModal, setSpaceModal] = useState<"create" | "join" | null>(null);
  const [postOpen, setPostOpen] = useState(false);
  const [members, setMembers] = useState<SpaceMember[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [newsTab, setNewsTab] = useState<"school" | "app">("school");
  const [telegramState, setTelegramState] = useState<TelegramNewsState | null>(
    null,
  );
  const [systemPosts, setSystemPosts] = useState<AdminContentEntry[]>([]);
  const [postImage, setPostImage] = useState("");
  const ru = language === "ru";
  useEffect(() => {
    const action = searchParams.get("groupAction");
    if (action === "create" || action === "join") {
      setNewsTab("school");
      setSpaceModal(action);
    }
  }, [searchParams]);
  const closeSpaceModal = () => {
    setSpaceModal(null);
    if (searchParams.has("groupAction")) {
      const next = new URLSearchParams(searchParams);
      next.delete("groupAction");
      setSearchParams(next, { replace: true });
    }
  };
  useEffect(() => {
    const refreshRestored = () => { if (syncAccount) void refreshNews(userId).catch(reason => setError(String(reason))) };
    window.addEventListener('studelyx:social-restored', refreshRestored);
    return () => window.removeEventListener('studelyx:social-restored', refreshRestored);
  }, [syncAccount, userId]);
  useEffect(() => {
    void getTelegramNewsState().then(setTelegramState);
  }, []);
  useEffect(() => subscribePublishedAdminContent((entries) => setSystemPosts(entries.filter((entry) => entry.type !== "update")), undefined, setError), []);
  useEffect(() => {
    if (!selectedSpace && spaces[0]) setSelectedSpace(spaces[0].id);
  }, [selectedSpace, spaces]);
  useEffect(() => {
    if (!syncAccount && !telegramState?.configured) return;
    setBusy(true);
    Promise.all([
      syncAccount ? refreshNews(userId) : Promise.resolve(),
      telegramState?.configured
        ? refreshTelegramNews(userId)
        : Promise.resolve(),
    ])
      .catch((reason) =>
        setError(reason instanceof Error ? reason.message : ""),
      )
      .finally(() => setBusy(false));
  }, [syncAccount, telegramState?.configured, userId]);
  useEffect(() => {
    if (selectedSpace) void markSpaceNewsRead(userId, selectedSpace);
  }, [selectedSpace, userId, news.length]);
  const activeSpace = spaces.find((space) => space.id === selectedSpace);
  const visibleNews = useMemo(
    () => news.filter((item) => item.spaceId === selectedSpace),
    [news, selectedSpace],
  );
  const refresh = async () => {
    setBusy(true);
    setError("");
    try {
      await Promise.all([
        syncAccount ? refreshNews(userId) : Promise.resolve(),
        telegramState?.configured
          ? refreshTelegramNews(userId)
          : Promise.resolve(),
      ]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "");
    } finally {
      setBusy(false);
    }
  };
  const saveSpace = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const space =
        spaceModal === "join"
          ? await joinSpace(userId, String(form.get("code")))
          : await createSpace(userId, {
              name: String(form.get("name")),
              type: String(form.get("type")) === "family" ? "family" : "class",
            });
      setSelectedSpace(space.id);
      closeSpaceModal();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "");
    } finally {
      setBusy(false);
    }
  };
  const savePost = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeSpace) return;
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const type = String(form.get("type")) as NewsType;
    try {
      await publishNews(userId, activeSpace.id, {
        type,
        title: String(form.get("title")),
        body: String(form.get("body")),
        payload: {
          date: String(form.get("date")) || undefined,
          lessonNumber: Number(form.get("lessonNumber")) || undefined,
          startTime: String(form.get("startTime")) || undefined,
          endTime: String(form.get("endTime")) || undefined,
          imageData: postImage || undefined,
        },
      });
      setPostOpen(false); setPostImage("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "");
    } finally {
      setBusy(false);
    }
  };
  const openMembers = async () => {
    if (!activeSpace) return;
    setBusy(true);
    try {
      setMembers(await loadSpaceMembers(userId, activeSpace.id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "");
    } finally {
      setBusy(false);
    }
  };
  const removeOrLeaveSpace = async () => {
    if (!activeSpace) return;
    const deleting = activeSpace.role === "owner";
    if (!window.confirm(deleting
      ? (ru ? `Удалить группу «${activeSpace.name}» вместе со всеми новостями?` : `Видалити групу «${activeSpace.name}» разом з усіма новинами?`)
      : (ru ? `Выйти из группы «${activeSpace.name}»?` : `Вийти з групи «${activeSpace.name}»?`))) return;
    setBusy(true); setError("");
    try {
      if (deleting) await deleteSpace(userId, activeSpace.id);
      else await leaveSpace(userId, activeSpace.id);
      setSelectedSpace("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally { setBusy(false); }
  };
  if (syncAccount === undefined || telegramState === null)
    return <div className="loading-screen">Studelyx…</div>;
  if (!syncAccount && !telegramState.configured)
    return (
      <div>
        <PageHeader
          title={ru ? "Новости" : "Новини"}
          subtitle={
            ru
              ? "Объявления класса и сообщения учителя"
              : "Оголошення класу та повідомлення вчителя"
          }
        />
        <NewsTabs value={newsTab} onChange={setNewsTab} language={language} />
        {newsTab === "app" ? <SystemBulletins entries={systemPosts} language={language} /> : <section className="news-connect card">
          <Cloud size={30} />
          <h2>{ru ? "Настрой источник новостей" : "Налаштуй джерело новин"}</h2>
          <p>
            {ru
              ? "Можно подключить группу Studelyx через синхронизацию или Telegram-бота, который читает сообщения учителя."
              : "Можна підключити групу Studelyx через синхронізацію або Telegram-бота, який читає повідомлення вчителя."}
          </p>
          <Link className="primary-button" to="/settings">
            {ru ? "Открыть настройки" : "Відкрити налаштування"}
          </Link>
        </section>}
      </div>
    );
  return (
    <div className="news-page">
      <PageHeader
        title={ru ? "Новости" : "Новини"}
        subtitle={
          ru
            ? "Изменения уроков, звонков и важные объявления"
            : "Зміни уроків, дзвінків та важливі оголошення"
        }
        actions={
          <>
            <button
              className="secondary-button"
              onClick={() => void refresh()}
              disabled={busy}
            >
              <RefreshCw className={busy ? "spin" : ""} size={16} />
              {ru ? "Обновить" : "Оновити"}
            </button>
            {activeSpace && ["owner", "teacher"].includes(activeSpace.role) && (
              <button
                className="primary-button"
                onClick={() => setPostOpen(true)}
              >
                <Plus size={16} />
                {ru ? "Опубликовать" : "Опублікувати"}
              </button>
            )}
          </>
        }
      />
      <NewsTabs value={newsTab} onChange={setNewsTab} language={language} />
      {error && <div className="cloud-message warning">{error}</div>}
      {newsTab === "app" ? <SystemBulletins entries={systemPosts} language={language} /> : <div className="news-layout">
        <aside className="news-spaces card">
          <header>
            <strong>{ru ? "Мои группы" : "Мої групи"}</strong>
            {syncAccount && (
              <div>
                <button
                  onClick={() => setSpaceModal("join")}
                  title={ru ? "Вступить по коду" : "Вступити за кодом"}
                >
                  <Users size={15} />
                </button>
                <button
                  onClick={() => setSpaceModal("create")}
                  title={ru ? "Создать группу" : "Створити групу"}
                >
                  <Plus size={15} />
                </button>
              </div>
            )}
          </header>
          {spaces.map((space) => {
            const unread = news.filter(
              (item) => item.spaceId === space.id && !item.read,
            ).length;
            return (
              <button
                className={space.id === selectedSpace ? "active" : ""}
                onClick={() => setSelectedSpace(space.id)}
                key={space.id}
              >
                <span>
                  {space.type === "class" ? (
                    <GraduationCap size={17} />
                  ) : (
                    <Home size={17} />
                  )}
                </span>
                <div>
                  <strong>{space.name}</strong>
                  <small>
                    {space.memberCount} {ru ? "участников" : "учасників"}
                  </small>
                </div>
                {unread > 0 && <i>{unread}</i>}
              </button>
            );
          })}
          {!spaces.length && (
            <p>{ru ? "Новостей пока нет." : "Новин поки немає."}</p>
          )}
        </aside>
        <section className="news-feed">
          {activeSpace && (
            <header className="news-space-head card">
              <div>
                <span>
                  {activeSpace.type === "class" ? (
                    <GraduationCap size={19} />
                  ) : (
                    <Home size={19} />
                  )}
                </span>
                <div>
                  <h2>{activeSpace.name}</h2>
                  <p>{roleLabel(activeSpace.role, ru)}</p>
                </div>
              </div>
              <div className="news-space-actions">
                <button
                  className="icon-button"
                  onClick={() => void openMembers()}
                  title={activeSpace.role === "owner"
                    ? (ru ? "Информация, участники и роли" : "Інформація, учасники та ролі")
                    : (ru ? "Информация и участники" : "Інформація та учасники")}
                >
                  {activeSpace.role === "owner" ? <UserCog size={17} /> : <Users size={17} />}
                </button>
                <button
                  className="icon-button danger-icon-button"
                  disabled={busy}
                  onClick={() => void removeOrLeaveSpace()}
                  title={activeSpace.role === "owner" ? (ru ? "Удалить группу" : "Видалити групу") : (ru ? "Выйти из группы" : "Вийти з групи")}
                >
                  {activeSpace.role === "owner" ? <Trash2 size={17} /> : <LogOut size={17} />}
                </button>
                {activeSpace.inviteCode && (
                  <button
                    className="invite-code"
                    onClick={() =>
                      void navigator.clipboard.writeText(
                        activeSpace.inviteCode!,
                      )
                    }
                  >
                    <small>{ru ? "Код приглашения" : "Код запрошення"}</small>
                    <strong>{activeSpace.inviteCode}</strong>
                    <Clipboard size={15} />
                  </button>
                )}
              </div>
            </header>
          )}
          {visibleNews.length ? (
            <div className="news-list">
              {visibleNews.map((item) => (
                <NewsCard item={item} language={language} key={item.id} />
              ))}
            </div>
          ) : (
            <EmptyState
              title={ru ? "Новостей пока нет" : "Новин поки немає"}
              detail={
                ru
                  ? "Новые объявления появятся здесь и в уведомлениях."
                  : "Нові оголошення з’являться тут і в сповіщеннях."
              }
            />
          )}
        </section>
      </div>}
      <Modal
        open={Boolean(spaceModal)}
        onClose={closeSpaceModal}
        title={
          spaceModal === "join"
            ? ru
              ? "Вступить в группу"
              : "Вступити до групи"
            : ru
              ? "Создать группу"
              : "Створити групу"
        }
      >
        <form className="form-grid" onSubmit={saveSpace}>
          {spaceModal === "join" ? (
            <label className="span-2">
              <span>{ru ? "Код приглашения" : "Код запрошення"}</span>
              <input name="code" maxLength={8} required />
            </label>
          ) : (
            <>
              <label className="span-2">
                <span>{ru ? "Название" : "Назва"}</span>
                <input
                  name="name"
                  placeholder={ru ? "Например, 8-Б" : "Наприклад, 8-Б"}
                  required
                />
              </label>
              <label className="span-2">
                <span>{ru ? "Тип" : "Тип"}</span>
                <select name="type">
                  <option value="class">{ru ? "Класс" : "Клас"}</option>
                  <option value="family">{ru ? "Семья" : "Родина"}</option>
                </select>
              </label>
            </>
          )}
          <div className="form-actions span-2">
            <button
              type="button"
              className="secondary-button"
              onClick={closeSpaceModal}
            >
              {ru ? "Отмена" : "Скасувати"}
            </button>
            <button className="primary-button" disabled={busy}>
              {ru ? "Сохранить" : "Зберегти"}
            </button>
          </div>
        </form>
      </Modal>
      <Modal
        open={Boolean(members)}
        onClose={() => setMembers(null)}
        title={ru ? "Участники группы" : "Учасники групи"}
      >
        {activeSpace && (
          <div className="space-member-summary">
            <span>{activeSpace.type === "class" ? <GraduationCap size={22} /> : <Home size={22} />}</span>
            <div>
              <strong>{activeSpace.name}</strong>
              <small>{activeSpace.type === "class" ? (ru ? "Учебная группа" : "Навчальна група") : (ru ? "Семейная группа" : "Сімейна група")} · {roleLabel(activeSpace.role, ru)}</small>
            </div>
            <b>{members?.length ?? activeSpace.memberCount}</b>
          </div>
        )}
        <div className="space-member-list">
          {members?.map((member) => (
            <article key={member.accountId}>
              <span>{profileInitials(member.name)}</span>
              <div>
                <strong>{member.name}</strong>
                <small>{member.email}</small>
              </div>
              {member.role === "owner" || activeSpace?.role !== "owner" ? (
                <b>{roleLabel(member.role, ru)}</b>
              ) : (
                <select
                  value={member.role}
                  onChange={async (event) => {
                    if (!activeSpace) return;
                    const role = event.target.value as "teacher" | "student";
                    await changeMemberRole(
                      userId,
                      activeSpace.id,
                      member.accountId,
                      role,
                    );
                    setMembers(await loadSpaceMembers(userId, activeSpace.id));
                  }}
                >
                  <option value="student">{ru ? "Ученик" : "Учень"}</option>
                  <option value="teacher">{ru ? "Учитель" : "Учитель"}</option>
                </select>
              )}
            </article>
          ))}
        </div>
      </Modal>
      <Modal
        open={postOpen}
        onClose={() => setPostOpen(false)}
        title={ru ? "Новая публикация" : "Нова публікація"}
        wide
      >
        <form className="form-grid" onSubmit={savePost}>
          <label>
            <span>{ru ? "Тип новости" : "Тип новини"}</span>
            <select name="type">
              <option value="announcement">
                {ru ? "Объявление" : "Оголошення"}
              </option>
              <option value="lesson-change">
                {ru ? "Изменение урока" : "Зміна уроку"}
              </option>
              <option value="bell-change">
                {ru ? "Изменение звонка" : "Зміна дзвінка"}
              </option>
              <option value="homework">
                {ru ? "Домашнее задание" : "Домашнє завдання"}
              </option>
            </select>
          </label>
          <label>
            <span>{ru ? "Дата изменения" : "Дата зміни"}</span>
            <input type="date" name="date" />
          </label>
          <label className="span-2">
            <span>{ru ? "Заголовок" : "Заголовок"}</span>
            <input name="title" required />
          </label>
          <label className="span-2">
            <span>{ru ? "Сообщение" : "Повідомлення"}</span>
            <textarea name="body" required />
          </label>
          <div className="span-2 news-image-input">
            {postImage ? <div className="news-image-preview"><img src={postImage} alt="" /><button type="button" className="icon-button" onClick={() => setPostImage("")}><X size={16} /></button></div> : <label className="secondary-button"><ImagePlus size={16} />{ru ? "Прикрепить фото" : "Додати фото"}<input type="file" accept="image/*" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void prepareAttachedImage(file).then(setPostImage).catch((reason) => setError(reason instanceof Error ? reason.message : String(reason))); }} /></label>}
          </div>
          <label>
            <span>{ru ? "Номер урока" : "Номер уроку"}</span>
            <input type="number" min="1" name="lessonNumber" />
          </label>
          <label>
            <span>{ru ? "Новое время" : "Новий час"}</span>
            <span className="time-pair">
              <input type="time" name="startTime" />
              <input type="time" name="endTime" />
            </span>
          </label>
          <div className="form-actions span-2">
            <button
              type="button"
              className="secondary-button"
              onClick={() => setPostOpen(false)}
            >
              {ru ? "Отмена" : "Скасувати"}
            </button>
            <button className="primary-button" disabled={busy}>
              <Megaphone size={15} />
              {ru ? "Опубликовать" : "Опублікувати"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function NewsCard({ item, language }: { item: NewsItem; language: Language }) {
  const [applying, setApplying] = useState(false);
  const ru = language === "ru";
  const type = newsType(item.type, ru);
  const Icon =
    item.type === "lesson-change"
      ? CalendarClock
      : item.type === "bell-change"
        ? BellRing
        : item.type === "homework"
          ? GraduationCap
          : Megaphone;
  const applicable =
    item.type === "lesson-change" || item.type === "bell-change";
  return (
    <article className={`news-card card type-${item.type}`}>
      <header>
        <span>
          <Icon size={18} />
        </span>
        <div>
          <small>{type}</small>
          <strong>{item.authorName}</strong>
        </div>
        <time>
          {new Intl.DateTimeFormat(ru ? "ru-RU" : "uk-UA", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          }).format(new Date(item.createdAt))}
        </time>
      </header>
      <h2>{item.title}</h2>
      <p>{item.body}</p>
      {item.payload.imageData && <img className="news-attachment" src={item.payload.imageData} alt={item.title} />}
      {(item.payload.date ||
        item.payload.lessonNumber ||
        item.payload.startTime) && (
        <div className="news-change-meta">
          {item.payload.date && (
            <span>
              <CalendarClock size={14} />
              {new Intl.DateTimeFormat(ru ? "ru-RU" : "uk-UA", {
                dateStyle: "long",
              }).format(new Date(`${item.payload.date}T12:00:00`))}
            </span>
          )}
          {item.payload.lessonNumber && (
            <span>№ {item.payload.lessonNumber}</span>
          )}
          {item.payload.startTime && (
            <span>
              {item.payload.startTime}
              {item.payload.endTime && `–${item.payload.endTime}`}
            </span>
          )}
        </div>
      )}
      {applicable && (
        <button
          className={
            item.appliedAt ? "secondary-button applied" : "primary-button"
          }
          disabled={applying || Boolean(item.appliedAt)}
          onClick={async () => {
            setApplying(true);
            await applyNewsChange(item);
            setApplying(false);
          }}
        >
          {item.appliedAt ? (
            <>
              <Check size={15} />
              {ru ? "Применено к расписанию" : "Застосовано до розкладу"}
            </>
          ) : ru ? (
            "Применить изменение"
          ) : (
            "Застосувати зміну"
          )}
        </button>
      )}
    </article>
  );
}

function roleLabel(role: string, ru: boolean) {
  if (role === "owner") return ru ? "Владелец группы" : "Власник групи";
  if (role === "teacher") return ru ? "Учитель" : "Учитель";
  return ru ? "Ученик" : "Учень";
}

function NewsTabs({ value, onChange, language }: { value: "school" | "app"; onChange: (value: "school" | "app") => void; language: Language }) {
  const ru = language === "ru";
  return <div className="news-tabs" role="tablist" aria-label={ru ? "Раздел новостей" : "Розділ новин"}>
    <button type="button" role="tab" aria-selected={value === "school"} className={value === "school" ? "active" : ""} onClick={() => onChange("school")}><Users size={16} />{ru ? "Новости" : "Новини"}</button>
    <button type="button" role="tab" aria-selected={value === "app"} className={value === "app" ? "active" : ""} onClick={() => onChange("app")}><Newspaper size={16} />{ru ? "Новости приложения" : "Новини застосунку"}</button>
  </div>;
}

export function SystemBulletins({ entries, language }: { entries: AdminContentEntry[]; language: Language }) {
  const ru = language === "ru";
  const [queryText, setQueryText] = useState(''), [kind, setKind] = useState('all');
  const visible = entries.filter(e => (kind==='all'||e.type===kind) && [e.title,e.description,...e.changes].join(' ').toLocaleLowerCase().includes(queryText.trim().toLocaleLowerCase())).toSorted((a,b)=>(b.publishAt??b.updatedAt).localeCompare(a.publishAt??a.updatedAt));
  return <section className="system-bulletins">
    <header><Megaphone size={17} /><div><strong>{ru ? "Новости Studelyx" : "Новини Studelyx"}</strong><small>{ru ? "Сообщения от разработчика приложения" : "Повідомлення від розробника застосунку"}</small></div></header>
    <div className="bulletin-tools"><label><Search size={17}/><input aria-label={ru?'Поиск новостей':'Пошук новин'} placeholder={ru?'Найти новость или изменение…':'Знайти новину або зміну…'} value={queryText} onChange={e=>setQueryText(e.target.value)}/></label><select aria-label={ru?'Тип новостей':'Тип новин'} value={kind} onChange={e=>setKind(e.target.value)}><option value="all">{ru?'Все публикации':'Усі публікації'}</option><option value="announcement">{ru?'Важное':'Важливе'}</option><option value="update">{ru?'Обновления':'Оновлення'}</option><option value="news">{ru?'Новости':'Новини'}</option></select><small role="status">{visible.length} / {entries.length}</small></div>
    {entries.length && !visible.length ? <div className="system-bulletins-empty card"><p>{ru?'Ничего не найдено':'Нічого не знайдено'}</p><button className="secondary-button" onClick={()=>{setKind('all');setQueryText('')}}>{ru?'Сбросить фильтры':'Скинути фільтри'}</button></div> : entries.length ? <div className="bulletin-feed">{visible.map((entry) => <SystemBulletinCard entry={entry} language={language} key={entry.id} />)}</div> : <div className="system-bulletins-empty card"><Newspaper size={26} /><strong>{ru ? "Пока нет новостей приложения" : "Новин застосунку поки немає"}</strong><p>{ru ? "Здесь появятся обновления и важные сообщения от Studelyx." : "Тут з'являться оновлення й важливі повідомлення від Studelyx."}</p></div>}
  </section>;
}

const REACTION_LABELS: Record<string, { ru: string; uk: string }> = {
  "👍": { ru: "Нравится", uk: "Подобається" },
  "❤️": { ru: "Любовь", uk: "Любов" },
  "😂": { ru: "Смешно", uk: "Смішно" },
  "😮": { ru: "Удивление", uk: "Здивування" },
  "😢": { ru: "Грустно", uk: "Сумно" },
  "😡": { ru: "Злость", uk: "Злість" },
};

function SystemBulletinCard({ entry, language }: { entry: AdminContentEntry; language: Language }) {
  const ru = language === "ru";
  const [reactions, setReactions] = useState<ContentReaction[]>([]);
  const [comments, setComments] = useState<ContentComment[]>([]);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const collapsible = entry.description.length > 280 || entry.changes.length > 0;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [replyTo, setReplyTo] = useState<ContentComment | null>(null);
  const [moderator, setModerator] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const currentUserId = currentContentUserId();
  const ownReaction = reactions.find((item) => item.userId === currentUserId)?.emoji;

  useEffect(() => {
    const unsubscribeReactions = subscribeContentReactions(entry.id, setReactions, setError);
    const unsubscribeComments = subscribeContentComments(entry.id, setComments, setError);
    return () => { unsubscribeReactions(); unsubscribeComments(); };
  }, [entry.id]);
  useEffect(() => { void canModerateContent().then(setModerator); }, []);

  const react = async (emoji: string) => {
    setBusy(true); setError("");
    try { await setContentReaction(entry.id, ownReaction === emoji ? null : emoji); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setBusy(false); }
  };

  const comment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setError("");
    try { await addContentComment(entry.id, String(form.get("comment")), replyTo?.id); event.currentTarget.reset(); setReplyTo(null); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setBusy(false); }
  };

  return <article className={`card system-bulletin type-${entry.type}`}>
    <span>{entry.type === "announcement" ? <BellRing size={18} /> : <Newspaper size={18} />}</span>
    <div className="system-bulletin-content"><small>{entry.type === "announcement" ? (ru ? "Важно" : "Важливо") : (ru ? "Новость" : "Новина")}</small><h2>{entry.title}</h2><p className={collapsible&&!expanded?'bulletin-excerpt':undefined}>{entry.description}</p>{collapsible&&<button type="button" className="text-link bulletin-read-more" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?(ru?'Свернуть':'Згорнути'):(ru?'Читать полностью':'Читати повністю')}</button>}{entry.imageData && <img className="news-attachment" src={entry.imageData} alt={entry.title} />}{entry.changes.length > 0 && expanded && <ul>{entry.changes.map((change) => <li key={change}>{change}</li>)}</ul>}<time>{new Intl.DateTimeFormat(ru ? "ru-RU" : "uk-UA", { dateStyle: "medium" }).format(new Date(entry.publishAt ?? entry.updatedAt))}</time>
      <div className="bulletin-social-bar">
        <div className="bulletin-reaction-wrap"><div className="bulletin-reactions" aria-label={ru ? "Реакции" : "Реакції"}>{[...new Set(reactions.map((item) => item.emoji))].map((emoji) => { const count = reactions.filter((item) => item.emoji === emoji).length; const label = REACTION_LABELS[emoji]?.[ru ? "ru" : "uk"] ?? emoji; return <button type="button" className={ownReaction === emoji ? "active" : ""} disabled={busy || !currentUserId} onClick={() => void react(emoji)} title={label} aria-label={`${label}: ${count}`} aria-pressed={ownReaction === emoji} key={emoji}><b aria-hidden="true">{emoji}</b><span>{count}</span></button>; })}<button type="button" className="reaction-add-button" disabled={!currentUserId} onClick={() => setEmojiOpen((value) => !value)} title={ru ? "Добавить реакцию" : "Додати реакцію"}><SmilePlus size={16} /></button></div>{emojiOpen && <EmojiPicker language={language} selected={ownReaction} onSelect={(emoji) => { setEmojiOpen(false); void react(emoji); }} />}</div>
        <button type="button" className={commentsOpen ? "bulletin-comments-button active" : "bulletin-comments-button"} onClick={() => setCommentsOpen((value) => !value)}><MessageCircle size={16} />{ru ? "Комментарии" : "Коментарі"}<span>{comments.length}</span></button>
      </div>
      {commentsOpen && <section className="bulletin-comments">
        {comments.length ? <div className="bulletin-comment-list">{comments.map((item) => { const parent = item.parentId ? comments.find((candidate) => candidate.id === item.parentId) : undefined; return <article className={item.parentId ? "is-reply" : ""} key={item.id}>{item.userPhoto ? <img src={item.userPhoto} alt="" /> : <span>{item.userName.slice(0, 1).toUpperCase()}</span>}<div>{parent && <small className="comment-reply-context">↳ {parent.userName}: {parent.text.slice(0, 80)}</small>}<header><strong>{item.userName}</strong><time>{new Intl.DateTimeFormat(ru ? "ru-RU" : "uk-UA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(item.createdAt))}</time></header><p>{item.text}</p><button type="button" className="comment-reply-button" onClick={() => setReplyTo(item)}><CornerUpLeft size={13} />{ru ? "Ответить" : "Відповісти"}</button></div>{(item.userId === currentUserId || moderator) && <button type="button" title={ru ? "Удалить" : "Видалити"} onClick={() => void deleteContentComment(entry.id, item.id)}><Trash2 size={14} /></button>}</article> })}</div> : <p className="bulletin-no-comments">{ru ? "Комментариев пока нет. Можно написать первым." : "Коментарів поки немає. Можна написати першим."}</p>}
        {currentUserId ? <>{replyTo && <div className="comment-replying"><span>{ru ? "Ответ" : "Відповідь"}: {replyTo.userName}</span><button type="button" onClick={() => setReplyTo(null)}><X size={13} /></button></div>}<form onSubmit={comment}><input name="comment" maxLength={500} placeholder={replyTo ? (ru ? `Ответить ${replyTo.userName}…` : `Відповісти ${replyTo.userName}…`) : (ru ? "Написать комментарий…" : "Написати коментар…")} required /><button className="primary-button" disabled={busy} title={ru ? "Отправить" : "Надіслати"}><Send size={15} /></button></form></> : <p className="bulletin-login-hint">{ru ? "Для реакций и комментариев подключите аккаунт в настройках синхронизации." : "Для реакцій і коментарів підключіть акаунт у налаштуваннях синхронізації."}</p>}
      </section>}
      {error && <p className="bulletin-social-error">{error}</p>}
    </div>
  </article>;
}

function newsType(type: NewsType, ru: boolean) {
  if (type === "lesson-change") return ru ? "Изменение урока" : "Зміна уроку";
  if (type === "bell-change") return ru ? "Изменение звонка" : "Зміна дзвінка";
  if (type === "homework") return ru ? "Домашнее задание" : "Домашнє завдання";
  return ru ? "Объявление" : "Оголошення";
}
