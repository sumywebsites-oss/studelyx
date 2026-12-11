export type InterfaceTone = "welcome" | "hover" | "menuHover" | "click" | "soft" | "digital" | "tick" | "toggle" | "move" | "drop" | "open" | "close" | "transition" | "confirm" | "success" | "error" | "notification" | "achievement" | "task" | "homeworkAdded" | "taskReopened" | "save" | "remove" | "submitted" | "focusComplete";

export const INTERFACE_SOUND_PREVIEWS: Array<{ tone: InterfaceTone; ru: string; uk: string }> = [
  { tone: "welcome", ru: "Приветствие при входе", uk: "Вітання при вході" },
  { tone: "hover", ru: "Наведение интерфейса", uk: "Наведення інтерфейсу" },
  { tone: "menuHover", ru: "Наведение меню", uk: "Наведення меню" },
  { tone: "click", ru: "Нажатие кнопки", uk: "Натискання кнопки" },
  { tone: "soft", ru: "Мягкий клик", uk: "М’який клік" },
  { tone: "digital", ru: "Цифровой клик", uk: "Цифровий клік" },
  { tone: "tick", ru: "Короткий тик", uk: "Короткий тік" },
  { tone: "toggle", ru: "Переключатель", uk: "Перемикач" },
  { tone: "move", ru: "Начало перемещения", uk: "Початок переміщення" },
  { tone: "drop", ru: "Размещение элемента", uk: "Розміщення елемента" },
  { tone: "open", ru: "Открытие окна", uk: "Відкриття вікна" },
  { tone: "close", ru: "Закрытие окна", uk: "Закриття вікна" },
  { tone: "transition", ru: "Переход страницы", uk: "Перехід сторінки" },
  { tone: "confirm", ru: "Подтверждение", uk: "Підтвердження" },
  { tone: "success", ru: "Успешное действие", uk: "Успішна дія" },
  { tone: "error", ru: "Ошибка", uk: "Помилка" },
  { tone: "notification", ru: "Уведомление", uk: "Сповіщення" },
  { tone: "achievement", ru: "Достижение", uk: "Досягнення" },
  { tone: "task", ru: "Задание выполнено", uk: "Завдання виконано" },
  { tone: "homeworkAdded", ru: "Добавлено ДЗ", uk: "Додано ДЗ" },
  { tone: "taskReopened", ru: "ДЗ возвращено в работу", uk: "ДЗ повернуто до роботи" },
  { tone: "save", ru: "Изменения сохранены", uk: "Зміни збережено" },
  { tone: "remove", ru: "Перемещено в корзину", uk: "Переміщено до кошика" },
  { tone: "submitted", ru: "ДЗ сдано в Teams", uk: "ДЗ здано в Teams" },
  { tone: "focusComplete", ru: "Фокус-сессия завершена", uk: "Фокус-сесію завершено" },
];
export function emitInterfaceSound(tone: InterfaceTone, userId?:string) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('studelyx:sound', {detail:{tone,userId}}));
}
