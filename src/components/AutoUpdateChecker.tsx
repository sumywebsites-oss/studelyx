import { useEffect } from "react";
import type { Language, UserSettings } from "../types";
import { recordNotificationHistory } from "../services/notificationHistory";
import { desktopNotificationsPaused, isDesktopWindowHidden, sendDesktopNotification } from "../services/desktopBackground";

const CHECK_INTERVAL_MS = 60 * 60 * 1000;

export function AutoUpdateChecker({ userId, language, settings }: { userId: string; language: Language; settings?: UserSettings }) {
  useEffect(() => {
    const updater = window.studyFlowDesktop?.appUpdate;
    if (!updater) return;
    let disposed = false;
    const unsubscribe = updater.onStatus((event) => {
      if (event.status !== "available" || !event.version) return;
      const snoozed = settings?.updateSnoozedVersion === event.version && Boolean(settings.updateSnoozedUntil) && new Date(settings.updateSnoozedUntil!).getTime() > Date.now();
      if (snoozed) return;
      void recordNotificationHistory({
        userId,
        type: "system",
        title: language === "uk" ? `Доступне оновлення ${event.version}` : `Доступно обновление ${event.version}`,
        body: language === "uk" ? "Відкрийте налаштування, щоб переглянути зміни й установити версію." : "Откройте настройки, чтобы посмотреть изменения и установить версию.",
        sourceKey: `update:${event.version}`,
        actionPath: "/settings?section=about",
      });
      if (isDesktopWindowHidden()) {
        void sendDesktopNotification({ title: language === "uk" ? `Доступне оновлення ${event.version}` : `Доступно обновление ${event.version}`,
          body: language === "uk" ? "Відкрийте налаштування, щоб переглянути зміни." : "Откройте настройки, чтобы посмотреть изменения.",
          key: `update:${event.version}`, path: "/settings?section=about", sound: settings?.notificationSound }).catch(() => undefined);
      } else if (!desktopNotificationsPaused()) window.dispatchEvent(new CustomEvent("studelyx:sound", { detail: { tone: "notification" } }));
    });

    // The Windows main process owns the six-hour timer and background opt-out.
    // Keep only the notification listener here; don't run a second scheduler.
    if (window.studyFlowDesktop?.background) return () => { disposed = true; unsubscribe(); };

    const checkIfDue = async (force = false) => {
      if (disposed || !navigator.onLine) return;
      const storageKey = `studelyx:update-check:${userId}`;
      const previous = Number(sessionStorage.getItem(storageKey) || 0);
      if (!force && Date.now() - previous < CHECK_INTERVAL_MS) return;
      sessionStorage.setItem(storageKey, String(Date.now()));
      await updater.check().catch(() => undefined);
    };
    const timer = window.setTimeout(() => void checkIfDue(), 4500);
    const interval = window.setInterval(() => void checkIfDue(), CHECK_INTERVAL_MS);
    const onOnline = () => void checkIfDue(true);
    const onVisibility = () => document.visibilityState === "visible" && void checkIfDue();
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      window.clearInterval(interval);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
      unsubscribe();
    };
  }, [language, settings?.updateSnoozedUntil, settings?.updateSnoozedVersion, settings?.notificationSound, userId]);
  return null;
}
