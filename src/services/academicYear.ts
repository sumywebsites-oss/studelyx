import type { Language, SchoolEvent, UserSettings } from "../types";

const DAY = 86_400_000;

export function dateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function dateFromKey(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, Math.max(0, month - 1), day, 12);
}

export function daysBetween(from: string | Date, to: string | Date) {
  const start = typeof from === "string" ? dateFromKey(from) : new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
  const end = typeof to === "string" ? dateFromKey(to) : new Date(to.getFullYear(), to.getMonth(), to.getDate(), 12);
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / DAY));
}

function validTime(value: string | undefined, fallback: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value ?? "") ? value! : fallback;
}

export function schoolEventBounds(event: Pick<SchoolEvent, "startDate" | "endDate" | "startTime" | "endTime">) {
  const start = new Date(`${event.startDate}T${validTime(event.startTime, "00:00")}:00`);
  const end = new Date(`${event.endDate}T${validTime(event.endTime, "23:59")}:59`);
  return { start, end };
}

export function formatRemainingDuration(milliseconds: number, language: Language) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const units = language === "ru"
    ? { day: "дн.", hour: "ч.", minute: "мин.", second: "сек." }
    : language === "uk"
      ? { day: "дн.", hour: "год.", minute: "хв.", second: "сек." }
      : { day: "d", hour: "h", minute: "min", second: "sec" };
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days) return `${days} ${units.day}${hours ? ` ${hours} ${units.hour}` : ""}`;
  if (hours) return `${hours} ${units.hour}${minutes ? ` ${minutes} ${units.minute}` : ""}`;
  if (minutes) return `${minutes} ${units.minute}`;
  return `${seconds} ${units.second}`;
}

export function academicYearStartForDate(now = new Date()) {
  return now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
}

export function eventTiming(event: SchoolEvent, now = new Date()) {
  const today = dateKey(now);
  const { start, end } = schoolEventBounds(event);
  const nowTime = now.getTime();
  if (nowTime < start.getTime()) return { state: "upcoming" as const, untilStart: daysBetween(today, event.startDate), untilStartMs: start.getTime() - nowTime, elapsed: 0, remaining: daysBetween(today, event.endDate), remainingMs: end.getTime() - nowTime };
  if (nowTime <= end.getTime()) return { state: "active" as const, untilStart: 0, untilStartMs: 0, elapsed: daysBetween(event.startDate, today) + 1, remaining: daysBetween(today, event.endDate), remainingMs: end.getTime() - nowTime, total: daysBetween(event.startDate, event.endDate) + 1 };
  return { state: "ended" as const, untilStart: 0, untilStartMs: 0, elapsed: daysBetween(event.startDate, event.endDate) + 1, remaining: 0, remainingMs: 0 };
}

export function nextVacation(events: SchoolEvent[], now = new Date()) {
  const today = dateKey(now);
  return events
    .filter((event) => event.type === "vacation" && event.endDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
}

export function semesterStatus(now = new Date(), events: SchoolEvent[] = []) {
  const today = dateKey(now);
  const year = academicYearStartForDate(now);
  const activeVacation = events.find((event) => event.type === "vacation" && event.startDate <= today && event.endDate >= today);
  const winterVacation = events
    .filter((event) => event.type === "vacation" && event.startDate >= `${year}-12-01` && event.startDate <= `${year + 1}-02-15`)
    .sort((a, b) => b.endDate.localeCompare(a.endDate))[0];
  const fallbackSecondStart = `${year + 1}-01-15`;
  const secondStart = winterVacation ? dateKey(new Date(dateFromKey(winterVacation.endDate).getTime() + DAY)) : fallbackSecondStart;
  const overlapsSummer = activeVacation
    ? activeVacation.startDate <= `${year + 1}-08-31` && activeVacation.endDate >= `${year + 1}-06-01`
    : false;
  const isSummer = overlapsSummer || (today >= `${year + 1}-06-01` && today <= `${year + 1}-08-31`);
  const semester = today >= secondStart && !isSummer ? 2 : 1;
  const phase = isSummer ? "summer" as const : activeVacation ? "vacation" as const : "semester" as const;
  return { year, semester: semester as 1 | 2, secondStart, activeVacation, isSummer, phase };
}

export function gradeTransitionTarget(now: Date, events: SchoolEvent[], settings?: UserSettings) {
  void events;
  const today = dateKey(now);
  const storedYear = settings?.academicYearStartYear ?? academicYearStartForDate(now);
  const targetYear = storedYear + 1;
  const availableDate = `${targetYear}-09-01`;
  if (today < availableDate) return undefined;
  return { targetYear, availableDate };
}

/** Offer one academic year at a time, from June onward. Never advances a profile automatically. */
export function canStartNextAcademicYear(storedYear: number, now = new Date()) {
  return Number.isInteger(storedYear) && dateKey(now) >= `${storedYear + 1}-06-01`;
}
