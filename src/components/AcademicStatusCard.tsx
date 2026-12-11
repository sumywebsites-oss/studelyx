import { useLiveQuery } from "dexie-react-hooks";
import { CalendarRange, Palmtree } from "lucide-react";
import { db } from "../database/db";
import { eventTiming, nextVacation, semesterStatus } from "../services/academicYear";
import {localDateKey} from '../services/schedule';
import type { DashboardWidgetSize, Language } from "../types";

export function AcademicStatusCard({ userId, language, now, detail }: { userId: string; language: Language; now: Date; detail?:DashboardWidgetSize }) {
  const events = useLiveQuery(() => db.schoolEvents.where("userId").equals(userId).toArray(), [userId], []);
  const ru = language === "ru";
  const current = semesterStatus(now, events);
  const vacation = nextVacation(events, now);
  const timing = vacation ? eventTiming(vacation, now) : undefined;
  return <section className="card academic-status-card">
    <div className="section-kicker"><CalendarRange size={15} />{ru ? "Учебный год" : "Навчальний рік"}</div>
    <h2>{current.phase !== "semester" ? (current.isSummer ? (ru ? "Летние каникулы" : "Літні канікули") : (ru ? "Сейчас каникулы" : "Зараз канікули")) : `${current.semester}-${ru ? "й семестр" : "й семестр"}`}</h2>
    {vacation ? <p><Palmtree size={14} />{timing?.state === "active" ? (ru ? `Осталось ${timing.remaining} дн.` : `Залишилося ${timing.remaining} дн.`) : (ru ? `До каникул ${timing?.untilStart} дн.` : `До канікул ${timing?.untilStart} дн.`)} · {vacation.title}</p> : current.isSummer ? <p><Palmtree size={14} />{ru ? "Новый учебный год появится 1 сентября" : "Новий навчальний рік з’явиться 1 вересня"}</p> : <p className="muted">{ru ? "Добавьте каникулы в расписании" : "Додайте канікули в розкладі"}</p>}
    {detail==='large'&&<ul>{events.filter(e=>e.endDate>=localDateKey(now)).sort((a,b)=>a.startDate.localeCompare(b.startDate)).slice(0,3).map(e=><li key={e.id}>{e.title}<small>{e.startDate} – {e.endDate}</small></li>)}</ul>}
  </section>;
}
