import type { Language } from "../types";

export const SECURITY_QUESTIONS = [
  {
    id: "first-teacher",
    uk: "Як звали вашого першого вчителя?",
    ru: "Как звали вашего первого учителя?",
  },
  {
    id: "childhood-street",
    uk: "На якій вулиці ви жили в дитинстві?",
    ru: "На какой улице вы жили в детстве?",
  },
  {
    id: "first-pet",
    uk: "Як звали вашу першу домашню тварину?",
    ru: "Как звали вашего первого питомца?",
  },
  {
    id: "favorite-book",
    uk: "Яка ваша улюблена книжка?",
    ru: "Какая ваша любимая книга?",
  },
  {
    id: "childhood-friend",
    uk: "Як звали вашого друга дитинства?",
    ru: "Как звали вашего друга детства?",
  },
  {
    id: "dream-city",
    uk: "Яке місто ви мрієте відвідати?",
    ru: "Какой город вы мечтаете посетить?",
  },
];

export function securityQuestionLabel(id: string, language: Language) {
  if (id.startsWith("custom:")) return id.slice("custom:".length);
  const question = SECURITY_QUESTIONS.find((item) => item.id === id);
  return question?.[language === "ru" ? "ru" : "uk"] ?? id;
}
