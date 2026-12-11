import { useLiveQuery } from "dexie-react-hooks";
import { Award, Sparkles, Trophy, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { db } from "../database/db";
import { useTranslation } from "../i18n";
import { achievementText, getAchievementSnapshot, type AchievementView } from "../services/achievements";
import { recordNotificationHistory } from "../services/notificationHistory";

const achievementSounds = {
  easy: "/sounds/achievements/00_easy_achievement.wav",
  normal: "/sounds/achievements/01_common_achievement.wav",
  hard: "/sounds/achievements/02_difficult_achievement.wav",
  legendary: "/sounds/achievements/03_legendary_achievement.wav",
  impossible: "/sounds/achievements/04_impossible_achievement.wav",
};

export function AchievementTracker({ userId }: { userId: string }) {
  const { language } = useTranslation();
  const navigate = useNavigate();
  const snapshot = useLiveQuery(() => getAchievementSnapshot(userId), [userId]);
  const pending = useRef(new Set<string>());
  const [toast, setToast] = useState<{ item: AchievementView; extra: number }>();

  useEffect(() => {
    pending.current.clear();
    setToast(undefined);
  }, [userId]);

  useEffect(() => {
    if (!snapshot?.settingsId) return;
    const completed = snapshot.achievements.filter(
      (item) => item.progress >= 1 && !item.unlocked && !pending.current.has(item.id),
    );
    if (!completed.length) return;
    completed.forEach((item) => pending.current.add(item.id));
    const now = new Date().toISOString();
    void (async () => {
      // Merge inside one transaction: another tab may have just earned an award.
      const granted = await db.transaction("rw", db.settings, async () => {
        const fresh = await db.settings.get(snapshot.settingsId!);
        if (!fresh || fresh.userId !== userId) return [];
        const unlocked = { ...fresh.unlockedAchievements };
        const newlyEarned = completed.filter(item => !unlocked[item.id]);
        newlyEarned.forEach(item => { unlocked[item.id] = now; });
        if (newlyEarned.length) await db.settings.update(fresh.id, { unlockedAchievements: unlocked });
        return newlyEarned;
      });
      if (!granted.length) return;
      setToast({ item: granted[0], extra: granted.length - 1 });
      await Promise.all(granted.map((item) => recordNotificationHistory({
        userId,
        type: "achievement",
        title: language === "uk" ? "Нове досягнення" : language === "ru" ? "Новое достижение" : "Achievement unlocked",
        body: achievementText(item.title, language),
        sourceKey: `achievement:${item.id}:${now}`,
        actionPath: "/achievements",
      })));
      window.dispatchEvent(new CustomEvent("studelyx:sound", { detail: { tone: "achievement" } }));
    })().catch(() => { completed.forEach(item => pending.current.delete(item.id)); });
  }, [language, snapshot, userId]);

  useEffect(() => {
    if (!toast) return;
    const audio = new Audio(achievementSounds[toast.item.difficulty]);
    audio.volume = 0.46;
    void audio.play().catch(() => undefined);
    const timer = window.setTimeout(() => setToast(undefined), 5200);
    return () => { window.clearTimeout(timer); audio.pause(); };
  }, [toast]);

  if (!toast) return null;
  const unlockedLabel = language === "uk" ? "Нове досягнення" : language === "ru" ? "Новое достижение" : "Achievement unlocked";
  const extraLabel = language === "uk" ? `Ще ${toast.extra} відкрито` : language === "ru" ? `Ещё ${toast.extra} открыто` : `${toast.extra} more unlocked`;
  return (
    <aside className="achievement-toast" role="status" aria-live="polite">
      <button className="achievement-toast-main" type="button" onClick={() => navigate("/achievements")}>
        <span className="achievement-toast-icon"><Trophy size={24} /><Sparkles size={13} /></span>
        <span>
          <small><Award size={13} />{unlockedLabel}</small>
          <strong>{achievementText(toast.item.title, language)}</strong>
          <em>{achievementText(toast.item.description, language)}</em>
          {toast.extra > 0 && <b>{extraLabel}</b>}
        </span>
      </button>
      <button className="achievement-toast-close" type="button" onClick={() => setToast(undefined)} aria-label="Close"><X size={15} /></button>
    </aside>
  );
}
