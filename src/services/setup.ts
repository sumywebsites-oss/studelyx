import { normalizeDashboardCanvas } from "./dashboardCanvas";
import { DASHBOARD_SECTION_IDS, DASHBOARD_WIDGET_IDS, DEFAULT_DASHBOARD_PLACEMENTS } from "./dashboardLayout";
import { bundledBooksForUser } from "../data/bundledBooks";
import {
  defaultGdzBooksForUser,
  gdzSourceTemplatesForGrade,
} from "../data/gdzCatalog";
import { db } from "../database/db";
import {clearAnswerJournals} from './answerDrafts';
import type { EducationAgeCategory, Language, ThemeMode, UserGender, UserSettings } from "../types";
import { profileInitials, validateAgeDetails } from "./profile";
import { STUDELYX_THEME } from "../config/brand";
import { requireParentalFeature } from './parentalControl';

const regularTimes = [
  ["08:30", "09:15"],
  ["09:25", "10:10"],
  ["10:30", "11:15"],
  ["11:25", "12:10"],
  ["12:20", "13:05"],
  ["13:15", "14:00"],
  ["14:10", "14:55"],
];
const secondShiftTimes = [
  ["13:30", "14:15"],
  ["14:25", "15:10"],
  ["15:30", "16:15"],
  ["16:25", "17:10"],
  ["17:20", "18:05"],
  ["18:15", "19:00"],
  ["19:10", "19:55"],
];

export async function createUserProfile(input: {
  name: string;
  username?: string;
  grade: number;
  classLetter?: string;
  birthDate?: string;
  ageCategory?: EducationAgeCategory;
  gender?: UserGender;
  language: Language;
  theme: ThemeMode;
  includeSources: boolean;
  includeBooks: boolean;
  hiddenSubjectIds?: string[];
}) {
  const ageDetails = validateAgeDetails(input.birthDate, input.ageCategory, input.language);
  const userId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const name =
    input.name.trim() || (input.language === "ru" ? "Ученик" : "Учень");
  const activeBellScheduleId = `regular-${userId}`;
  const secondBellScheduleId = `second-shift-${userId}`;
  const grade = Math.min(11, Math.max(1, Math.round(input.grade)));
  const defaultSources = gdzSourceTemplatesForGrade(grade).map(
    ({ key, ...source }) => ({
      ...source,
      id: `${key}-${userId}`,
      userId,
      enabled: true,
      builtIn: true,
      createdAt,
    }),
  );
  const includeBundledBooks = input.includeBooks && grade === 8;
  const defaultBooks = includeBundledBooks ? bundledBooksForUser(userId) : [];
  const settings: UserSettings = {
    id: `settings-${userId}`,
    userId,
    language: input.language,
    theme: input.theme,
    fontSize: "normal",
    fontVariant: "normal",
    fontRendering: "balanced",
    uiScale: 100,
    reducedMotion: false,
    weekStartsOn: 1,
    showSaturday: false,
    timeFormat: "24h",
    showSeconds: false,
    lessonNotifications: false,
    lessonEndReminderMinutes: [],
    homeworkNotifications: false,
    newsNotifications: false,
    notificationMinutes: 5,
    notificationSound: true,
    discordRichPresence: false,
    interfaceSounds: true,
    interfaceSoundVolume: 28,
    showCountdown: true,
    activeBellScheduleId,
    setupComplete: true,
    defaultSourcesEnabled: input.includeSources,
    bundledBooksEnabled: includeBundledBooks,
    hiddenSubjectIds: input.hiddenSubjectIds ?? [],
    subjectCatalogVersion: 2,
    accentColor: STUDELYX_THEME.accent,
    quickColors: [],
    recentColors: [],
    gradientEnabled: false,
    gradientStart: STUDELYX_THEME.gradientStart,
    gradientEnd: STUDELYX_THEME.gradientEnd,
    surfaceColor: "",
    navigationOrder: [
      "/",
      "/subjects",
      "/books",
      "/answers",
      "/schedule",
      "/homework",
      "/news",
      "/favorites",
      "/achievements",
      "/community",
    ],
    navigationGroups: [
      { id: "study", name: input.language === "ru" ? "Учёба" : "Навчання", itemPaths: ["/", "/subjects", "/books", "/answers"] },
      { id: "organization", name: input.language === "ru" ? "Организация" : "Організація", itemPaths: ["/schedule", "/homework", "/news", "/favorites", "/achievements", "/community"] },
    ],
    navigationHiddenPaths: [],
    navigationLabels: {},
    dashboardSectionOrder: ["lesson", "continue", "today", "academic", "homework", "stats", "recent", "favorites"],
    dashboardHiddenSections: [],
    dashboardSectionSizes: {},
    dashboardLayoutVersion: 2,
    // The first row of the standard grid is now in the greeting for new profiles.
    dashboardPlacements: Object.fromEntries(DASHBOARD_SECTION_IDS.map(id => {
      const placement = DEFAULT_DASHBOARD_PLACEMENTS[id];
      return [id, { ...placement, y: placement.y - 1 }];
    })),
    shortcuts: {globalLens:true},
    dashboardCanvas: { ...normalizeDashboardCanvas(), headerWidgets: [...DASHBOARD_WIDGET_IDS] },
    cornerRadius: 18,
    appIconVariant: "classic",
    academicYearStartYear: new Date().getMonth() >= 8 ? new Date().getFullYear() : new Date().getFullYear() - 1,
  };
  await db.transaction("rw", db.tables, async () => {
    await db.users.add({
      id: userId,
      name,
      username: input.username?.trim().replace(/^@/, "").toLocaleLowerCase() || undefined,
      avatar: profileInitials(name),
      accent: STUDELYX_THEME.accent,
      grade,
      classLetter: input.classLetter,
      ...ageDetails,
      gender: input.gender,
      createdAt,
    });
    await db.settings.add(settings);
    await db.schedules.add({
      id: `main-${userId}`,
      userId,
      name: input.language === "ru" ? "Моё расписание" : "Мій розклад",
      active: true,
      createdAt,
    });
    await db.bellSchedules.bulkAdd([
      {
        id: activeBellScheduleId,
        userId,
        nameUk: "Перша зміна",
        nameRu: "Первая смена",
        active: true,
        shift: 1,
      },
      {
        id: secondBellScheduleId,
        userId,
        nameUk: "Друга зміна",
        nameRu: "Вторая смена",
        active: false,
        shift: 2,
      },
    ]);
    await db.bellPeriods.bulkAdd(
      regularTimes.map(([startTime, endTime], index) => ({
        id: `${activeBellScheduleId}-${index + 1}`,
        userId,
        templateId: activeBellScheduleId,
        lessonNumber: index + 1,
        startTime,
        endTime,
      })),
    );
    await db.bellPeriods.bulkAdd(
      secondShiftTimes.map(([startTime, endTime], index) => ({
        id: `${secondBellScheduleId}-${index + 1}`,
        userId,
        templateId: secondBellScheduleId,
        lessonNumber: index + 1,
        startTime,
        endTime,
      })),
    );
    if (input.includeSources) {
      await db.gdzSources.bulkAdd(defaultSources);
    }
    if (includeBundledBooks) await db.books.bulkAdd(defaultBooks);
    if (input.includeSources && includeBundledBooks) {
      await db.gdzBooks.bulkAdd(
        defaultGdzBooksForUser(userId, defaultBooks, defaultSources, createdAt),
      );
    }
  });
  return userId;
}

export async function deleteUserProfile(userId: string) {
  requireParentalFeature(userId, 'profileRemoval');
  const { prepareRemovalBackup } = await import('./backup');
  await prepareRemovalBackup(userId);
  await db.transaction("rw", db.tables, async () => {
    await Promise.all([
      db.answers.where("userId").equals(userId).delete(),
      db.bookmarks.where("userId").equals(userId).delete(),
      db.favorites.where("userId").equals(userId).delete(),
      db.notes.where("userId").equals(userId).delete(),
      db.history.where("userId").equals(userId).delete(),
      db.notificationHistory.where("userId").equals(userId).delete(),
      db.settings.where("userId").equals(userId).delete(),
      db.files.where("userId").equals(userId).delete(),
      db.schedules.where("userId").equals(userId).delete(),
      db.scheduleLessons.where("userId").equals(userId).delete(),
      db.bellSchedules.where("userId").equals(userId).delete(),
      db.bellPeriods.where("userId").equals(userId).delete(),
      db.scheduleExceptions.where("userId").equals(userId).delete(),
      db.homework.where("userId").equals(userId).delete(),
      db.focusSessions.where("userId").equals(userId).delete(),
      db.lessonReviews.where("userId").equals(userId).delete(),
      db.schoolCalendar.where("userId").equals(userId).delete(),
      db.schoolEvents.where("userId").equals(userId).delete(),
      db.books.where("userId").equals(userId).delete(),
      db.notebooks.where("userId").equals(userId).delete(),
      db.adminDrafts.where("userId").equals(userId).delete(),
      db.answerDrafts.where("userId").equals(userId).delete(),
      db.gdzBooks.where("userId").equals(userId).delete(),
      db.gdzSources.where("userId").equals(userId).delete(),
      db.subjects.where("userId").equals(userId).delete(),
      db.spaces.where("userId").equals(userId).delete(),
      db.news.where("userId").equals(userId).delete(),
      db.syncAccounts.where("userId").equals(userId).delete(),
      db.subgroups.where("userId").equals(userId).delete(),
      db.classmates.where("userId").equals(userId).delete(),
      db.teachers.where("userId").equals(userId).delete(),
      db.moods.where("userId").equals(userId).delete(),
      db.grades.where("userId").equals(userId).delete(),
      db.trash.where("userId").equals(userId).delete(),
      db.table('scheduleEdits').where('userId').equals(userId).delete(),
    ]);
    await db.users.delete(userId);
  });
  clearAnswerJournals(userId);
  // Remove per-profile browser state as well as IndexedDB records.
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index);
    if (key && (key.includes(userId) || key === `studyflow-lockout-${userId}`)) localStorage.removeItem(key);
  }
  if (sessionStorage.getItem("studyflow-unlocked-user") === userId) {
    sessionStorage.removeItem("studyflow-unlocked-user");
    window.dispatchEvent(new Event("studyflow-unlock"));
  }
  const { recoveryStore } = await import('./recoveryStore');
  await recoveryStore.points.where('userId').equals(userId).delete();
}
