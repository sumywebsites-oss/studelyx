import { Link } from "react-router-dom";
import { homeworkCalendarDate, homeworkCalendarTime } from "../services/homeworkCalendar";
import { homeworkRemaining } from "../services/homeworkOverview";
import { homeworkTitle } from "../services/homeworkModel";
import { MoodDayEditor } from "./MoodDayEditor";
import { useLiveQuery } from "dexie-react-hooks";
import { CalendarDays, ChevronLeft, ChevronRight, CloudRain, CloudSun, Snowflake, Sun } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { db } from "../database/db";
import type { Language } from "../types";
import { Modal } from "./Modal";

const MOODS = [
  { value: 1, emoji: "😞", ru: "Тяжело", uk: "Важко" },
  { value: 2, emoji: "😕", ru: "Не очень", uk: "Не дуже" },
  { value: 3, emoji: "😐", ru: "Спокойно", uk: "Спокійно" },
  { value: 4, emoji: "🙂", ru: "Хорошо", uk: "Добре" },
  { value: 5, emoji: "😄", ru: "Отлично", uk: "Чудово" },
] as const;

interface ForecastDay {
  date: string;
  max: number;
  min: number;
  rain: number;
  code: number;
}

const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

function WeatherIcon({ code, size = 13 }: { code: number; size?: number }) {
  if ([71, 73, 75, 77, 85, 86].includes(code)) return <Snowflake size={size} />;
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code)) return <CloudRain size={size} />;
  if ([1, 2, 3, 45, 48].includes(code)) return <CloudSun size={size} />;
  return <Sun size={size} />;
}

export function DashboardCalendar({ open, onClose, userId, language }: { open: boolean; onClose: () => void; userId: string; language: Language }) {
  const ru = language === "ru";
  const locale = language === "uk" ? "uk-UA" : language === "ru" ? "ru-RU" : language === "de" ? "de-DE" : language === "es" ? "es-ES" : "en-GB";
  const today = dateKey(new Date());
  const [month, setMonth] = useState(() => { const value = new Date(); value.setDate(1); value.setHours(12, 0, 0, 0); return value; });
  const [selectedDate, setSelectedDate] = useState(today);
  const [forecast, setForecast] = useState<ForecastDay[]>([]);
  const [weatherStatus, setWeatherStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const homework = useLiveQuery(() => db.homework.where("userId").equals(userId).toArray(), [userId], []);
  const dayHomework=homework.filter(h=>homeworkCalendarDate(h)===selectedDate&&homeworkRemaining(h));
  const moods = useLiveQuery(() => db.moods.where("userId").equals(userId).toArray(), [userId], []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const load = (latitude: number, longitude: number) => {
      const url = new URL("https://api.open-meteo.com/v1/forecast");
      url.searchParams.set("latitude", String(latitude));
      url.searchParams.set("longitude", String(longitude));
      url.searchParams.set("daily", "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max");
      url.searchParams.set("forecast_days", "16");
      url.searchParams.set("timezone", "auto");
      fetch(url).then((response) => {
        if (!response.ok) throw new Error("forecast");
        return response.json();
      }).then((payload) => {
        if (cancelled) return;
        const daily = payload.daily;
        setForecast((daily?.time ?? []).map((date: string, index: number) => ({ date, code: daily.weather_code[index], max: Math.round(daily.temperature_2m_max[index]), min: Math.round(daily.temperature_2m_min[index]), rain: Math.round(daily.precipitation_probability_max[index] ?? 0) })));
        setWeatherStatus("ready");
      }).catch(() => !cancelled && setWeatherStatus("unavailable"));
    };
    setWeatherStatus("loading");
    if (!navigator.geolocation) setWeatherStatus("unavailable");
    else navigator.geolocation.getCurrentPosition((position) => load(position.coords.latitude, position.coords.longitude), () => setWeatherStatus("unavailable"), { timeout: 7000, maximumAge: 30 * 60 * 1000 });
    return () => { cancelled = true; };
  }, [open]);

  const cells = useMemo(() => {
    const first = new Date(month);
    first.setDate(first.getDate() - ((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, index) => { const value = new Date(first); value.setDate(first.getDate() + index); return value; });
  }, [month]);

  const moveMonth = (amount: number) => setMonth((value) => { const next = new Date(value); next.setMonth(next.getMonth() + amount); return next; });

  return <Modal open={open} onClose={onClose} title={ru ? "Календарь и настроение" : "Календар і настрій"} wide className="dashboard-calendar-modal">
    <div className="dashboard-calendar-layout">
      <section className="dashboard-calendar-month">
        <header><div><span><CalendarDays size={15} />{ru ? "Прогноз на ближайшие дни" : "Прогноз на найближчі дні"}</span><h3>{new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(month)}</h3></div><div><button type="button" className="icon-button" onClick={() => moveMonth(-1)}><ChevronLeft /></button><button type="button" className="secondary-button" onClick={() => { const next = new Date(); next.setDate(1); next.setHours(12, 0, 0, 0); setMonth(next); setSelectedDate(today); }}>{ru ? "Сегодня" : "Сьогодні"}</button><button type="button" className="icon-button" onClick={() => moveMonth(1)}><ChevronRight /></button></div></header>
        <div className="dashboard-calendar-weekdays">{Array.from({ length: 7 }, (_, index) => <span key={index}>{new Intl.DateTimeFormat(locale, { weekday: "short" }).format(new Date(2026, 7, 17 + index))}</span>)}</div>
        <div className="dashboard-calendar-grid">{cells.map((date) => {
          const key = dateKey(date); const dayForecast = forecast.find((item) => item.date === key); const mood = moods.find((item) => item.date === key);
          return <button type="button" key={key} className={`${date.getMonth() !== month.getMonth() ? "outside" : ""} ${key === today ? "today" : ""} ${key === selectedDate ? "selected" : ""}`} onClick={() => setSelectedDate(key)}><time>{date.getDate()}</time>{homework.some(h=>homeworkCalendarDate(h)===key&&homeworkRemaining(h))&&<small className="dashboard-homework-count">ДЗ · {homework.filter(h=>homeworkCalendarDate(h)===key&&homeworkRemaining(h)).length}</small>}{dayForecast && <span className="calendar-day-forecast"><WeatherIcon code={dayForecast.code} /><b>{dayForecast.max}°</b>{dayForecast.rain > 20 && <small>{dayForecast.rain}%</small>}</span>}{mood && <i>{MOODS.find((item) => item.value === mood.mood)?.emoji}</i>}</button>;
        })}</div>
        <p className="dashboard-weather-note">{weatherStatus === "loading" ? (ru ? "Получаем прогноз…" : "Отримуємо прогноз…") : weatherStatus === "unavailable" ? (ru ? "Разрешите доступ к местоположению, чтобы видеть температуру и вероятность дождя." : "Дозвольте доступ до розташування, щоб бачити температуру та ймовірність дощу.") : (ru ? "Температура и дождь показаны для доступных дней прогноза." : "Температура й дощ показані для доступних днів прогнозу.")}</p>
      </section>
      <aside className="dashboard-mood-test"><MoodDayEditor key={userId+selectedDate} userId={userId} date={selectedDate}/><section className="dashboard-day-homework"><h3>{ru?"Задания на этот день":"Завдання на цей день"}</h3>{dayHomework.map(h=><Link key={h.id} to={"/homework?task="+encodeURIComponent(h.id)} onClick={onClose}><small>{homeworkCalendarTime(h)|| (ru?"До конца дня":"До кінця дня")}</small><strong>{homeworkTitle(h,language)}</strong></Link>)}{!dayHomework.length&&<p>{ru?"Невыполненных заданий нет":"Невиконаних завдань немає"}</p>}</section></aside>
    </div>
  </Modal>;
}
