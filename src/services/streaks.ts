import { db } from "../database/db";
import type { UserSettings } from "../types";

const DAY = 86_400_000;
const FREEZE_REWARDS = [7, 30, 100];

export function localDateKey(value = new Date()) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateFromKey(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

function dayDistance(from: string, to: string) {
  return Math.round((dateFromKey(to).getTime() - dateFromKey(from).getTime()) / DAY);
}

export async function recordDailyVisit(userId: string, now = new Date()) {
  const settings = await db.settings.where("userId").equals(userId).first();
  if (!settings) return;
  const today = localDateKey(now);
  const visits = [...new Set(settings.visitDates ?? [])].sort();
  const last = visits.at(-1);
  const previousStreak = Math.max(0, settings.currentStreak ?? 0);
  let rewarded = [...new Set(settings.freezeRewardMilestones ?? [])];
  let streakFreezes = Math.max(0, Math.min(3, settings.streakFreezes ?? 0));
  const awardMissingFreezes = (streak: number) => {
    for (const milestone of FREEZE_REWARDS) {
      if (streak >= milestone && !rewarded.includes(milestone)) {
        rewarded.push(milestone);
        streakFreezes = Math.min(3, streakFreezes + 1);
      }
    }
  };
  awardMissingFreezes(previousStreak);
  if (last === today) {
    if (streakFreezes !== (settings.streakFreezes ?? 0) || rewarded.length !== (settings.freezeRewardMilestones ?? []).length) {
      await db.settings.update(settings.id, { streakFreezes, freezeRewardMilestones: rewarded });
    }
    return;
  }

  const gap = last ? dayDistance(last, today) : 0;
  const missingDays = Math.max(0, gap - 1);
  const availableFreezes = streakFreezes;
  const canFreeze = last && missingDays > 0 && missingDays <= availableFreezes;
  const currentStreak = !last || gap <= 0
    ? 1
    : gap === 1 || canFreeze
      ? previousStreak + 1
      : 1;
  streakFreezes = canFreeze ? Math.max(0, streakFreezes - missingDays) : streakFreezes;
  awardMissingFreezes(currentStreak);

  await db.settings.update(settings.id, {
    visitDates: [...visits, today].slice(-1100),
    currentStreak,
    longestStreak: Math.max(settings.longestStreak ?? 0, currentStreak),
    streakFreezes,
    streakFreezesUsed: (settings.streakFreezesUsed ?? 0) + (canFreeze ? missingDays : 0),
    freezeRewardMilestones: rewarded,
  } satisfies Partial<UserSettings>);
}

export function weekVisitState(settings: UserSettings | undefined, now = new Date()) {
  const today = localDateKey(now);
  const mondayOffset = (now.getDay() + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset, 12);
  const visited = new Set(settings?.visitDates ?? []);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index, 12);
    const key = localDateKey(date);
    return { key, visited: visited.has(key), today: key === today, future: key > today };
  });
}
