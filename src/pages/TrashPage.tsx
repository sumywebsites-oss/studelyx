import { useLiveQuery } from "dexie-react-hooks";
import { ArchiveRestore, Info, Trash2 } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { ExtendedTrash } from '../components/ExtendedTrash';
import { db } from "../database/db";
import { useTranslation } from "../i18n";
import { permanentlyDeleteTrash, purgeExpiredTrash, restoreTrashItem, trashRetention } from "../services/trash";
import type { TrashItem, TrashTable } from "../services/trashTypes";
import { useAppStore } from "../store/useAppStore";

export function TrashPage() {
  const { language, t } = useTranslation();
  const ru = language === "ru";
  const userId = useAppStore((state) => state.userId)!;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const data = useLiveQuery(async () => ({
    items: (await db.trash.where("userId").equals(userId).toArray()).sort((a, b) => b.deletedAt.localeCompare(a.deletedAt)),
    settings: await db.settings.where("userId").equals(userId).first(),
  }), [userId]);
  const days = trashRetention(data?.settings?.trashRetentionDays);
  const items = data?.items ?? [];
  const labels: Record<TrashTable, string> = {
    notebooks: ru ? 'Тетрадь' : 'Зошит',
    books: ru ? "Учебник" : "Підручник", answers: ru ? "Ответ" : "Відповідь",
    homework: ru ? "Домашнее задание" : "Домашнє завдання", teachers: ru ? "Учитель" : "Учитель",
    classmates: ru ? "Одноклассник" : "Однокласник", subgroups: ru ? "Подгруппа" : "Підгрупа",
    scheduleLessons: ru ? "Уроки" : "Уроки", bookmarks: ru ? "Закладка" : "Закладка",
    favorites: ru ? "Избранное" : "Обране", notes: ru ? "Заметка" : "Нотатка",
    history: ru ? "История" : "Історія", gdzBooks: ru ? "Готовые ответы" : "Готові відповіді",
    files: ru ? "Файл" : "Файл", schoolEvents: ru ? "Событие" : "Подія", grades: ru ? "Оценка" : "Оцінка",
    subjects: ru ? 'Предмет' : 'Предмет', gdzSources: ru ? 'Источник ответов' : 'Джерело відповідей',
    bellSchedules: ru ? 'Шаблон звонков' : 'Шаблон дзвінків', bellPeriods: ru ? 'Звонки' : 'Дзвінки',
    scheduleExceptions: ru ? 'Замены и отмены' : 'Заміни та скасування', schoolCalendar: ru ? 'Учебный календарь' : 'Навчальний календар', notificationHistory: ru ? 'Уведомления' : 'Сповіщення',
  };
  const formatDate = (value: string | number) => new Intl.DateTimeFormat(ru ? "ru-RU" : "uk-UA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true); setMessage("");
    try { await action(); setMessage(success); }
    catch (error) { setMessage(error instanceof Error ? error.message : (ru ? "Не удалось выполнить действие" : "Не вдалося виконати дію")); }
    finally { setBusy(false); }
  };
  const remove = (targets: TrashItem[]) => {
    if (!targets.length || !confirm(ru
      ? `Удалить безвозвратно: ${targets.length}? Восстановить эти данные будет нельзя.`
      : `Видалити назавжди: ${targets.length}? Відновити ці дані буде неможливо.`)) return;
    void run(() => permanentlyDeleteTrash(targets.map((item) => item.id), userId), ru ? "Удалено безвозвратно" : "Видалено назавжди");
  };
  const changeRetention = async (value: number) => {
    if (!data?.settings) return;
    const expired = value ? items.filter((item) => Date.parse(item.deletedAt) + value * 86_400_000 <= Date.now()).length : 0;
    if (expired && !confirm(ru
      ? `При таком сроке хранения ${expired} записей будут удалены безвозвратно. Продолжить?`
      : `За такого строку зберігання ${expired} записів буде видалено назавжди. Продовжити?`)) return;
    await run(async () => {
      await db.settings.update(data.settings!.id, { trashRetentionDays: value });
      await purgeExpiredTrash(userId);
    }, ru ? "Срок хранения сохранён" : "Строк зберігання збережено");
  };
  return <div className="trash-page">
    <PageHeader title={t("nav.trash")} subtitle={ru ? "Удалённое можно вернуть — вместе с заметками и вложениями." : "Видалене можна повернути — разом із нотатками та вкладеннями."} actions={<button type="button" className="secondary-button danger-soft" disabled={busy || !items.length} onClick={() => remove(items)}><Trash2 size={16} />{ru ? "Очистить корзину" : "Очистити кошик"}</button>} />
    <section className="card trash-policy">
      <div><strong>{ru ? "Автоматическое удаление" : "Автоматичне видалення"}</strong><p>{ru ? "Срок считается со дня удаления. Очистка выполняется при запуске и во время работы приложения." : "Строк рахується від дня видалення. Очищення виконується під час запуску та роботи застосунку."}</p></div>
      <label><span className="sr-only">{ru ? "Срок хранения" : "Строк зберігання"}</span><select value={days} disabled={busy || !data?.settings} onChange={(event) => void changeRetention(Number(event.target.value))}><option value={7}>{ru ? "Через 7 дней" : "Через 7 днів"}</option><option value={30}>{ru ? "Через 30 дней" : "Через 30 днів"}</option><option value={90}>{ru ? "Через 90 дней" : "Через 90 днів"}</option><option value={0}>{ru ? "Только вручную" : "Лише вручну"}</option></select></label>
    </section>
    <p className="trash-scope"><Info size={16} />{ru ? "Учебные записи хранятся локально. Загрузки, точки восстановления и сетевая корзина — отдельные разделы ниже. Перед удалением профиля и полным сбросом предлагается резервный файл. Окончательная очистка и удаление секретов не отменяются." : "Навчальні записи зберігаються локально. Завантаження, точки відновлення й мережевий кошик — окремі розділи нижче. Перед видаленням профілю й повним скиданням пропонується резервний файл. Остаточне очищення й видалення секретів не скасовуються."}</p>
    {message && <p className="trash-feedback" role="status">{message}</p>}
    {!data ? <p>{ru ? "Загрузка…" : "Завантаження…"}</p> : !items.length ? <EmptyState title={ru ? "Корзина пуста" : "Кошик порожній"} detail={ru ? "Здесь появятся удалённые учебники, ответы, задания и записи справочника." : "Тут з’являться видалені підручники, відповіді, завдання та записи довідника."} /> : <div className="trash-list">{items.map((item) => <article className="card trash-item" key={item.id}>
      <span className="trash-item-icon"><Trash2 size={20} /></span><div className="trash-item-content"><small>{labels[item.kind]}</small><h2>{item.title}</h2><p>{ru ? "Удалено" : "Видалено"}: <time dateTime={item.deletedAt}>{formatDate(item.deletedAt)}</time></p><p>{days ? `${ru ? "Хранится до" : "Зберігається до"}: ${formatDate(Date.parse(item.deletedAt) + days * 86_400_000)}` : (ru ? "Хранится до ручного удаления" : "Зберігається до ручного видалення")}</p></div>
      <div className="trash-item-actions"><button type="button" className="secondary-button" disabled={busy} onClick={() => void run(() => restoreTrashItem(item.id, userId), ru ? "Восстановлено" : "Відновлено")}><ArchiveRestore size={16} />{ru ? "Восстановить" : "Відновити"}</button><button type="button" className="icon-button danger-soft" disabled={busy} onClick={() => remove([item])} title={ru ? "Удалить навсегда" : "Видалити назавжди"} aria-label={ru ? "Удалить навсегда" : "Видалити назавжди"}><Trash2 size={16} /></button></div>
    </article>)}</div>}
    <ExtendedTrash key={userId} userId={userId} ru={ru} />
  </div>;
}
