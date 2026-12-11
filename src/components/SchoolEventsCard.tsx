import { useLiveQuery } from "dexie-react-hooks";
import { CalendarRange, Clock3, Edit3, Palmtree, PartyPopper, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { db } from "../database/db";
import { commitSchedule, scheduleDiff } from "../services/scheduleHistory";
import {
  academicYearStartForDate,
  canStartNextAcademicYear,
  dateKey,
  eventTiming,
  formatRemainingDuration,
  schoolEventBounds,
  semesterStatus,
} from "../services/academicYear";
import type { Language, SchoolEvent, SchoolEventType } from "../types";
import { Modal } from "./Modal";

const COLORS: Record<SchoolEventType, string> = { vacation: "#48c9b0", holiday: "#f2b84b", exam: "#ef6f7f", school: "#6998ef", personal: "#9a72ed" };

export function SchoolEventsCard({ userId, language }: { userId: string; language: Language }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SchoolEvent>();
  const [saving, setSaving] = useState(false);
  const [draftType, setDraftType] = useState<SchoolEventType>("vacation");
  const [formError, setFormError] = useState("");
  const [selectedEventId, setSelectedEventId] = useState("");
  const [clock, setClock] = useState(() => Date.now());
  const events = useLiveQuery(() => db.schoolEvents.where("userId").equals(userId).toArray(), [userId], []);
  const settings = useLiveQuery(() => db.settings.where("userId").equals(userId).first(), [userId]);
  const canTransition = !!settings && canStartNextAcademicYear(settings.academicYearStartYear ?? academicYearStartForDate());
  const ru = language === "ru";
  const locale = language === "uk" ? "uk-UA" : language === "ru" ? "ru-RU" : "en-GB";
  const semester = semesterStatus(new Date(clock), events);
  const labels: Record<SchoolEventType, string> = ru
    ? { vacation: "Каникулы", holiday: "Праздник", exam: "Экзамены", school: "Школьное", personal: "Личное" }
    : { vacation: "Канікули", holiday: "Свято", exam: "Іспити", school: "Шкільне", personal: "Особисте" };
  const selectedEvent = events.find((item) => item.id === selectedEventId);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  function openCreator(type: SchoolEventType) {
    setDraftType(type);
    setEditing(undefined);
    setFormError("");
    setOpen(true);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const startDate = String(form.get("startDate"));
    const endDate = String(form.get("endDate"));
    const startTime = String(form.get("startTime") || "00:00");
    const endTime = String(form.get("endTime") || "23:59");
    const type = String(form.get("type")) as SchoolEventType;
    const candidate: SchoolEvent = {
      id: editing?.id ?? crypto.randomUUID(), userId, title: String(form.get("title")).trim(), startDate, endDate, startTime, endTime,
      type, color: COLORS[type], createdAt: editing?.createdAt ?? new Date().toISOString(),
    };
    const bounds = schoolEventBounds(candidate);
    if (!candidate.title || !Number.isFinite(bounds.start.getTime()) || !Number.isFinite(bounds.end.getTime()) || bounds.end.getTime() < bounds.start.getTime()) {
      setFormError(ru ? "Окончание должно быть позже начала." : "Завершення має бути пізніше за початок.");
      return;
    }
    setSaving(true);
    try { await commitSchedule(userId, editing ? "Редагування події" : "Нова подія", scheduleDiff("schoolEvents", editing ? [editing] : [], [candidate])); setOpen(false); }
    catch (error) { setFormError(error instanceof Error ? error.message : "Не вдалося зберегти."); }
    finally { setSaving(false); }
  }

  const dateTimeFormatter = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

  return <section className="card school-events-card">
    <div className="card-title">
      <div><span className="eyebrow"><CalendarRange size={14} />{ru ? "Учебный год" : "Навчальний рік"}</span><h2>{ru ? "События и каникулы" : "Події та канікули"}</h2><p>{semester.phase === "summer" ? (ru ? `Летние каникулы · ${semester.year}/${semester.year + 1}` : `Літні канікули · ${semester.year}/${semester.year + 1}`) : semester.phase === "vacation" ? `${semester.activeVacation?.title ?? (ru ? "Каникулы" : "Канікули")} · ${semester.year}/${semester.year + 1}` : `${semester.semester}-й семестр · ${semester.year}/${semester.year + 1}`}</p></div>
      <div className="school-events-actions">
        <button className="secondary-button" disabled={!canTransition} title={!canTransition ? (ru ? "Настройка следующего года доступна с 1 июня. Класс не изменится без подтверждения." : "Налаштування наступного року доступне з 1 червня. Клас не зміниться без підтвердження.") : undefined} onClick={() => window.dispatchEvent(new CustomEvent("studyflow:open-grade-transition"))}><PartyPopper size={15} />{ru ? "Новый учебный год" : "Новий навчальний рік"}</button>
        <button className="secondary-button" onClick={() => openCreator("vacation")}><Palmtree size={15} />{ru ? "Добавить каникулы" : "Додати канікули"}</button>
        <button className="primary-button" onClick={() => openCreator("school")}><Plus size={15} />{ru ? "Добавить событие" : "Додати подію"}</button>
      </div>
    </div>
    {formError && !open && <p role="alert">{formError}</p>}
    <div className="school-event-list">
      {[...events].sort((a, b) => `${a.startDate}T${a.startTime ?? "00:00"}`.localeCompare(`${b.startDate}T${b.startTime ?? "00:00"}`)).map((item) => {
        const timing = eventTiming(item, new Date(clock));
        const remaining = formatRemainingDuration(timing.state === "upcoming" ? timing.untilStartMs : timing.remainingMs, language);
        const status = timing.state === "upcoming"
          ? (ru ? `До начала: ${remaining}` : `До початку: ${remaining}`)
          : timing.state === "active"
            ? (ru ? `До окончания: ${remaining}` : `До завершення: ${remaining}`)
            : (ru ? "Завершено" : "Завершено");
        const bounds = schoolEventBounds(item);
        return <article key={item.id} className={`school-event-row is-${timing.state}`} role="button" tabIndex={0} onClick={() => setSelectedEventId(item.id)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") setSelectedEventId(item.id); }}>
          <span className="school-event-color" style={{ background: item.color ?? COLORS[item.type] }}>{item.type === "vacation" ? <Palmtree size={17} /> : <CalendarRange size={17} />}</span>
          <div><strong>{item.title}</strong><small>{labels[item.type]} · {dateTimeFormatter.format(bounds.start)} — {dateTimeFormatter.format(bounds.end)}</small></div>
          <span className="school-event-timing" aria-live="polite"><Clock3 size={13} />{status}</span>
          <button className="icon-button" aria-label={ru ? "Редактировать" : "Редагувати"} onClick={event => { event.stopPropagation(); setEditing(item); setDraftType(item.type); setFormError(""); setOpen(true); }}><Edit3 size={15}/></button>
          <button className="icon-button" onClick={(event) => { event.stopPropagation(); void commitSchedule(userId, "Видалення події", scheduleDiff("schoolEvents", [item], [])).catch(error => setFormError(error.message)); }} aria-label={ru ? "Удалить" : "Видалити"}><Trash2 size={15} /></button>
        </article>;
      })}
      {!events.length && <div className="school-events-empty"><Palmtree size={24} /><div><strong>{ru ? "Добавьте даты каникул — появится точный обратный отсчёт" : "Додайте дати канікул — з’явиться точний зворотний відлік"}</strong><small>{ru ? "Можно указать не только даты, но и время начала и окончания." : "Можна вказати не лише дати, а й час початку та завершення."}</small></div></div>}
    </div>
    <Modal open={open} onClose={() => setOpen(false)} title={editing ? (ru ? "Редактировать событие" : "Редагувати подію") : draftType === "vacation" ? (ru ? "Новые каникулы" : "Нові канікули") : (ru ? "Новое событие" : "Нова подія")}>
      <form className="form-grid" onSubmit={save}>
        <label className="span-2"><span>{ru ? "Название" : "Назва"}</span><input name="title" required maxLength={200} defaultValue={editing?.title} placeholder={draftType === "vacation" ? (ru ? "Например, летние каникулы" : "Наприклад, літні канікули") : (ru ? "Например, школьный праздник" : "Наприклад, шкільне свято")} /></label>
        <label className="span-2"><span>{ru ? "Тип" : "Тип"}</span><select key={draftType} name="type" defaultValue={draftType}>{(Object.keys(labels) as SchoolEventType[]).map((type) => <option value={type} key={type}>{labels[type]}</option>)}</select></label>
        <label><span>{ru ? "Дата начала" : "Дата початку"}</span><input name="startDate" type="date" defaultValue={editing?.startDate ?? dateKey()} required /></label>
        <label><span>{ru ? "Время начала" : "Час початку"}</span><input name="startTime" type="time" defaultValue={editing?.startTime ?? "00:00"} required /></label>
        <label><span>{ru ? "Дата окончания" : "Дата завершення"}</span><input name="endDate" type="date" defaultValue={editing?.endDate ?? dateKey()} required /></label>
        <label><span>{ru ? "Время окончания" : "Час завершення"}</span><input name="endTime" type="time" defaultValue={editing?.endTime ?? "23:59"} required /></label>
        {formError && <p className="form-error span-2" role="alert">{formError}</p>}
        <p className="form-note span-2"><Clock3 size={15} />{ru ? "После сохранения нажмите на событие, чтобы открыть полный отсчёт по неделям, дням, часам, минутам и секундам." : "Після збереження натисніть на подію, щоб відкрити повний відлік за тижнями, днями, годинами, хвилинами та секундами."}</p>
        <div className="form-actions span-2"><button type="button" className="secondary-button" onClick={() => setOpen(false)}>{ru ? "Отмена" : "Скасувати"}</button><button className="primary-button" disabled={saving}>{ru ? "Сохранить" : "Зберегти"}</button></div>
      </form>
    </Modal>
    <Modal open={Boolean(selectedEvent)} onClose={() => setSelectedEventId("")} title={selectedEvent?.title ?? ""}>
      {selectedEvent && <EventCountdown event={selectedEvent} now={clock} language={language} label={labels[selectedEvent.type]} />}
    </Modal>
  </section>;
}

function EventCountdown({ event, now, language, label }: { event: SchoolEvent; now: number; language: Language; label: string }) {
  const ru = language === "ru";
  const { start, end } = schoolEventBounds(event);
  const target = now < start.getTime() ? start.getTime() : end.getTime();
  const remaining = Math.max(0, target - now);
  const totalSeconds = Math.floor(remaining / 1000);
  const weeks = Math.floor(totalSeconds / 604800);
  const days = Math.floor((totalSeconds % 604800) / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const state = now < start.getTime() ? "upcoming" : now <= end.getTime() ? "active" : "ended";
  const units = ru ? ["нед.", "дн.", "ч.", "мин.", "сек."] : ["тиж.", "дн.", "год.", "хв.", "сек."];
  const values = [weeks, days, hours, minutes, seconds];
  const formatter = new Intl.DateTimeFormat(language === "uk" ? "uk-UA" : language === "ru" ? "ru-RU" : "en-GB", { dateStyle: "long", timeStyle: "short" });
  return <div className="event-countdown-detail">
    <span className="event-countdown-mark" style={{ background: event.color ?? COLORS[event.type] }}>{event.type === "vacation" ? <Palmtree size={24} /> : <CalendarRange size={24} />}</span>
    <span className={`event-countdown-state is-${state}`}>{state === "upcoming" ? (ru ? "До начала" : "До початку") : state === "active" ? (ru ? "До окончания" : "До завершення") : (ru ? "Событие завершено" : "Подію завершено")}</span>
    <strong>{label}</strong>
    {state !== "ended" ? <div className="event-countdown-grid" aria-live="polite">{values.map((value, index) => <span key={units[index]}><b>{String(value).padStart(2, "0")}</b><small>{units[index]}</small></span>)}</div> : <p>{ru ? "Это событие уже закончилось." : "Ця подія вже завершилася."}</p>}
    <p>{ru ? "Начало" : "Початок"}: {formatter.format(start)}</p>
    <p>{ru ? "Окончание" : "Завершення"}: {formatter.format(end)}</p>
  </div>;
}
