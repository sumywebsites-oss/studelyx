import { moveToTrash } from "../services/trash";
import { useLiveQuery } from "dexie-react-hooks";
import { BookOpen, Bookmark, Check, ChevronDown, ChevronRight, FileText, Heart, StickyNote, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { db } from "../database/db";
import { useTranslation } from "../i18n";
import { bookCoverSource } from "../services/bookCovers";
import { useAppStore } from "../store/useAppStore";

export function FavoritesPage() {
  const { t, language } = useTranslation();
  const userId = useAppStore((state) => state.userId)!;
  const [tab, setTab] = useState<"favorites" | "saved">("favorites");
  const [removing, setRemoving] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [openBook, setOpenBook] = useState("");
  const [openBookmark, setOpenBookmark] = useState("");
  const data = useLiveQuery(async () => ({
    favorites: await db.favorites.where("userId").equals(userId).reverse().sortBy("createdAt"),
    bookmarks: await db.bookmarks.where("userId").equals(userId).reverse().sortBy("createdAt"),
    notes: await db.notes.where("userId").equals(userId).reverse().sortBy("updatedAt"),
    books: await db.books.where("userId").equals(userId).toArray(),
  }), [userId]);
  const ru = language === "ru";
  const copy = ru
    ? { subtitle: "Избранные материалы, закладки и заметки в одном месте", favorites: "Избранное", saved: "Сохранённое", bookmark: "Закладка", note: "Заметка", page: "Страница", openPage: "Открыть страницу", noPageNote: "К этой странице заметка ещё не добавлена", removed: "Удалено из сохранённого", emptySaved: "Здесь появятся закладки и заметки" }
    : { subtitle: "Обрані матеріали, закладки й нотатки в одному місці", favorites: "Обране", saved: "Збережене", bookmark: "Закладка", note: "Нотатка", page: "Сторінка", openPage: "Відкрити сторінку", noPageNote: "До цієї сторінки нотатку ще не додано", removed: "Видалено зі збереженого", emptySaved: "Тут з’являться закладки й нотатки" };
  const to = (type: string, id: string) => type === "book" ? `/books/${id}` : type === "answer" ? `/answers?answer=${id}` : type === "homework" ? "/homework" : "/favorites";
  const favoriteIcon = (type: string) => type === "book" ? <BookOpen size={19} /> : type === "answer" ? <FileText size={19} /> : <StickyNote size={19} />;
  const removeLater = (key: string, action: () => Promise<unknown>, text: string) => {
    setRemoving((current) => [...current, key]);
    window.setTimeout(async () => {
      try { await action(); setMessage(text); }
      catch { setMessage(ru ? 'Не удалось удалить запись.' : 'Не вдалося видалити запис.'); }
      finally { setRemoving(current => current.filter(id => id !== key)); }
      window.setTimeout(() => setMessage(""), 1600);
    }, 210);
  };
  const savedCount = (data?.bookmarks.length ?? 0) + (data?.notes.length ?? 0);
  const savedBooks = (data?.books ?? []).map((book) => ({
    book,
    bookmarks: (data?.bookmarks ?? []).filter((item) => item.bookId === book.id).sort((a, b) => a.page - b.page),
    notes: (data?.notes ?? []).filter((item) => item.entityType === "book" && (item.entityId === book.id || item.entityId.startsWith(`${book.id}:page:`))),
  })).filter((group) => group.bookmarks.length || group.notes.length);
  const looseNotes = (data?.notes ?? []).filter((item) => item.entityType !== "book" || !data?.books.some((book) => item.entityId === book.id || item.entityId.startsWith(`${book.id}:page:`)));
  return <div>
    {message && <div className="toast-message"><Check size={16} />{message}</div>}
    <PageHeader title={t("favorites.title")} subtitle={copy.subtitle} />
    <div className="segmented compact-tabs favorites-tabs" role="tablist">
      <button className={tab === "favorites" ? "active" : ""} onClick={() => setTab("favorites")}><Heart size={15} />{copy.favorites}<span>{data?.favorites.length ?? 0}</span></button>
      <button className={tab === "saved" ? "active" : ""} onClick={() => setTab("saved")}><Bookmark size={15} />{copy.saved}<span>{savedCount}</span></button>
    </div>
    {tab === "favorites" && <>
      <div className="favorite-grid">{data?.favorites.map((item) => <article className={`favorite-card card ${removing.includes(item.id) ? "removing" : ""}`} key={item.id}>
        <Link to={to(item.entityType, item.entityId)}><span className="favorite-icon">{favoriteIcon(item.entityType)}</span><div><span className="favorite-state"><Heart size={11} fill="currentColor" />{copy.favorites}</span><small>{item.entityType}</small><h2>{ru ? item.titleRu ?? item.title : item.title}</h2><p>{ru ? item.subtitleRu ?? item.subtitle : item.subtitle}</p><time>{formatDate(item.createdAt, language)}</time></div></Link>
        <button className="icon-button" onClick={() => removeLater(item.id, () => moveToTrash(userId, "favorites", [item.id], item.title, language), ru ? "Удалено из избранного" : "Видалено з обраного")} title={t("favorites.remove")}><Trash2 size={15} /></button>
      </article>)}</div>
      {data?.favorites.length === 0 && <EmptyState title={t("common.noData")} detail={copy.subtitle} action={<Link className="primary-button" to="/books"><Heart size={16} />{t("nav.books")}</Link>} />}
    </>}
    {tab === "saved" && <>
      <div className="saved-book-groups">
        {savedBooks.map(({ book, bookmarks, notes }) => { const expanded = openBook === book.id; const cover = bookCoverSource(book); return <article className={`saved-book-group card${expanded ? " expanded" : ""}`} key={book.id}>
          <button className="saved-book-summary" onClick={() => setOpenBook(expanded ? "" : book.id)} aria-expanded={expanded}>
            <span className={`saved-book-cover${cover ? " has-image" : ""}`}>{cover ? <img src={cover} alt="" /> : <BookOpen size={22} />}</span>
            <div><small>{ru ? "Сохранённая книга" : "Збережена книжка"}</small><h2>{ru ? book.titleRu : book.titleUk}</h2><p>{bookmarks.length} {ru ? "закладок" : "закладок"}{notes.length ? ` · ${notes.length} ${ru ? "заметок" : "нотаток"}` : ""}</p></div>
            {expanded ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
          </button>
          {expanded && <div className="saved-book-items">
            {bookmarks.map((item) => {
              const pageNote = notes.find((note) => note.entityId === `${book.id}:page:${item.page}`);
              const bookmarkExpanded = openBookmark === item.id;
              return <div className={`saved-book-item bookmark${bookmarkExpanded ? " expanded" : ""}${removing.includes(item.id) ? " removing" : ""}`} key={item.id}>
                <button type="button" className="saved-bookmark-summary" onClick={() => setOpenBookmark(bookmarkExpanded ? "" : item.id)} aria-expanded={bookmarkExpanded}>
                  <Bookmark size={16} fill="currentColor" /><div><strong>{copy.page} {item.page}</strong><small>{pageNote ? `${copy.note} · ${formatDate(pageNote.updatedAt, language)}` : formatDate(item.createdAt, language)}</small></div>{bookmarkExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </button>
                <button className="icon-button" onClick={() => removeLater(item.id, () => moveToTrash(userId, "bookmarks", [item.id], item.title, language), copy.removed)} aria-label={copy.removed}><Trash2 size={14} /></button>
                {bookmarkExpanded && <div className={`saved-bookmark-note${pageNote ? " has-note" : ""}`}>
                  <div><StickyNote size={16} /><p>{pageNote?.text || copy.noPageNote}</p></div>
                  <Link className="secondary-button" to={`/books/${book.id}?page=${item.page}`}><BookOpen size={14} />{copy.openPage}</Link>
                </div>}
              </div>;
            })}
            {notes.filter((item) => item.entityId === book.id || (!bookmarks.some((bookmark) => item.entityId === `${book.id}:page:${bookmark.page}`) && item.entityId.startsWith(`${book.id}:page:`))).map((item) => {
              const pageMatch = item.entityId.match(/:page:(\d+)$/);
              const page = pageMatch ? Number(pageMatch[1]) : undefined;
              return <div className={`saved-book-item note${removing.includes(item.id) ? " removing" : ""}`} key={item.id}><Link to={`/books/${book.id}${page ? `?page=${page}` : ""}`}><StickyNote size={16} /><div><strong>{item.text.slice(0, 90)}</strong><small>{page ? `${copy.page} ${page} · ` : ""}{formatDate(item.updatedAt, language)}</small></div></Link><button className="icon-button" onClick={() => removeLater(item.id, () => moveToTrash(userId, "notes", [item.id], item.text.slice(0, 70), language), copy.removed)}><Trash2 size={14} /></button></div>;
            })}
          </div>}
        </article>; })}
        {looseNotes.map((item) => <article className={`favorite-card saved-card card ${removing.includes(item.id) ? "removing" : ""}`} key={item.id}><Link to="/favorites"><span className="favorite-icon note"><StickyNote size={19} /></span><div><span className="favorite-state note"><StickyNote size={11} />{copy.note}</span><h2>{item.text.slice(0, 70)}</h2><time>{formatDate(item.updatedAt, language)}</time></div></Link><button className="icon-button" onClick={() => removeLater(item.id, () => moveToTrash(userId, "notes", [item.id], item.text.slice(0, 70), language), copy.removed)}><Trash2 size={15} /></button></article>)}
      </div>
      {savedCount === 0 && <EmptyState title={t("common.noData")} detail={copy.emptySaved} action={<Link className="primary-button" to="/books"><Bookmark size={16} />{t("nav.books")}</Link>} />}
    </>}
  </div>;
}

function formatDate(value: string, language: string) {
  return new Intl.DateTimeFormat(language === "uk" ? "uk-UA" : language === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "long" }).format(new Date(value));
}
