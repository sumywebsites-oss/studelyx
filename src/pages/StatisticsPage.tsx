import "../components/ActivityChart.css";
import { FocusStatistics } from "../components/FocusStatistics";
import { LessonDelayStatistics } from "../components/LessonDelayStatistics";
import { LessonReviewStatistics } from "../components/LessonReviewStatistics";
import { homeworkCompleted } from "../services/homeworkOverview";
import { localDateKey } from "../services/schedule";
import { moveToTrash } from "../services/trash";
import { useLiveQuery } from "dexie-react-hooks";
import { Award, BookOpen, Bookmark, CalendarCheck2, CheckCircle2, ChevronLeft, ChevronRight, Clock3, FileText, Flame, GraduationCap, History, LogIn, MousePointerClick, Search, Settings2, Sigma, Star, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { db } from "../database/db";
import { subjectName, useTranslation } from "../i18n";
import { completedSchoolYearRange, gradeKindLabel, weightedGradeAverage } from "../services/grades";
import { useAppStore } from "../store/useAppStore";

const dayKey = localDateKey;
const HISTORY_PAGE_SIZE = 12;
const GRADE_SUBJECT_PAGE_SIZE = 6;

function paginationItems(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((page) => page > 0 && page <= total).sort((a, b) => a - b);
  const result: Array<number | "ellipsis"> = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) result.push("ellipsis");
    result.push(page);
  });
  return result;
}

export function StatisticsPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { language } = useTranslation();
  const ru = language === "ru";
  const userId = useAppStore((state) => state.userId)!;
  const [activeDay, setActiveDay] = useState<string>();
  const [period, setPeriod] = useState<7 | 30 | 0>(30);
  const [historyQuery, setHistoryQuery] = useState("");
  const [historyType, setHistoryType] = useState("all");
  const [historyPage, setHistoryPage] = useState(1);
  const [activeView, setActiveView] = useState<"overview" | "grades" | "history" | "focus" | "lessons">("overview");
  const [gradePage, setGradePage] = useState(1);
  const data = useLiveQuery(async () => ({
    subjects: await db.subjects.toArray(), books: await db.books.where("userId").equals(userId).toArray(),
    answers: await db.answers.where("userId").equals(userId).toArray(), homework: await db.homework.where("userId").equals(userId).toArray(),
    bookmarks: await db.bookmarks.where("userId").equals(userId).toArray(), history: await db.history.where("userId").equals(userId).toArray(),
    grades: await db.grades.where("userId").equals(userId).toArray(),
  }), [userId]);
  const stats = useMemo(() => {
    if (!data) return null;
    const since = period ? Date.now() - period * 86_400_000 : 0;
    const history = data.history.filter((item) => new Date(item.createdAt).getTime() >= since);
    const done = data.homework.filter(homeworkCompleted).length;
    const activeDays = new Set(history.map((item) => dayKey(new Date(item.createdAt)))).size;
    const averageProgress = data.books.length ? Math.round(data.books.reduce((sum, item) => sum + (item.progress || 0), 0) / data.books.length) : 0;
    const days = Array.from({ length: 14 }, (_, index) => { const date = new Date(); date.setHours(12, 0, 0, 0); date.setDate(date.getDate() - (13 - index)); const key = dayKey(date); return { key, label: new Intl.DateTimeFormat(ru ? "ru-RU" : "uk-UA", { weekday: "short" }).format(date).slice(0, 2), value: data.history.filter((item) => dayKey(new Date(item.createdAt)) === key).length }; });
    const subjectActivity = data.subjects.map((subject) => ({ id: subject.id, name: subjectName(subject, language), color: subject.color, value: data.books.filter((book) => book.subjectId === subject.id && book.lastOpenedAt && new Date(book.lastOpenedAt).getTime() >= since).length + data.answers.filter((answer) => answer.subjectId === subject.id && answer.viewedAt && new Date(answer.viewedAt).getTime() >= since).length + data.homework.filter((homework) => homework.subjectId === subject.id && (homework.status === "done" || homework.status === "progress")).length })).filter((item) => item.value > 0).sort((a, b) => b.value - a.value).slice(0, 6);
    return { history, done, activeDays, averageProgress, days, subjectActivity, completion: data.homework.length ? Math.round(done / data.homework.length * 100) : 0 };
  }, [data, language, period, ru]);
  const maxDay = Math.max(1, ...(stats?.days.map((item) => item.value) ?? [1]));
  const gradeStats = useMemo(() => {
    if (!data) return null;
    const bySubject = data.subjects.map((subject) => {
      const grades = data.grades.filter((entry) => entry.subjectId === subject.id);
      return { subject, grades, average: weightedGradeAverage(grades) };
    }).filter((item) => item.grades.length).sort((a, b) => b.average - a.average);
    const range = completedSchoolYearRange();
    const completedGrades = data.grades.filter((entry) => entry.date >= range.start && entry.date <= range.end);
    return {
      bySubject,
      average: weightedGradeAverage(data.grades),
      best: bySubject[0],
      range,
      completedGrades,
      completedAverage: weightedGradeAverage(completedGrades),
    };
  }, [data]);
  const gradePageCount = Math.max(1, Math.ceil((gradeStats?.bySubject.length ?? 0) / GRADE_SUBJECT_PAGE_SIZE));
  const pagedGradeSubjects = gradeStats?.bySubject.slice((gradePage - 1) * GRADE_SUBJECT_PAGE_SIZE, gradePage * GRADE_SUBJECT_PAGE_SIZE) ?? [];
  useEffect(() => {
    if (gradePage > gradePageCount) setGradePage(gradePageCount);
  }, [gradePage, gradePageCount]);
  const historyItems = useMemo(() => [...(data?.history ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [data?.history]);
  const filteredHistoryItems = useMemo(() => {
    const query = historyQuery.trim().toLocaleLowerCase();
    return historyItems.filter((item) => {
      if (historyType !== "all" && item.type !== historyType) return false;
      if (!query) return true;
      return [item.title, item.titleRu, item.detail, item.detailRu, item.type].some((part) => part?.toLocaleLowerCase().includes(query));
    });
  }, [historyItems, historyQuery, historyType]);
  const historyPageCount = Math.max(1, Math.ceil(filteredHistoryItems.length / HISTORY_PAGE_SIZE));
  const pagedHistoryItems = useMemo(() => filteredHistoryItems.slice((historyPage - 1) * HISTORY_PAGE_SIZE, historyPage * HISTORY_PAGE_SIZE), [filteredHistoryItems, historyPage]);
  const historyGroups = useMemo(() => pagedHistoryItems.reduce<Record<string, typeof pagedHistoryItems>>((groups, item) => {
    const date = item.createdAt.slice(0, 10);
    (groups[date] ??= []).push(item);
    return groups;
  }, {}), [pagedHistoryItems]);
  useEffect(() => setHistoryPage(1), [historyQuery, historyType]);
  useEffect(() => { if (historyPage > historyPageCount) setHistoryPage(historyPageCount); }, [historyPage, historyPageCount]);
  const clearHistory = async () => {
    if (confirm(ru ? "Очистить всю историю действий?" : "Очистити всю історію дій?")) await moveToTrash(userId, "history", await db.history.where("userId").equals(userId).primaryKeys(), ru ? "История действий" : "Історія дій", language);
  };
  const historyIcon = (type: string) => type === "search" ? <Search size={17} /> : type === "answer" ? <FileText size={17} /> : type === "bookmark" ? <Bookmark size={17} /> : type === "unlock" ? <LogIn size={17} /> : type === "navigation" ? <MousePointerClick size={17} /> : type === "settings" ? <Settings2 size={17} /> : <BookOpen size={17} />;
  const periodControl = <div className="segmented stats-period"><button className={period === 7 ? "active" : ""} onClick={() => setPeriod(7)}>7 {ru ? "дней" : "днів"}</button><button className={period === 30 ? "active" : ""} onClick={() => setPeriod(30)}>30 {ru ? "дней" : "днів"}</button><button className={period === 0 ? "active" : ""} onClick={() => setPeriod(0)}>{ru ? "Всё время" : "Увесь час"}</button></div>;
  return <div className={`statistics-page${embedded ? " is-embedded" : ""}`}>{embedded ? <div className="embedded-section-head"><div><h2>{ru ? "Расширенная статистика" : "Розширена статистика"}</h2><p>{ru ? "Учебная активность, оценки и история" : "Навчальна активність, оцінки та історія"}</p></div>{activeView === "overview" && periodControl}</div> : <PageHeader title={ru ? "Расширенная статистика" : "Розширена статистика"} subtitle={ru ? "Учебная активность, оценки и история в одном месте" : "Навчальна активність, оцінки та історія в одному місці"} actions={activeView === "overview" ? periodControl : undefined} />}
    <nav className="statistics-view-tabs"><button className={activeView === "focus" ? "active" : ""} onClick={() => setActiveView("focus")}><Clock3 size={16} />Focus Mode</button><button className={activeView === "overview" ? "active" : ""} onClick={() => setActiveView("overview")}><Sigma size={16} />{ru ? "Обзор" : "Огляд"}</button><button className={activeView === "grades" ? "active" : ""} onClick={() => setActiveView("grades")}><GraduationCap size={16} />{ru ? "Оценки" : "Оцінки"}</button><button className={activeView === "history" ? "active" : ""} onClick={() => setActiveView("history")}><History size={16} />{ru ? "История" : "Історія"}</button><button type="button" className={activeView==='lessons'?'active':''} onClick={()=>setActiveView('lessons')}><Clock3 size={16}/>{ru?'Время уроков':'Час уроків'}</button></nav>
    {activeView === "lessons" && <><LessonDelayStatistics userId={userId}/><LessonReviewStatistics userId={userId} language={language}/></>}
    {activeView === "focus" && <FocusStatistics userId={userId}/>}
    {activeView === "overview" && <>
    <section className="stats-kpis">
      <Stat icon={<Clock3 />} label={ru ? "Активных дней" : "Активних днів"} value={stats?.activeDays ?? 0} detail={ru ? "с действиями в Studelyx" : "з діями у Studelyx"} />
      <Stat icon={<CheckCircle2 />} label={ru ? "Заданий выполнено" : "Завдань виконано"} value={stats?.done ?? 0} detail={`${stats?.completion ?? 0}% ${ru ? "от всех заданий" : "від усіх завдань"}`} />
      <Stat icon={<BookOpen />} label={ru ? "Средний прогресс книг" : "Середній прогрес книжок"} value={`${stats?.averageProgress ?? 0}%`} detail={`${data?.books.length ?? 0} ${ru ? "учебников" : "підручників"}`} />
      <Stat icon={<Bookmark />} label={ru ? "Сохранено страниц" : "Збережено сторінок"} value={data?.bookmarks.length ?? 0} detail={ru ? "закладок в библиотеке" : "закладок у бібліотеці"} />
    </section>
    <section className="stats-grid"><article className="card stats-activity"><header><div><span className="eyebrow"><Clock3 size={14} />{ru ? "АКТИВНОСТЬ" : "АКТИВНІСТЬ"}</span><h2>{ru ? "Последние 14 дней" : "Останні 14 днів"}</h2></div><strong>{stats?.days.reduce((sum,day)=>sum+day.value,0) ?? 0}<small>{ru ? "действий" : "дій"}</small></strong></header><div className="activity-bars" aria-label={ru ? "Активность по дням" : "Активність за днями"}>{stats?.days.map((item) => {
      const dateLabel = new Date(item.key + 'T12:00:00').toLocaleDateString(ru ? 'ru-RU' : 'uk-UA', { day:'numeric', month:'long', year:'numeric' })
      const label = dateLabel + ' · ' + item.value + (ru ? ' действий' : ' дій')
      return <button type="button" className="activity-bar" key={item.key} aria-label={label} onMouseEnter={() => setActiveDay(item.key)} onMouseLeave={() => setActiveDay(undefined)} onFocus={() => setActiveDay(item.key)} onBlur={() => setActiveDay(undefined)} onClick={() => setActiveDay(item.key)} onKeyDown={e => { if(e.key === 'Escape') setActiveDay(undefined) }}>
        <i aria-hidden="true" style={{ height: `${Math.max(7,item.value/maxDay*100)}%`, opacity:item.value?1:.25 }}/><span>{item.label}</span>
        {activeDay === item.key && <span role="tooltip" className="activity-tooltip"><strong>{dateLabel}</strong><b>{item.value} {ru?'действий':'дій'}</b>{item.value===0&&<small>{ru?'Нет записанных действий':'Немає записаних дій'}</small>}</span>}
      </button>
    })}</div></article>
      <article className="card stats-subjects"><header><span className="eyebrow"><Sigma size={14} />{ru ? "ПРЕДМЕТЫ" : "ПРЕДМЕТИ"}</span><h2>{ru ? "Где ты активнее всего" : "Де ти найактивніший"}</h2></header>{stats?.subjectActivity.length ? <div>{stats.subjectActivity.map((item) => <div key={item.id}><span style={{ background: item.color }} /><strong>{item.name}</strong><i><b style={{ width: `${item.value / Math.max(1, stats.subjectActivity[0]?.value ?? 1) * 100}%`, background: item.color }} /></i><small>{item.value}</small></div>)}</div> : <p className="stats-empty">{ru ? "Начни открывать книги и выполнять задания — здесь появится сравнение." : "Почни відкривати книжки й виконувати завдання — тут з'явиться порівняння."}</p>}</article>
      <article className="card stats-progress"><header><span className="eyebrow"><CalendarCheck2 size={14} />{ru ? "ПРОГРЕСС" : "ПРОГРЕС"}</span><h2>{ru ? "Учебный баланс" : "Навчальний баланс"}</h2></header><div className="stats-ring" style={{ "--progress": `${stats?.completion ?? 0}%` } as CSSProperties}><strong>{stats?.completion ?? 0}%</strong><span>{ru ? "домашних заданий готово" : "домашніх завдань готово"}</span></div><div className="stats-mini-row"><span><Flame size={16} />{stats?.activeDays ?? 0} {ru ? "активных дней" : "активних днів"}</span><span><Sigma size={16} />{data?.answers.length ?? 0} {ru ? "ответов" : "відповідей"}</span></div></article></section>
    </>}
    {activeView === "grades" && <section className="statistics-grades">
      <div className="grade-stat-kpis"><Stat icon={<GraduationCap />} label={ru ? "Средний балл" : "Середній бал"} value={gradeStats?.average ? gradeStats.average.toFixed(2) : "—"} detail={`${data?.grades.length ?? 0} ${ru ? "оценок с учётом важности" : "оцінок з урахуванням важливості"}`} /><Stat icon={<Star />} label={ru ? "Лучший предмет" : "Найкращий предмет"} value={gradeStats?.best ? gradeStats.best.average.toFixed(1) : "—"} detail={gradeStats?.best ? subjectName(gradeStats.best.subject, language) : (ru ? "Пока нет данных" : "Поки немає даних")} /><Stat icon={<Award />} label={ru ? "Итоги года" : "Підсумки року"} value={gradeStats?.completedGrades.length ? gradeStats.completedAverage.toFixed(2) : "—"} detail={`${gradeStats?.range.label ?? ""} · ${gradeStats?.completedGrades.length ?? 0} ${ru ? "оценок" : "оцінок"}`} /></div>
      {pagedGradeSubjects.length > 0 ? <div className="grade-subject-grid">{pagedGradeSubjects.map(({ subject, grades, average }) => <article className={`card grade-subject-card${grades.length >= 3 && average >= 10 ? " is-strong" : ""}`} key={subject.id}><header><span style={{ color: subject.color, background: `color-mix(in srgb, ${subject.color} 15%, transparent)` }}><BookOpen size={19} /></span><div><h3>{subjectName(subject, language)}</h3><p>{grades.length} {ru ? "оценок" : "оцінок"}</p></div><strong>{average.toFixed(2)}</strong></header><div className="grade-score-track"><i style={{ width: `${Math.min(100, average / 12 * 100)}%`, background: subject.color }} /></div>{grades.length >= 3 && average >= 10 && <div className="grade-strong-note"><Star size={14} />{ru ? "Стабильно высокий результат" : "Стабільно високий результат"}</div>}<div className="grade-kind-summary">{Object.entries(grades.reduce<Record<string, number>>((result, entry) => { const key = entry.kind ?? "regular"; result[key] = (result[key] ?? 0) + 1; return result; }, {})).slice(0, 3).map(([kind, count]) => <span key={kind}>{gradeKindLabel(kind as import("../types").GradeKind, language)} · {count}</span>)}</div></article>)}</div> : <EmptyState title={ru ? "Оценок пока нет" : "Оцінок поки немає"} detail={ru ? "Добавляй оценки в карточках предметов — здесь появится статистика." : "Додавай оцінки в картках предметів — тут з’явиться статистика."} />}
      {gradePageCount > 1 && <nav className="history-pagination"><button disabled={gradePage === 1} onClick={() => setGradePage((page) => Math.max(1, page - 1))}><ChevronLeft size={16} /></button>{paginationItems(gradePage, gradePageCount).map((item, index) => item === "ellipsis" ? <span key={`grade-ellipsis-${index}`}>…</span> : <button className={gradePage === item ? "active" : ""} onClick={() => setGradePage(item)} key={item}>{item}</button>)}<button disabled={gradePage === gradePageCount} onClick={() => setGradePage((page) => Math.min(gradePageCount, page + 1))}><ChevronRight size={16} /></button></nav>}
      <article className="card school-year-summary"><header><span><Award size={20} /></span><div><small>{ru ? "ПОСЛЕ 31 МАЯ" : "ПІСЛЯ 31 ТРАВНЯ"}</small><h2>{ru ? "Итоги учебного года" : "Підсумки навчального року"} · {gradeStats?.range.label}</h2></div></header>{gradeStats?.completedGrades.length ? <div><strong>{gradeStats.completedAverage.toFixed(2)}</strong><p>{ru ? "Средний итоговый балл с учётом важности контрольных, семестровых и годовых работ." : "Середній підсумковий бал з урахуванням важливості контрольних, семестрових і річних робіт."}</p></div> : <p>{ru ? "За завершённый учебный год оценок пока нет. Итоги появятся автоматически, когда будут данные." : "За завершений навчальний рік оцінок поки немає. Підсумки з’являться автоматично, коли будуть дані."}</p>}</article>
    </section>}
    {activeView === "history" && <section className="card statistics-history" id="history">
      <header><div className="statistics-history-heading"><span className="statistics-history-icon"><History size={20} /></span><div><span className="eyebrow">{ru ? "ИСТОРИЯ" : "ІСТОРІЯ"}</span><h2>{ru ? "Последние действия" : "Останні дії"}</h2><p>{ru ? "Открытия, поиски и сохранения в одном месте" : "Відкриття, пошуки та збереження в одному місці"}</p></div></div>{historyItems.length > 0 && <button className="secondary-button danger-soft" onClick={clearHistory}><Trash2 size={16} />{ru ? "Очистить" : "Очистити"}</button>}</header>
      {historyItems.length > 0 && <div className="statistics-history-toolbar"><label><Search size={15} /><input value={historyQuery} onChange={(event) => setHistoryQuery(event.target.value)} placeholder={ru ? "Найти действие" : "Знайти дію"} /></label><select value={historyType} onChange={(event) => setHistoryType(event.target.value)} aria-label={ru ? "Тип действия" : "Тип дії"}><option value="all">{ru ? "Все действия" : "Усі дії"}</option><option value="navigation">{ru ? "Переходы" : "Переходи"}</option><option value="unlock">{ru ? "Разблокировки" : "Розблокування"}</option><option value="book">{ru ? "Учебники" : "Підручники"}</option><option value="page">{ru ? "Страницы" : "Сторінки"}</option><option value="search">{ru ? "Поиск" : "Пошук"}</option><option value="answer">{ru ? "Ответы" : "Відповіді"}</option><option value="bookmark">{ru ? "Закладки" : "Закладки"}</option></select><span>{filteredHistoryItems.length} {ru ? "действий" : "дій"}</span></div>}
      <div className="statistics-history-content">{Object.entries(historyGroups).map(([date, entries]) => <section className="history-group" key={date}><h3>{new Intl.DateTimeFormat(ru ? "ru-RU" : "uk-UA", { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${date}T12:00:00`))}</h3><div className="history-list chronology-list">{entries.map((item) => <article key={item.id} data-type={item.type}><span>{historyIcon(item.type)}</span><div><strong>{ru ? item.titleRu ?? item.title : item.title}</strong>{(ru ? item.detailRu ?? item.detail : item.detail) && <small>{ru ? item.detailRu ?? item.detail : item.detail}</small>}</div><time><Clock3 size={13} />{new Intl.DateTimeFormat(ru ? "ru-RU" : "uk-UA", { hour: "2-digit", minute: "2-digit" }).format(new Date(item.createdAt))}</time></article>)}</div></section>)}</div>
      {historyItems.length === 0 && <EmptyState title={ru ? "История пока пуста" : "Історія поки порожня"} detail={ru ? "Открывай книги, ищи материалы и выполняй задания — действия появятся здесь." : "Відкривай книжки, шукай матеріали й виконуй завдання — дії з'являться тут."} />}
      {historyItems.length > 0 && filteredHistoryItems.length === 0 && <EmptyState title={ru ? "Ничего не найдено" : "Нічого не знайдено"} detail={ru ? "Измени запрос или выбери другой тип действий." : "Зміни запит або обери інший тип дій."} />}
      {historyPageCount > 1 && <nav className="history-pagination" aria-label={ru ? "Страницы истории" : "Сторінки історії"}><button type="button" disabled={historyPage === 1} onClick={() => setHistoryPage((page) => Math.max(1, page - 1))} aria-label={ru ? "Назад" : "Назад"}><ChevronLeft size={16} /></button>{paginationItems(historyPage, historyPageCount).map((item, index) => item === "ellipsis" ? <span key={`ellipsis-${index}`}>…</span> : <button type="button" className={historyPage === item ? "active" : ""} onClick={() => setHistoryPage(item)} key={item}>{item}</button>)}<button type="button" disabled={historyPage === historyPageCount} onClick={() => setHistoryPage((page) => Math.min(historyPageCount, page + 1))} aria-label={ru ? "Вперёд" : "Уперед"}><ChevronRight size={16} /></button></nav>}
    </section>}
  </div>;
}

function Stat({ icon, label, value, detail }: { icon: ReactNode; label: string; value: string | number; detail: string }) { return <article className="card stat-kpi"><span>{icon}</span><div><small>{label}</small><strong>{value}</strong><p>{detail}</p></div></article>; }
