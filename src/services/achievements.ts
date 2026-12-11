import { db } from "../database/db";
import type { Language } from "../types";

export type AchievementMetric =
  | "installedBooks"
  | "customSources"
  | "homeworkAdded"
  | "homeworkDone"
  | "pagesOpened"
  | "bookmarks"
  | "favorites"
  | "customSubjects"
  | "lessons"
  | "daysInApp"
  | "streak"
  | "profileComplete"
  | "calculatorUses"
  | "schoolEvents"
  | "moodEntries"
  | "teachers"
  | "recoveryConfigured"
  | "customNavigationGroups";

export type AchievementIcon =
  | "book"
  | "link"
  | "homework"
  | "check"
  | "reader"
  | "bookmark"
  | "heart"
  | "subject"
  | "calendar"
  | "medal"
  | "streak"
  | "calculator";

export type AchievementDifficulty = "easy" | "normal" | "hard" | "legendary" | "impossible";

type AchievementText = { uk: string; ru: string; en: string };

export interface AchievementDefinition {
  id: string;
  icon: AchievementIcon;
  difficulty: AchievementDifficulty;
  metric: AchievementMetric;
  goal: number;
  title: AchievementText;
  description: AchievementText;
}

export interface AchievementView extends AchievementDefinition {
  value: number;
  progress: number;
  unlockedAt?: string;
  unlocked: boolean;
}

export interface AchievementSnapshot {
  settingsId?: string;
  unlocked: Record<string, string>;
  achievements: AchievementView[];
}

export const achievementDefinitions: AchievementDefinition[] = [
  {
    id: "first-calculation",
    icon: "calculator",
    difficulty: "easy",
    metric: "calculatorUses",
    goal: 1,
    title: { uk: "Розрахунок", ru: "Расчёт", en: "Calculated" },
    description: { uk: "Виконайте перше обчислення в калькуляторі", ru: "Выполните первое вычисление в калькуляторе", en: "Complete your first calculation" },
  },
  {
    id: "first-book",
    icon: "book",
    difficulty: "easy",
    metric: "installedBooks",
    goal: 1,
    title: { uk: "Своя бібліотека", ru: "Своя библиотека", en: "Your library" },
    description: { uk: "Додайте перший підручник у Studelyx", ru: "Добавьте первый учебник в Studelyx", en: "Add your first textbook to Studelyx" },
  },
  {
    id: "own-source",
    icon: "link",
    difficulty: "normal",
    metric: "customSources",
    goal: 1,
    title: { uk: "Дослідник джерел", ru: "Исследователь источников", en: "Source explorer" },
    description: { uk: "Додайте власне джерело ГДЗ", ru: "Добавьте собственный источник ГДЗ", en: "Add your own answer source" },
  },
  {
    id: "first-homework",
    icon: "homework",
    difficulty: "easy",
    metric: "homeworkAdded",
    goal: 1,
    title: { uk: "Записано!", ru: "Записано!", en: "Written down!" },
    description: { uk: "Створіть перше домашнє завдання", ru: "Создайте первое домашнее задание", en: "Create your first homework task" },
  },
  {
    id: "homework-master-100",
    icon: "check",
    difficulty: "legendary",
    metric: "homeworkDone",
    goal: 100,
    title: { uk: "Майстер домашніх завдань", ru: "Мастер домашних заданий", en: "Homework master" },
    description: { uk: "Виконайте 100 домашніх завдань", ru: "Выполните 100 домашних заданий", en: "Complete 100 homework tasks" },
  },
  {
    id: "page-turner-1000",
    icon: "reader",
    difficulty: "impossible",
    metric: "pagesOpened",
    goal: 1000,
    title: { uk: "Гортач сторінок", ru: "Листатель страниц", en: "Page turner" },
    description: { uk: "Відкрийте 1000 сторінок підручників", ru: "Откройте 1000 страниц учебников", en: "Open 1,000 textbook pages" },
  },
  {
    id: "bookmark",
    icon: "bookmark",
    difficulty: "normal",
    metric: "bookmarks",
    goal: 1,
    title: { uk: "Не загубиться", ru: "Не потеряется", en: "Saved for later" },
    description: { uk: "Додайте першу закладку", ru: "Добавьте первую закладку", en: "Add your first bookmark" },
  },
  {
    id: "collector-25",
    icon: "heart",
    difficulty: "hard",
    metric: "favorites",
    goal: 25,
    title: { uk: "Колекціонер", ru: "Коллекционер", en: "Collector" },
    description: { uk: "Збережіть 25 матеріалів в обраному", ru: "Сохраните 25 материалов в избранном", en: "Save 25 items to favorites" },
  },
  {
    id: "own-subject",
    icon: "subject",
    difficulty: "normal",
    metric: "customSubjects",
    goal: 1,
    title: { uk: "Свій предмет", ru: "Свой предмет", en: "Your subject" },
    description: { uk: "Створіть власний предмет", ru: "Создайте собственный предмет", en: "Create a custom subject" },
  },
  {
    id: "week-planned-20",
    icon: "calendar",
    difficulty: "hard",
    metric: "lessons",
    goal: 20,
    title: { uk: "Тиждень під контролем", ru: "Неделя под контролем", en: "Week under control" },
    description: { uk: "Додайте 20 уроків до розкладу", ru: "Добавьте 20 уроков в расписание", en: "Add 20 lessons to your schedule" },
  },
  {
    id: "medal-wood",
    icon: "medal",
    difficulty: "normal",
    metric: "daysInApp",
    goal: 180,
    title: { uk: "Дерев'яна медаль", ru: "Деревянная медаль", en: "Wooden medal" },
    description: { uk: "Користуйтеся застосунком 180 днів", ru: "Пользуйтесь приложением 180 дней", en: "Use the app for 180 days" },
  },
  {
    id: "medal-bronze",
    icon: "medal",
    difficulty: "hard",
    metric: "daysInApp",
    goal: 365,
    title: { uk: "Бронзова медаль", ru: "Бронзовая медаль", en: "Bronze medal" },
    description: { uk: "Користуйтеся застосунком 365 днів", ru: "Пользуйтесь приложением 365 дней", en: "Use the app for 365 days" },
  },
  {
    id: "medal-silver",
    icon: "medal",
    difficulty: "legendary",
    metric: "daysInApp",
    goal: 730,
    title: { uk: "Срібна медаль", ru: "Серебряная медаль", en: "Silver medal" },
    description: { uk: "Користуйтеся застосунком 730 днів", ru: "Пользуйтесь приложением 730 дней", en: "Use the app for 730 days" },
  },
  {
    id: "medal-gold",
    icon: "medal",
    difficulty: "impossible",
    metric: "daysInApp",
    goal: 1095,
    title: { uk: "Золота медаль", ru: "Золотая медаль", en: "Gold medal" },
    description: { uk: "Користуйтеся застосунком 1095 днів", ru: "Пользуйтесь приложением 1095 дней", en: "Use the app for 1095 days" },
  },
  {
    id: "profile-complete",
    icon: "medal",
    difficulty: "normal",
    metric: "profileComplete",
    goal: 1,
    title: { uk: "Це справді я", ru: "Это действительно я", en: "This is me" },
    description: { uk: "Заповніть дату народження та додайте фото профілю", ru: "Заполните дату рождения и добавьте фото профиля", en: "Add your birthday and a profile photo" },
  },
  {
    id: "first-school-event",
    icon: "calendar",
    difficulty: "easy",
    metric: "schoolEvents",
    goal: 1,
    title: { uk: "Є план", ru: "Есть план", en: "A plan is born" },
    description: { uk: "Створіть першу подію в навчальному календарі", ru: "Создайте первое событие в учебном календаре", en: "Create your first school calendar event" },
  },
  {
    id: "first-mood-entry",
    icon: "heart",
    difficulty: "easy",
    metric: "moodEntries",
    goal: 1,
    title: { uk: "Як я себе почуваю", ru: "Как я себя чувствую", en: "How I feel" },
    description: { uk: "Збережіть перший запис у щоденнику настрою", ru: "Сохраните первую запись в дневнике настроения", en: "Save your first mood diary entry" },
  },
  {
    id: "first-teacher",
    icon: "subject",
    difficulty: "normal",
    metric: "teachers",
    goal: 1,
    title: { uk: "Учительська", ru: "Учительская", en: "Teachers' room" },
    description: { uk: "Додайте першого вчителя до довідника", ru: "Добавьте первого учителя в справочник", en: "Add your first teacher to the directory" },
  },
  {
    id: "recovery-ready",
    icon: "check",
    difficulty: "normal",
    metric: "recoveryConfigured",
    goal: 1,
    title: { uk: "Доступ захищено", ru: "Доступ защищён", en: "Access protected" },
    description: { uk: "Налаштуйте захист і спосіб відновлення доступу", ru: "Настройте защиту и способ восстановления доступа", en: "Configure app protection and an access recovery method" },
  },
  {
    id: "custom-navigation",
    icon: "subject",
    difficulty: "normal",
    metric: "customNavigationGroups",
    goal: 1,
    title: { uk: "Свій порядок", ru: "Свой порядок", en: "Your own order" },
    description: { uk: "Створіть власну категорію бічного меню", ru: "Создайте собственную категорию бокового меню", en: "Create a custom sidebar category" },
  },
  ...([3, 7, 14, 30, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000] as const).map((goal): AchievementDefinition => ({
    id: `streak-${goal}`,
    icon: "streak",
    difficulty: goal < 7 ? "easy" : goal < 30 ? "normal" : goal < 100 ? "hard" : goal < 500 ? "legendary" : "impossible",
    metric: "streak",
    goal,
    title: {
      uk: goal === 1000 ? "Легенда Studelyx" : `Серія ${goal}`,
      ru: goal === 1000 ? "Легенда Studelyx" : `Серия ${goal}`,
      en: goal === 1000 ? "Studelyx legend" : `${goal}-day streak`,
    },
    description: {
      uk: `Заходьте до Studelyx ${goal} ${goal === 3 ? "дні" : "днів"} поспіль`,
      ru: `Заходите в Studelyx ${goal} ${goal === 3 ? "дня" : "дней"} подряд`,
      en: `Open Studelyx for ${goal} days in a row`,
    },
  })),
];

export function achievementText(text: AchievementText, language: Language) {
  return language === "uk" ? text.uk : language === "ru" ? text.ru : text.en;
}

export async function getAchievementSnapshot(userId: string): Promise<AchievementSnapshot> {
  const [user, settings, books, sources, homework, pagesOpened, bookmarks, favorites, subjects, lessons, schoolEvents, moods, teachers] = await Promise.all([
    db.users.get(userId),
    db.settings.where("userId").equals(userId).first(),
    db.books.where("userId").equals(userId).toArray(),
    db.gdzSources.where("userId").equals(userId).toArray(),
    db.homework.where("userId").equals(userId).toArray(),
    db.history.where("userId").equals(userId).filter((item) => item.type === "page").count(),
    db.bookmarks.where("userId").equals(userId).count(),
    db.favorites.where("userId").equals(userId).toArray(),
    db.subjects.where("userId").equals(userId).toArray(),
    db.scheduleLessons.where("userId").equals(userId).toArray(),
    db.schoolEvents.where("userId").equals(userId).count(),
    db.moods.where("userId").equals(userId).count(),
    db.teachers.where("userId").equals(userId).count(),
  ]);
  const metrics: Record<AchievementMetric, number> = {
    installedBooks: books.filter((book) => book.sourceType !== "bundled").length,
    customSources: sources.filter((source) => !source.builtIn).length,
    homeworkAdded: homework.length,
    homeworkDone: homework.filter((item) => item.status === "done").length,
    pagesOpened,
    bookmarks,
    favorites: favorites.length,
    customSubjects: subjects.filter((s) => s.custom).length,
    lessons: lessons.length,
    daysInApp: user?.createdAt ? Math.floor((Date.now() - new Date(user.createdAt).getTime()) / (1000 * 60 * 60 * 24)) : 0,
    streak: settings?.currentStreak ?? 0,
    profileComplete: user?.birthDate && user.avatarImage ? 1 : 0,
    calculatorUses: settings?.calculatorUses ?? 0,
    schoolEvents,
    moodEntries: moods,
    teachers,
    recoveryConfigured: user?.lockCredentialHash && (
      (user.securityQuestions?.length ?? 0) >= 3 ||
      (user.recoveryCodeHashes?.length ?? 0) > 0 ||
      Boolean(user.recoveryFileHash)
    ) ? 1 : 0,
    customNavigationGroups: Math.max(0, (settings?.navigationGroups?.length ?? 2) - 2),
  };
  const unlocked = settings?.unlockedAchievements ?? {};
  return {
    settingsId: settings?.id,
    unlocked,
    achievements: achievementDefinitions.map((definition) => {
      const value = metrics[definition.metric];
      return {
        ...definition,
        value,
        progress: Math.min(1, value / definition.goal),
        unlockedAt: unlocked[definition.id],
        unlocked: Boolean(unlocked[definition.id]),
      };
    }),
  };
}
