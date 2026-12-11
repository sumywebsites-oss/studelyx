import type { Book, Language } from "../types";
import { moveToTrash } from "./trash";

export async function deleteBookWithUndo(book: Book, userId: string, language: Language) {
  const title = language === "ru" ? book.titleRu : book.titleUk;
  if (!confirm(language === "ru"
    ? `Переместить «${title}» в корзину? Закладки, заметки и PDF можно будет восстановить вместе с учебником.`
    : `Перемістити «${title}» до кошика? Закладки, нотатки та PDF можна буде відновити разом із підручником.`)) return false;
  return Boolean(await moveToTrash(userId, "books", [book.id], title, language));
}
