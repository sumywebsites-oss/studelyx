import { homeworkCalendarDate } from "../services/homeworkCalendar";
import { homeworkRemaining } from "../services/homeworkOverview";
import { useLiveQuery } from "dexie-react-hooks";
import { CalendarDays, ChevronLeft, ChevronRight, CloudSun, Eye, EyeOff, Save, SmilePlus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { db } from "../database/db";
import type { Language, MoodEntry } from "../types";
import { DashboardWeather } from "./DashboardWeather";

const MOODS = [
  { value: 1, emoji: "😞", ru: "Тяжёлый", uk: "Важкий" },
  { value: 2, emoji: "😕", ru: "Не очень", uk: "Не дуже" },
  { value: 3, emoji: "😐", ru: "Обычный", uk: "Звичайний" },
  { value: 4, emoji: "🙂", ru: "Хороший", uk: "Добрий" },
  { value: 5, emoji: "😄", ru: "Отличный", uk: "Чудовий" },
] as const;

function key(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function StudentPlanner({ userId, language }: { userId: string; language: Language }) {
  const ru = language === "ru";
  const locale = language === "uk" ? "uk-UA" : language === "ru" ? "ru-RU" : "en-GB";
  const today = key(new Date());
  const [month, setMonth] = useState(() => { const date = new Date(); date.setDate(1); date.setHours(12, 0, 0, 0); return date; });
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedMood, setSelectedMood] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [note, setNote] = useState("");
  const [calendarVisible, setCalendarVisible] = useState(() => localStorage.getItem(`studyflow-calendar-visible:${userId}`) !== "false");
  const toggleCalendar = () => setCalendarVisible((current) => {
    const next = !current;
    localStorage.setItem(`studyflow-calendar-visible:${userId}`, String(next));
    return next;
  });
  const data = useLiveQuery(async () => ({
    moods: await db.moods.where("userId").equals(userId).toArray(),
    events: await db.schoolEvents.where("userId").equals(userId).toArray(),
    homework: await db.homework.where("userId").equals(userId).toArray(),
  }), [userId], { moods: [], events: [], homework: [] });
  const existing = data.moods.find((item) => item.date === selectedDate);
  useEffect(() => { setSelectedMood(existing?.mood ?? 3); setNote(existing?.note ?? ""); }, [existing?.id, existing?.mood, existing?.note, selectedDate]);
  const cells = useMemo(() => {
    const first = new Date(month); const offset = (first.getDay() + 6) % 7; first.setDate(first.getDate() - offset);
    return Array.from({ length: 42 }, (_, index) => { const date = new Date(first); date.setDate(first.getDate() + index); return date; });
  }, [month]);
  const saveMood = async () => {
    const now = new Date().toISOString();
    const item: MoodEntry = { id: existing?.id ?? `mood-${userId}-${selectedDate}`, userId, date: selectedDate, mood: selectedMood, note: note.trim(), createdAt: existing?.createdAt ?? now, updatedAt: now };
    await db.moods.put(item);
  };
  const moveMonth = (amount: number) => setMonth((value) => { const next = new Date(value); next.setMonth(next.getMonth() + amount); return next; });
  return <section className={`student-planner${calendarVisible ? "" : " calendar-hidden"}`}>
    {calendarVisible ? <article className="card month-calendar-card">
      <header><div><span className="eyebrow"><CalendarDays size={14} />{ru ? "Календарь" : "Календар"}</span><h2>{new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(month)}</h2></div><div><button className="icon-button" onClick={toggleCalendar} title={ru ? "Скрыть календарь" : "Сховати календар"}><EyeOff size={17} /></button><button className="icon-button" onClick={() => moveMonth(-1)}><ChevronLeft /></button><button className="secondary-button" onClick={() => { const next = new Date(); next.setDate(1); next.setHours(12, 0, 0, 0); setMonth(next); setSelectedDate(today); }}>{ru ? "Сегодня" : "Сьогодні"}</button><button className="icon-button" onClick={() => moveMonth(1)}><ChevronRight /></button></div></header>
      <div className="month-weekdays">{Array.from({ length: 7 }, (_, index) => { const day = new Date(2026, 7, 17 + index); return <span key={index}>{new Intl.DateTimeFormat(locale, { weekday: "short" }).format(day)}</span>; })}</div>
      <div className="month-grid">{cells.map((date) => { const dateKey = key(date); const mood = data.moods.find((item) => item.date === dateKey); const events = data.events.filter((item) => item.startDate <= dateKey && item.endDate >= dateKey); const homework = data.homework.filter((item) => homeworkCalendarDate(item) === dateKey && homeworkRemaining(item)); return <button key={dateKey} className={`${date.getMonth() !== month.getMonth() ? "outside" : ""} ${dateKey === today ? "today" : ""} ${dateKey === selectedDate ? "selected" : ""}`} onClick={() => setSelectedDate(dateKey)}><time>{date.getDate()}</time>{mood && <span className="calendar-mood">{MOODS.find((item) => item.value === mood.mood)?.emoji}</span>}<i>{events.slice(0, 2).map((event) => <b style={{ background: event.color }} key={event.id} />)}{homework.length > 0 && <b className="homework-dot" />}</i></button>; })}</div>
      <footer><span><i className="event-dot" />{ru ? "событие" : "подія"}</span><span><i className="homework-dot" />{ru ? "домашнее задание" : "домашнє завдання"}</span></footer>
    </article> : <button type="button" className="card calendar-show-card" onClick={toggleCalendar}><CalendarDays size={18} /><span><strong>{ru ? "Календарь скрыт" : "Календар приховано"}</strong><small>{ru ? "Показать календарь, события и прогноз" : "Показати календар, події та прогноз"}</small></span><Eye size={17} /></button>}
    <aside className="planner-side">
      <article className="card planner-weather"><div className="section-kicker"><CloudSun size={15} />{ru ? "Погода сейчас" : "Погода зараз"}</div><DashboardWeather language={language} size="large" /></article>
      <article className="card mood-diary-card"><div className="section-kicker"><SmilePlus size={15} />{ru ? "Дневник настроения" : "Щоденник настрою"}</div><h2>{new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(new Date(`${selectedDate}T12:00:00`))}</h2><div className="mood-options">{MOODS.map((item) => <button className={selectedMood === item.value ? "active" : ""} title={ru ? item.ru : item.uk} onClick={() => setSelectedMood(item.value)} key={item.value}><span>{item.emoji}</span><small>{ru ? item.ru : item.uk}</small></button>)}</div><textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder={ru ? "Что запомнилось сегодня?" : "Що запам’яталося сьогодні?"} /><button className="primary-button" onClick={saveMood}><Save size={15} />{existing ? (ru ? "Обновить запись" : "Оновити запис") : (ru ? "Сохранить настроение" : "Зберегти настрій")}</button></article>
    </aside>
  </section>;
}
