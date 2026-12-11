import { useLiveQuery } from "dexie-react-hooks";
import { BookOpen, Bookmark, CalendarDays, FileText, LayoutGrid, Search, Sigma, StickyNote, X, UserRound, Users } from "lucide-react";
import { useId, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { db } from "../database/db";
import { subjectName, useTranslation } from "../i18n";
import { clearSearchHistory, rememberSearch } from "../services/searchHistory";
import { homeworkTitle } from "../services/homeworkModel";
import "./SearchHistory.css";
import { searchScore } from "../services/search";
import { useAppStore } from "../store/useAppStore";

type SearchFilter = "all" | "pages" | "books" | "answers" | "lessons" | "teachers" | "homework" | "saved";

const appPages = [
  { id: "home", uk: "Головна", ru: "Главная", aliases: "домой dashboard дашборд сьогодні сегодня", to: "/" },
  { id: "subjects", uk: "Предмети", ru: "Предметы", aliases: "дисципліни дисциплины уроки", to: "/subjects" },
  { id: "books", uk: "Підручники", ru: "Учебники", aliases: "книги бібліотека библиотека pdf", to: "/books" },
  { id: "answers", uk: "Готові відповіді", ru: "Готовые ответы", aliases: "гдз калькулятор конвертер", to: "/answers" },
  { id: "schedule", uk: "Розклад", ru: "Расписание", aliases: "дзвінки звонки календар вчителі учителя однокласники", to: "/schedule" },
  { id: "homework", uk: "Домашні завдання", ru: "Домашние задания", aliases: "дз задачи задания", to: "/homework" },
  { id: "news", uk: "Новини", ru: "Новости", aliases: "оголошення объявления telegram", to: "/news" },
  { id: "favorites", uk: "Збережене", ru: "Сохранённое", aliases: "обране избранное закладки нотатки заметки", to: "/favorites" },
  { id: "achievements", uk: "Досягнення", ru: "Достижения", aliases: "медалі медали серія серия", to: "/achievements" },
  { id: "statistics", uk: "Статистика та історія", ru: "Статистика и история", aliases: "активність активность хронология действия", to: "/statistics" },
  { id: "downloads", uk: "Завантаження", ru: "Загрузки", aliases: "файлы скачивания", to: "/downloads" },
  { id: "support", uk: "Допомога та FAQ", ru: "Помощь и FAQ", aliases: "баг ошибка підтримка поддержка", to: "/settings?section=about&support=1" },
  { id: "settings", uk: "Налаштування", ru: "Настройки", aliases: "профіль профиль тема захист безопасность обновления", to: "/settings" },
];

export function SearchPage({overlay = false, onNavigate}: {overlay?: boolean; onNavigate?: () => void} = {}) {
  const { t, language } = useTranslation();
  const ru = language === "ru";
  const filterMarkerId = useId();
  const userId = useAppStore((state) => state.userId)!;
  const [routeParams, setRouteParams] = useSearchParams();
  const [dialogParams, setDialogParams] = useState(() => new URLSearchParams());
  const params = overlay ? dialogParams : routeParams;
  const setParams = (next: Record<string, string>) => {if (overlay) setDialogParams(new URLSearchParams(next));else setRouteParams(next);};
  const query = params.get("q") ?? "";
  const filter = (["all","pages","books","answers","lessons","teachers","homework","saved"].includes(params.get("type")??"")?params.get("type"):"all") as SearchFilter;
  const [historyError,setHistoryError]=useState("");
  const historyAction=(action:Promise<unknown>)=>{setHistoryError("");void action.catch(reason=>setHistoryError(String(reason)))};
  const data = useLiveQuery(async () => ({
    subjects: (await db.subjects.toArray()).filter(subject=>!subject.userId||subject.userId===userId), books: await db.books.where("userId").equals(userId).toArray(), answers: await db.answers.where("userId").equals(userId).toArray(), lessons: await db.scheduleLessons.where("userId").equals(userId).toArray(), homework: await db.homework.where("userId").equals(userId).toArray(), teachers: await db.teachers.where("userId").equals(userId).toArray(), classmates: await db.classmates.where("userId").equals(userId).toArray(), events: await db.schoolEvents.where("userId").equals(userId).toArray(), news: await db.news.where("userId").equals(userId).toArray(), notes: await db.notes.where("userId").equals(userId).toArray(), bookmarks: await db.bookmarks.where("userId").equals(userId).toArray(), history: await db.history.where("userId").equals(userId).filter((item) => item.type === "search").reverse().sortBy("createdAt"),
  }), [userId]);
  const results = useMemo(() => {
    const ranked = <T,>(items: T[], text: (item: T) => string) => items.map((item) => ({ item, score: searchScore(text(item), query) })).filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score).map((entry) => entry.item);
    if (!query.trim() || !data) return { pages: [], subjects: [], books: [], answers: [], lessons: [], teachers: [], classmates: [], events: [], news: [], homework: [], notes: [], bookmarks: [] };
    return {
      pages: ranked(appPages, (item) => `${item.uk} ${item.ru} ${item.aliases}`),
      subjects: ranked(data.subjects, (item) => `${item.nameUk} ${item.nameRu}`).map((item) => ({ ...item, booksCount: data.books.filter((book) => book.subjectId === item.id).length })),
      books: ranked(data.books, (item) => `${item.titleUk} ${item.titleRu} ${item.author} ${subjectName(data.subjects.find((subject) => subject.id === item.subjectId), language)}`),
      answers: ranked(data.answers, (item) => `${item.exercise} ${item.conditionUk} ${item.conditionRu} ${item.answer} ${item.note}`),
      lessons: ranked(data.lessons, (item) => `${item.teacher} ${item.classroom} ${item.note} ${subjectName(data.subjects.find((subject) => subject.id === item.subjectId), language)}`),
      teachers: ranked(data.teachers, (item) => `${item.fullName} ${item.classroom} ${item.email} ${item.phone} ${item.note} ${item.subjectIds.map((id) => subjectName(data.subjects.find((subject) => subject.id === id), language)).join(" ")}`),
      classmates: ranked(data.classmates, (item) => `${item.fullName} ${item.note}`),
      events: ranked(data.events, (item) => `${item.title} ${item.type} ${item.startDate} ${item.endDate}`),
      news: ranked(data.news, (item) => `${item.title} ${item.body} ${item.authorName}`),
      homework: ranked(data.homework, (item) => `${item.title} ${item.description} ${item.descriptionRu} ${item.exercise} ${item.personalNote} ${subjectName(data.subjects.find((subject) => subject.id === item.subjectId), language)}`),
      notes: ranked(data.notes, (item) => item.text), bookmarks: ranked(data.bookmarks, (item) => item.title),
    };
  }, [data, language, query]);
  const totals: Record<SearchFilter, number> = { all: Object.values(results).reduce((sum, items) => sum + items.length, 0), pages: results.pages.length, books: results.books.length + results.subjects.length, answers: results.answers.length, lessons: results.lessons.length + results.events.length, teachers: results.teachers.length + results.classmates.length, homework: results.homework.length, saved: results.notes.length + results.bookmarks.length + results.news.length };
  const visible = (type: SearchFilter) => filter === "all" || filter === type;
  const submit = async (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const value = String(new FormData(event.currentTarget).get("query")).trim(); if (!value) return; setParams(filter === "all" ? { q: value } : { q: value, type: filter }); historyAction(rememberSearch(userId,value)); };
  const filters: Array<[SearchFilter, string]> = [["all", ru ? "Всё" : "Усе"], ["pages", ru ? "Разделы" : "Розділи"], ["books", t("nav.books")], ["answers", t("nav.answers")], ["lessons", ru ? "Уроки" : "Уроки"], ["teachers", ru ? "Учителя" : "Учителі"], ["homework", t("nav.homework")], ["saved", ru ? "Заметки и закладки" : "Нотатки й закладки"]];
  return <div className={`smart-search-page${overlay ? ' smart-search-overlay' : ''}`} onClick={event => {if (overlay && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && (event.target as HTMLElement).closest('a[href]')) {if(query.trim())historyAction(rememberSearch(userId,query));onNavigate?.();}}}>{!overlay && <PageHeader title={t("search.title")} subtitle={ru ? "Ищет по книгам, заданиям, учителям, кабинетам и заметкам — даже при неправильной раскладке" : "Шукає у книжках, завданнях, учителях, кабінетах і нотатках — навіть за неправильної розкладки"} />}<form className="search-page-form enhanced" onSubmit={submit}><Search size={21} /><input name="query" aria-label={t("search.title")} maxLength={240} defaultValue={overlay ? undefined : query} value={overlay ? query : undefined} key={overlay ? 'dialog-query' : query} onChange={overlay ? event => setParams({q:event.target.value,type:filter}) : undefined} placeholder={t("search.placeholder")} autoFocus={!overlay} /><button className="primary-button">{t("common.search")}</button></form>
    {query && <div className="search-filter-row">
      {filters.map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id}
        className={filter === id ? "active" : ""}
        onClick={() => setParams(id === "all" ? { q: query } : { q: query, type: id })}>
        {label}<span>{totals[id]}</span>
        {filter === id && <motion.i className="search-filter-marker" aria-hidden="true"
          layoutId={filterMarkerId} transition={{duration:.18, ease:[.22,1,.36,1]}} />}
      </button>)}
    </div>}
    {historyError&&<p role="alert">{historyError}</p>}
    {!query && <section className="search-history-panel"><header><h2>{t("search.recent")}</h2>{!!data?.history.length&&<button type="button" onClick={()=>{if(confirm(ru?'Очистить историю поиска этого профиля?':'Очистити історію пошуку цього профілю?'))historyAction(clearSearchHistory(userId))}}>{ru?'Очистить историю':'Очистити історію'}</button>}</header>{data?.history.length?<ul>{data.history.slice(0,20).map(item=><li key={item.id}><button onClick={()=>{setParams({q:item.title});historyAction(rememberSearch(userId,item.title))}}><Search size={15}/>{item.title}</button><button className="icon-button" aria-label={(ru?'Удалить запрос: ':'Видалити запит: ')+item.title} onClick={()=>historyAction(clearSearchHistory(userId,item.id))}><X size={16}/></button></li>)}</ul>:<p>{ru?'Здесь появятся последние запросы этого профиля. Они хранятся на устройстве.':'Тут з’являться останні запити цього профілю. Вони зберігаються на пристрої.'}</p>}</section>}
    {query && !data && <p role="status">{t('common.loading')}</p>}
    {query && data && totals[filter] === 0 && <EmptyState title={t("search.noResults")} detail={ru ? "Проверь название, фильтр или попробуй более короткий запрос." : "Перевір назву, фільтр або спробуй коротший запит."} />}
    {totals.all > 0 && <div className="search-groups enhanced-groups">
      {visible("pages") && <SearchGroup title={ru ? "Разделы Studelyx" : "Розділи Studelyx"} icon={<LayoutGrid size={17} />} items={results.pages.map((item) => ({ id: item.id, title: ru ? item.ru : item.uk, detail: ru ? "Раздел приложения" : "Розділ застосунку", to: item.to }))} />}
      {visible("books") && <><SearchGroup title={t("nav.subjects")} icon={<FileText size={17} />} items={results.subjects.map((item) => ({ id: item.id, title: subjectName(item, language), detail: `${item.booksCount} ${t("subjects.books")}`, to: `/subjects?subject=${encodeURIComponent(item.id)}` }))} /><SearchGroup title={t("nav.books")} icon={<BookOpen size={17} />} items={results.books.map((item) => ({ id: item.id, title: language === "ru" ? item.titleRu : item.titleUk, detail: item.author, to: `/books/${item.id}` }))} /></>}
      {visible("answers") && <SearchGroup title={t("nav.answers")} icon={<Sigma size={17} />} items={results.answers.map((item) => ({ id: item.id, title: `${t("answers.exercise")} ${item.exercise}`, detail: subjectName(data?.subjects.find((subject) => subject.id === item.subjectId), language), to: `/answers?answer=${item.id}` }))} />}
      {visible("teachers") && <><SearchGroup title={ru ? "Учителя" : "Учителі"} icon={<UserRound size={17} />} items={results.teachers.map((item) => ({ id: item.id, title: item.fullName, detail: `${item.subjectIds.map((id) => subjectName(data?.subjects.find((subject) => subject.id === id), language)).join(", ")}${item.classroom ? ` · каб. ${item.classroom}` : ""}`, to: `/schedule?tab=classmates&directory=teachers&teacher=${item.id}` }))} /><SearchGroup title={ru ? "Одноклассники" : "Однокласники"} icon={<Users size={17} />} items={results.classmates.map((item) => ({ id: item.id, title: item.fullName, detail: item.note || (ru ? "Одноклассник" : "Однокласник"), to: "/schedule?tab=classmates" }))} /></>}
      {visible("lessons") && <SearchGroup title={t("search.lessons")} icon={<CalendarDays size={17} />} items={results.lessons.map((item) => ({ id: item.id, title: subjectName(data?.subjects.find((subject) => subject.id === item.subjectId), language), detail: `${item.teacher}${item.classroom ? ` · ${t("schedule.classroom")} ${item.classroom}` : ""}`, to: "/schedule" }))} />}
      {visible("lessons") && <SearchGroup title={ru ? "События и каникулы" : "Події та канікули"} icon={<CalendarDays size={17} />} items={results.events.map((item) => ({ id: item.id, title: item.title, detail: `${item.startDate} — ${item.endDate}`, to: "/schedule?tab=calendar" }))} />}
      {visible("homework") && <SearchGroup title={t("nav.homework")} icon={<FileText size={17} />} items={results.homework.map((item) => ({ id: item.id, title: homeworkTitle(item,language), detail: `${subjectName(data?.subjects.find((subject) => subject.id === item.subjectId), language)} · ${item.dueDate}`, to: `/homework?task=${encodeURIComponent(item.id)}` }))} />}
      {visible("saved") && <><SearchGroup title={ru ? "Заметки" : "Нотатки"} icon={<StickyNote size={17} />} items={results.notes.map((item) => ({ id: item.id, title: item.text.slice(0, 90), detail: ru ? "Сохранённая заметка" : "Збережена нотатка", to: "/favorites" }))} /><SearchGroup title={ru ? "Закладки" : "Закладки"} icon={<Bookmark size={17} />} items={results.bookmarks.map((item) => ({ id: item.id, title: item.title, detail: `${ru ? "Страница" : "Сторінка"} ${item.page}`, to: `/books/${item.bookId}` }))} /><SearchGroup title={ru ? "Новости" : "Новини"} icon={<FileText size={17} />} items={results.news.map((item) => ({ id: item.id, title: item.title, detail: item.authorName, to: "/news" }))} /></>}
    </div>}
  </div>;
}

function SearchGroup({ title, icon, items }: { title: string; icon: ReactNode; items: Array<{ id: string; title: string; detail: string; to: string }> }) { if (!items.length) return null; return <section className="search-group card"><header><span>{icon}</span><h2>{title}</h2><small>{items.length}</small></header><div>{items.slice(0, 12).map((item) => <Link to={item.to} key={item.id}><strong>{item.title}</strong><span>{item.detail}</span></Link>)}</div></section>; }
