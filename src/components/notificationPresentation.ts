import {
  Award,
  BookOpen,
  CalendarClock,
  Info,
  Newspaper,
  Star,
  type LucideIcon,
} from "lucide-react";
import type { Language, NotificationHistoryType } from "../types";

export const notificationHistoryTypes = [
  "lesson",
  "homework",
  "news",
  "achievement",
  "grade",
  "system",
] as const satisfies readonly NotificationHistoryType[];

export const notificationIconByType = {
  lesson: CalendarClock,
  homework: BookOpen,
  news: Newspaper,
  achievement: Award,
  grade: Star,
  system: Info,
} satisfies Record<NotificationHistoryType, LucideIcon>;

const labels: Record<NotificationHistoryType, { uk: string; ru: string }> = {
  lesson: { uk: "Урок", ru: "Урок" },
  homework: { uk: "Домашнє завдання", ru: "Домашнее задание" },
  news: { uk: "Новини", ru: "Новости" },
  achievement: { uk: "Нове досягнення", ru: "Новое достижение" },
  grade: { uk: "Нова оцінка", ru: "Новая оценка" },
  system: { uk: "Системне", ru: "Системное" },
};

export function notificationTypeLabel(type: NotificationHistoryType, language: Language) {
  return labels[type][language === "ru" ? "ru" : "uk"];
}

export function notificationToastLabel(type: NotificationHistoryType, language: Language) {
  const ru = language === "ru";
  if (type === "lesson") return ru ? "Скоро урок" : "Незабаром урок";
  if (type === "homework") return ru ? "Домашнее задание" : "Домашнє завдання";
  if (type === "achievement") return ru ? "Новое достижение" : "Нове досягнення";
  if (type === "grade") return ru ? "Новая оценка" : "Нова оцінка";
  if (type === "news") return ru ? "Новости" : "Новини";
  return ru ? "Обновление" : "Оновлення";
}
