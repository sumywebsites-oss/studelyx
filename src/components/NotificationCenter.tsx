import { useLiveQuery } from "dexie-react-hooks";
import {
  Bell,
  CheckCheck,
  Trash2,
  ChevronDown,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { db } from "../database/db";
import {
  clearNotificationHistory,
  deleteNotificationHistoryEntry,
  markAllNotificationHistoryRead,
  markNotificationHistoryRead,
} from "../services/notificationHistory";
import type {
  Language,
  NotificationHistoryEntry,
  NotificationHistoryType,
} from "../types";
import { notificationIconByType } from "./notificationPresentation";
import {Modal} from './Modal';
import './NotificationPresentation.css';

type NotificationFilter = "all" | "unread" | NotificationHistoryType;
const EMPTY_NOTIFICATION_HISTORY: NotificationHistoryEntry[] = [];

function formatTime(value: string, language: Language) {
  const date = new Date(value);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString(language === "uk" ? "uk-UA" : "ru-RU", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return date.toLocaleDateString(language === "uk" ? "uk-UA" : "ru-RU", {
    day: "numeric",
    month: "short",
  });
}

export function NotificationCenter({
  userId,
  language,
}: {
  userId: string;
  language: Language;
}) {
  const ru = language !== "uk";
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [expanded,setExpanded]=useState<string>();
  const entries =
    useLiveQuery(
      () => db.notificationHistory.where("userId").equals(userId).toArray(),
      [userId],
      [],
    ) ?? EMPTY_NOTIFICATION_HISTORY;
  const orderedEntries = useMemo(
    () =>
      [...entries].sort((left, right) =>
        right.createdAt.localeCompare(left.createdAt),
      ),
    [entries],
  );
  const visibleEntries =
    filter === "all"
      ? orderedEntries
      : orderedEntries.filter((item) => filter==='unread'?!item.read:item.type === filter);
  const unreadCount = entries.filter((item) => !item.read).length;

  const openEntry = async (entry: NotificationHistoryEntry) => {
    if (!entry.read) await markNotificationHistoryRead(entry.id);
    if (entry.actionPath) {
      navigate(entry.actionPath);
      setOpen(false);
    }
  };

  const filters: Array<{ id: NotificationFilter; label: string }> = [
    { id: "all", label: ru ? "Все" : "Усі" },
    { id: "unread", label: ru ? "Непрочитанные" : "Непрочитані" },
    { id: "lesson", label: ru ? "Уроки" : "Уроки" },
    { id: "homework", label: ru ? "Задания" : "Завдання" },
    { id: "news", label: ru ? "Новости" : "Новини" },
    { id: "achievement", label: ru ? "Достижения" : "Досягнення" },
    { id: "grade", label: ru ? "Оценки" : "Оцінки" },
    { id: "system", label: ru ? "Системные" : "Системні" },
  ];

  return (
    <div className="notification-center">
      <button
        className={`icon-button notification-center-trigger${open ? " active" : ""}`}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={ru ? "История уведомлений" : "Історія сповіщень"}
        aria-expanded={open}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="notification-unread-badge">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <Modal open title={`${ru?'Уведомления':'Сповіщення'} · ${unreadCount} ${ru?'непрочитанных':'непрочитаних'}`} onClose={()=>setOpen(false)} className="notification-center-panel notification-center-dialog">

          <div className="notification-filter-row">
            {filters.map((item) => (
              <button
                type="button"
                className={filter === item.id ? "active" : ""}
                aria-pressed={filter===item.id}
                onClick={() => setFilter(item.id)}
                key={item.id}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="notification-history-list">
            {visibleEntries.length ? (
              visibleEntries.map((entry) => {
                const Icon = notificationIconByType[entry.type]??Bell;
                return (
                  <article className={`${entry.read ? "" : "unread"} ${expanded===entry.id?'is-expanded':''}`} key={entry.id}>
                    <button
                      className="notification-history-content"
                      type="button"
                      onClick={() => void openEntry(entry)}
                    >
                      <span className={`notification-history-icon type-${entry.type}`}>
                        <Icon size={17} />
                      </span>
                      <span>
                        <strong>{entry.title}</strong>
                        {entry.body && <small>{entry.body}</small>}
                        <time>{formatTime(entry.createdAt, language)}</time>
                      </span>
                      {!entry.read && <i />}
                    </button>
                    <div className="notification-row-actions">{!entry.read&&<button type="button" className="notification-history-delete" aria-label={ru?'Отметить прочитанным':'Позначити прочитаним'} onClick={()=>void markNotificationHistoryRead(entry.id)}><CheckCheck size={16}/></button>}<button type="button" className="notification-history-delete" aria-label={ru?'Полный текст':'Повний текст'} aria-expanded={expanded===entry.id} onClick={()=>setExpanded(value=>value===entry.id?undefined:entry.id)}><ChevronDown size={16}/></button><button
                      className="notification-history-delete"
                      type="button"
                      onClick={() => void deleteNotificationHistoryEntry(entry.id)}
                      aria-label={ru ? "Удалить уведомление" : "Видалити сповіщення"}
                    >
                      <Trash2 size={15} />
                    </button></div>
                  </article>
                );
              })
            ) : (
              <div className="notification-history-empty">
                <Bell size={22} />
                <strong>{ru ? "Здесь пока тихо" : "Тут поки тихо"}</strong>
                <span>
                  {ru
                    ? "Новые уведомления появятся здесь."
                    : "Нові сповіщення з’являться тут."}
                </span>
              </div>
            )}
          </div>

          {entries.length > 0 && (
            <footer>
              <button
                type="button"
                disabled={!unreadCount}
                onClick={() => void markAllNotificationHistoryRead(userId)}
              >
                <CheckCheck size={15} />
                {ru ? "Прочитать всё" : "Прочитати все"}
              </button>
              <button
                className="danger"
                type="button"
                onClick={() => {
                  if (
                    confirm(
                      ru
                        ? "Очистить всю историю уведомлений?"
                        : "Очистити всю історію сповіщень?",
                    )
                  )
                    void clearNotificationHistory(userId);
                }}
              >
                <Trash2 size={15} />
                {ru ? "Очистить" : "Очистити"}
              </button>
            </footer>
          )}
        </Modal>
      )}
    </div>
  );
}
