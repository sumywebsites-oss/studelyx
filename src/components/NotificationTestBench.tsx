import { Bell, BellRing, Check, Monitor, RotateCcw, ShieldCheck, Volume2, VolumeX } from "lucide-react";
import { useMemo, useState } from "react";
import { sendDesktopNotification } from "../services/desktopBackground";
import { notificationDeliveryMessage } from '../services/notificationDeliveryMessage';
import type { Language, NotificationHistoryEntry, NotificationHistoryType } from "../types";
import { NotificationToast } from "./NotificationToast";
import {
  notificationHistoryTypes,
  notificationIconByType,
  notificationToastLabel,
  notificationTypeLabel,
} from "./notificationPresentation";

type NotificationSample = Pick<NotificationHistoryEntry, "type" | "title" | "body" | "actionPath">;

function getNotificationTestSamples(language: Language): Record<NotificationHistoryType, NotificationSample> {
  const ru = language === "ru";
  return {
    lesson: {
      type: "lesson",
      title: ru ? "Алгебра через 5 минут" : "Алгебра за 5 хвилин",
      body: ru ? "Кабинет 24 · приготовь учебник" : "Кабінет 24 · підготуй підручник",
      actionPath: "/schedule",
    },
    homework: {
      type: "homework",
      title: ru ? "Срок задания завтра" : "Термін завдання завтра",
      body: ru ? "История Украины · § 12" : "Історія України · § 12",
      actionPath: "/homework",
    },
    news: {
      type: "news",
      title: ru ? "Новое объявление" : "Нове оголошення",
      body: ru ? "Учитель изменил расписание на пятницу" : "Учитель змінив розклад на п’ятницю",
      actionPath: "/news",
    },
    achievement: {
      type: "achievement",
      title: ru ? "Получено достижение" : "Отримано досягнення",
      body: ru ? "Серия 30 · новая награда в профиле" : "Серія 30 · нова нагорода у профілі",
      actionPath: "/achievements",
    },
    grade: {
      type: "grade",
      title: ru ? "Добавлена оценка" : "Додано оцінку",
      body: ru ? "Украинский язык · 12 баллов" : "Українська мова · 12 балів",
      actionPath: "/statistics?view=grades",
    },
    system: {
      type: "system",
      title: ru ? "Studelyx обновлён" : "Studelyx оновлено",
      body: ru ? "Добавлены новые возможности" : "Додано нові можливості",
      actionPath: "/settings?section=about",
    },
  };
}

function testEntry(sample: NotificationSample): NotificationHistoryEntry {
  const now = new Date().toISOString();
  return {
    ...sample,
    id: crypto.randomUUID(),
    userId: "developer-local-preview",
    sourceKey: `developer-preview:${sample.type}:${now}`,
    read: false,
    createdAt: now,
  };
}

export function NotificationTestBench({ language, compact = false }: { language: Language; compact?: boolean }) {
  const ru = language === "ru";
  const samples = useMemo(() => getNotificationTestSamples(language), [language]);
  const [selectedType, setSelectedType] = useState<NotificationHistoryType>("lesson");
  const [toast, setToast] = useState<NotificationHistoryEntry>();
  const [sound, setSound] = useState(true);
  const [privateContent, setPrivateContent] = useState(false);
  const [status, setStatus] = useState("");
  const [desktopBusy, setDesktopBusy] = useState(false);
  const selected = samples[selectedType];
  const SelectedIcon = notificationIconByType[selectedType];

  const showToast = () => {
    setStatus(ru ? "Локальная плашка показана. В историю она не добавлена." : "Локальну плашку показано. До історії її не додано.");
    setToast(testEntry(selected));
  };

  const showDesktop = async () => {
    setDesktopBusy(true);
    setStatus("");
    try {
      const result = await sendDesktopNotification({
        title: privateContent ? 'Studelyx' : selected.title,
        body: privateContent ? (ru ? 'Открой приложение для просмотра' : 'Відкрий застосунок для перегляду') : selected.body ?? "",
        path: selected.actionPath ?? "/",
        key: `developer-local:${selected.type}:${Date.now()}`,
        sound,
      });
      setStatus(notificationDeliveryMessage(result,ru));
    } catch (reason) {
      setStatus(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setDesktopBusy(false);
    }
  };

  return <section className={`notification-test-bench card${compact ? " compact" : ""}`} data-testid="notification-test-bench">
    <header>
      <span><BellRing size={22} /></span>
      <div>
        <h2>{ru ? "Стенд уведомлений" : "Стенд сповіщень"}</h2>
        <p>{ru ? "Все варианты, пиктограммы, приватный текст, звук и локальная проверка Windows." : "Усі варіанти, піктограми, приватний текст, звук і локальна перевірка Windows."}</p>
      </div>
      <em><ShieldCheck size={14} />{ru ? "Только локально" : "Лише локально"}</em>
    </header>

    <div className="notification-test-safety">
      <ShieldCheck size={17} />
      <span>{ru ? "Стенд не пишет в Firestore, не добавляет записи в личную историю и ничего не рассылает пользователям." : "Стенд не записує у Firestore, не додає записи до особистої історії та нічого не розсилає користувачам."}</span>
    </div>

    <div className="notification-test-grid" aria-label={ru ? "Типы уведомлений" : "Типи сповіщень"}>
      {notificationHistoryTypes.map((type) => {
        const item = samples[type];
        const Icon = notificationIconByType[type];
        return <button
          type="button"
          className={selectedType === type ? "active" : ""}
          data-notification-type={type}
          aria-pressed={selectedType === type}
          onClick={() => { setSelectedType(type); setStatus(""); }}
          key={type}
        >
          <span className={`notification-history-icon type-${type}`}><Icon size={19} /></span>
          <span><small>{notificationTypeLabel(type, language)}</small><strong>{item.title}</strong><em>{item.body}</em></span>
          {selectedType === type && <Check size={16} />}
        </button>;
      })}
    </div>

    <div className="notification-test-preview" data-testid="notification-center-preview">
      <div className="notification-test-preview-heading">
        <span>{ru ? "Превью в центре уведомлений" : "Попередній перегляд у центрі сповіщень"}</span>
        <small>{ru ? "не прочитано" : "не прочитано"}</small>
      </div>
      <article>
        <span className={`notification-history-icon type-${selectedType}`}><SelectedIcon size={18} /></span>
        <span>
          <small>Studelyx · {privateContent ? (ru ? "Приватное уведомление" : "Приватне сповіщення") : notificationToastLabel(selectedType, language)}</small>
          <strong>{privateContent ? (ru ? "Открой приложение для просмотра" : "Відкрий застосунок для перегляду") : selected.title}</strong>
          {!privateContent && selected.body && <em>{selected.body}</em>}
        </span>
        <i />
      </article>
    </div>

    <div className="notification-test-options">
      <button type="button" aria-pressed={sound} onClick={() => setSound(value => !value)}>{sound ? <Volume2 size={17} /> : <VolumeX size={17} />}Звук</button>
      <button type="button" aria-pressed={privateContent} onClick={() => setPrivateContent(value => !value)}><ShieldCheck size={17} />{ru ? "Приватный текст" : "Приватний текст"}</button>
    </div>

    <div className="notification-test-actions">
      <button type="button" className="primary-button" onClick={showToast}><Bell size={16} />{ru ? "Показать плашку" : "Показати плашку"}</button>
      <button type="button" className="secondary-button" onClick={showToast}><RotateCcw size={16} />{ru ? "Повторить анимацию" : "Повторити анімацію"}</button>
      <button type="button" className="secondary-button" disabled={desktopBusy} onClick={() => void showDesktop()}><Monitor size={16} />{desktopBusy ? (ru ? "Проверяю…" : "Перевіряю…") : (ru ? "Тест в Windows" : "Тест у Windows")}</button>
    </div>
    {status && <p className="notification-test-status" role="status">{status}</p>}

    <NotificationToast
      entry={toast}
      sound={sound}
      privateContent={privateContent}
      onClose={() => setToast(undefined)}
      onOpen={() => {
        setToast(undefined);
        setStatus(ru ? `Нажатие открыло бы: ${selected.actionPath}` : `Натискання відкрило б: ${selected.actionPath}`);
      }}
    />
  </section>;
}
