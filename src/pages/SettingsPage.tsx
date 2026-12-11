import { PhoneWidgetsCard } from '../components/PhoneWidgetsCard';
import { androidApp } from '../config/android';
import {LessonCallPhone} from '../components/LessonCallPhone';
import { ShortcutSettings } from '../components/ShortcutSettings'
import { matchesShortcut, profileShortcuts } from '../services/appShortcuts'
import { Switch } from '../components/Switch'
import {SettingsCanvas} from '../components/SettingsCanvas'
import {WeatherSettings} from '../components/WeatherSettings'
import type {LayoutEditorController} from '../components/HomeLayoutEditor'
import { useLiveQuery } from "dexie-react-hooks";
import { HomeworkDebtSettings } from '../components/HomeworkDebtSettings';
import './SettingsWorkspace.css';
import { ScheduleSettingsDialog } from '../components/ScheduleSettingsDialog';
import {LessonAutoOpenSettings} from '../components/LessonAutoOpen';
import { ScheduleCategories, scheduleCategories } from '../components/SettingsCategories';
import { ScheduleShareDialog } from '../components/ScheduleShareDialog';
import { commitSchedule, scheduleDiff } from '../services/scheduleHistory';
import { TransientNotice, useTransientNotice } from '../components/TransientNotice';
import { searchSettings, settingSearchTargets, settingTargetUrl } from '../services/settingsSearch';
import { GhostModeFields } from "../components/GhostModeFields";
import { SocialPolicyDraft } from '../components/SocialPolicyDraft';
import { ProfileAgeFields } from '../components/ProfileAgeFields';
import { ProfileSchoolYear } from '../components/ProfileSchoolYear';
import { requireParentalFeature } from '../services/parentalControl';
import { Capacitor } from "@capacitor/core";
import {
  Bell,
  ArrowLeft,
  Settings2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Cloud,
  Database,
  Download,
  Eye,
  EyeOff,
  Flame,
  ImagePlus,
  Info,
  Languages,
  Link2,
  LockKeyhole,
  Medal,
  MessageCircle,
  Palette,
  RotateCcw,
  Rocket,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  UserPlus,
  X,
} from "lucide-react";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { SupportPage } from "./SupportPage";
import { DesktopBackgroundCard } from "../components/DesktopBackgroundCard";
import { DiscordPresenceCard } from "../components/DiscordPresenceCard";
import {settingsReturnPath} from '../services/settingsReturn';
import {BestSubjectSummary} from '../components/BestSubjectSummary';
import {UniversalImport} from '../components/UniversalImport';
import {DownloadLocationSettings} from '../components/DownloadLocationSettings';
import {TestProfileCard} from '../components/TestProfileCard';
import { AvatarCropper } from "../components/AvatarCropper";
import { AvatarPicker } from "../components/AvatarPicker";
import { CloudSyncCard } from "../components/CloudSyncCard";
import { ColorPicker } from "../components/ColorPicker";
import { DesignLibrary } from '../components/DesignLibrary';
import { AppearanceAssetsEditor } from '../components/AppearanceAssetsEditor';
import { AppearancePreview } from '../components/AppearancePreview';
import {captureAppearance,logoSource,type AppearanceThemeData} from '../services/appearanceThemesModel';
import {captureNavigation,layoutSettings} from '../services/designPresetsModel';
import { normalizeSoundSet } from '../services/soundSets';
import { normalizeHomeAudio } from '../services/homeAudio';
import { discardSoundUploads } from '../services/appearanceAssets';
import { changeAppearanceLibrary } from '../services/appearanceLibrary';
import { GdzSourcesCard } from "../components/GdzSourcesCard";
import { LockSettingsCard } from "../components/LockSettingsCard";
import { Modal } from "../components/Modal";
import { TeamsConnectionCard } from "../components/TeamsConnectionCard";
import { TelegramNewsCard } from "../components/TelegramNewsCard";
import { UserAvatar } from "../components/UserAvatar";
import { db, resetDatabase } from "../database/db";
import { useTranslation } from "../i18n";
import { subscribeToPush } from "../services/notifications";
import {DesktopNotificationSettings} from '../components/DesktopNotificationSettings';
import {
  downloadBackup,
  exportFullBackup,
  importFullBackup,
} from "../services/backup";
import { deleteUserProfile } from "../services/setup";
import { dashboardDocumentFromSettings, normalizeDashboardCanvas } from "../services/dashboardCanvas";
import { resolveAppFontFamily } from "../services/fonts";
import { getAchievementSnapshot } from "../services/achievements";
import { profileAge, profileInitials, validateAgeDetails } from "../services/profile";
import { changeThemeWithCircle } from "../services/themeTransition";
import { prepareAttachedImage } from "../services/imageAttachments";
import { subscribePublishedAdminContent, type AdminContentEntry } from "../services/contentAdmin";
import { useAppStore } from "../store/useAppStore";
import type { AppIconVariant, DashboardItemId, DashboardPlacement, DashboardSectionId, DashboardWidgetId, DashboardWidgetSize, Language, PrivacyAudience, ThemeMode, UserPresenceStatus, UserSettings } from "../types";
import { STUDELYX_THEME } from "../config/brand";
import { firebaseAuth } from "../services/firebase";
import { assertUsernameAvailable, publishLocalProfile } from "../services/userDirectory";
import { socialUserId } from "../services/ghostMode";

type UpdateViewState =
  | "idle"
  | "checking"
  | "available"
  | "downloading"
  | "downloaded"
  | "not-available"
  | "dev-mode"
  | "error";

type ChangelogLocale = "uk" | "ru" | "en";

interface ChangelogRelease {
  id: string;
  version: string;
  code: string;
  date: string;
  current?: boolean;
  content: Record<ChangelogLocale, { title: string; changes: string[] }>;
}

const CHANGELOG_RELEASES: ChangelogRelease[] = [
  {
    id: "v105rc1", version: "1.0.5 RC1", code: "01.09a26_1.0.5_RC1", date: "01.09.2026", current: true,
    content: {
      uk: { title: "Studelyx 1.0.5 RC1 — Privacy, Friends & Background", changes: ["Об’єднано захист і приватність, додано налаштовуваний режим привида та локальний батьківський контроль до 13 років", "Додано статус мережі на аватарі з урахуванням приватності та режиму «Не турбувати»", "@ім’я стало необов’язковим і змінюється не частіше одного разу на 30 днів; пошук працює також за постійним ST-ID", "Перероблено центр друзів: друзі, запити, додавання, групи та чорний список в одному вікні", "Додано скарги на користувачів, дописи й коментарі, правила перед першою публікацією та вхідні адміністратора", "Додано попередження, обмеження й журнал соціальних подій у панелі адміністратора", "Спільні дописи, коментарі, групи й членство підключено до серверної корзини з відновленням і журналом дій", "Додано безкоштовний сервер спільноти Cloudflare Worker з перевіркою прав, лімітами та стабільними ID", "Додано вхід через GitHub і Discord; недоступні платні або незавершені способи приховано", "Додано системний трей, автозапуск, фонові перевірки та окреме тестове вікно другого акаунта", "Додано добровільний Discord Rich Presence без передавання приватних навчальних даних", "Оновлено шпаргалки, досягнення, розклад, картки вчителів/однокласників, кольорову палітру та інші елементи інтерфейсу"] },
      ru: { title: "Studelyx 1.0.5 RC1 — Privacy, Friends & Background", changes: ["Объединены защита и приватность, добавлены настраиваемый режим призрака и локальный родительский контроль до 13 лет", "Добавлен сетевой статус на аватаре с учётом приватности и режима «Не беспокоить»", "@имя стало необязательным и меняется не чаще одного раза в 30 дней; поиск работает также по постоянному ST-ID", "Переработан центр друзей: друзья, запросы, добавление, группы и чёрный список в одном окне", "Добавлены жалобы на пользователей, посты и комментарии, правила перед первой публикацией и входящие администратора", "Добавлены предупреждения, ограничения и журнал социальных событий в панели администратора", "Общие посты, комментарии, группы и членство подключены к серверной корзине с восстановлением и журналом действий", "Добавлен бесплатный сервер сообщества Cloudflare Worker с проверкой прав, лимитами и стабильными ID", "Добавлены вход через GitHub и Discord; недоступные платные или незавершённые способы скрыты", "Добавлены системный трей, автозапуск, фоновые проверки и отдельное тестовое окно второго аккаунта", "Добавлен добровольный Discord Rich Presence без передачи личных учебных данных", "Обновлены шпаргалки, достижения, расписание, карточки учителей/одноклассников, цветовая палитра и другие элементы интерфейса"] },
      en: { title: "Studelyx 1.0.5 RC1 — Privacy, Friends & Background", changes: ["Unified privacy and protection with configurable ghost mode and local parental controls until age 13", "Added privacy-aware presence badges and Do Not Disturb state", "Made @username optional and changeable every 30 days, with permanent ST-ID search", "Rebuilt the friends hub with friends, requests, discovery, groups and blocked users", "Added user/post/comment reports, first-publish rules and an admin inbox", "Added warnings, restrictions and social event auditing for administrators", "Connected shared posts, comments, groups and memberships to recoverable server trash", "Added a free Cloudflare Worker community service with rights checks, limits and stable IDs", "Added GitHub and Discord login while hiding unfinished or paid providers", "Added system tray, startup, background checks and an isolated second-account test window", "Added opt-in Discord Rich Presence without private learning data", "Polished cheat sheets, achievements, schedules, people cards, color controls and other interface areas"] },
    },
  },
  {
    id: "v104", version: "1.0.4_1", code: "29.08a26_1.0.4_1", date: "29.08.2026",
    content: {
      uk: { title: "Studelyx 1.0.4 — Community & Reliability", changes: ["Виправлено калькулятор дат, наукові операції, графіки, системи числення та точність конвертерів", "Виправлено отримання коду входу Microsoft Teams", "Збереження токенів і захисту зроблено стійким до перезапуску", "Додано повні картки вчителів і однокласників із приватністю контактів", "Додано відповіді на коментарі та модерацію публікацій", "Додано вхід через Google, Microsoft, Facebook, відновлення через email і прив’язаний номер телефону", "Додано публічні @username, пошук користувачів, друзів і відкриту навчальну статистику", "Додано призначення адміністраторів за @username та статистику хмарних профілів", "Telegram-бот може публікувати повідомлення у вибраний спільний клас Studelyx", "Посилено правила Firebase для профілів, ролей, коментарів і підтримки", "Виправлено фото звітів, очищення форм, аватари перемикання профілю, переповнення налаштувань і повторювані звуки"] },
      ru: { title: "Studelyx 1.0.4 — Community & Reliability", changes: ["Исправлены калькулятор дат, научные операции, графики, системы счисления и точность конвертеров", "Исправлено получение кода входа Microsoft Teams", "Сохранение токенов и защиты сделано устойчивым к перезапуску", "Добавлены полные карточки учителей и одноклассников с приватностью контактов", "Добавлены ответы на комментарии и модерация публикаций", "Добавлены вход через Google, Microsoft, Facebook, восстановление по email и привязанному номеру телефона", "Добавлены публичные @username, поиск пользователей, друзья и открытая учебная статистика", "Добавлены назначение администраторов по @username и статистика облачных профилей", "Telegram-бот может публиковать сообщения в выбранный общий класс Studelyx", "Усилены правила Firebase для профилей, ролей, комментариев и поддержки", "Исправлены фото отчётов, очистка форм, аватары переключения профиля, переполнение настроек и повторяющиеся звуки"] },
      en: { title: "Studelyx 1.0.4 — Community & Reliability", changes: ["Fixed date, scientific, graphing and programmer calculators and converter precision", "Fixed Microsoft Teams device-code delivery", "Made protected token and lock settings persistent across restarts", "Added detailed teacher and classmate cards with contact privacy", "Added comment replies and content moderation", "Added Google, Microsoft and Facebook sign-in plus email and linked-phone recovery", "Added public @usernames, user search, friends and public learning statistics", "Added admin grants by @username and cloud profile metrics", "Telegram can publish messages into a selected shared Studelyx class", "Hardened Firebase rules for profiles, roles, comments and support", "Fixed report photos, form clearing, profile chooser avatars, settings overflow and looping sounds"] },
    },
  },
  {
    id: "v103", version: "1.0.3", code: "25.08a26_1.0.3C", date: "25.08.2026",
    content: {
      uk: { title: "Studelyx 1.0.3 — Stability & Profiles", changes: ["Завершено ребрендинг Studelyx і оновлено основну іконку", "Додано профілі Google/Firebase, основний профіль і швидке перемикання", "Розширено картки вчителів, однокласників, оцінок та імпорт підручників", "Додано хронологію активності, покращений пошук і відкладення оновлень", "Оновлено PDF.js та інші залежності безпеки", "Виправлено зламане компонування головного екрана після експериментального редактора", "Повне видалення профілю очищає всі локальні дані та повертає до привітання, якщо профілів не залишилося"] },
      ru: { title: "Studelyx 1.0.3 — Stability & Profiles", changes: ["Завершён ребрендинг Studelyx и обновлена основная иконка", "Добавлены профили Google/Firebase, основной профиль и быстрое переключение", "Расширены карточки учителей, одноклассников, оценок и импорт учебников", "Добавлены хронология активности, улучшенный поиск и отсрочка обновлений", "Обновлены PDF.js и другие компоненты безопасности", "Исправлена сломанная компоновка главного экрана после экспериментального редактора", "Полное удаление профиля очищает все локальные данные и возвращает к приветствию, если профилей не осталось"] },
      en: { title: "Studelyx 1.0.3 — Stability & Profiles", changes: ["Completed the Studelyx rebrand and refreshed the primary icon", "Added Google/Firebase profiles, a primary profile and quick switching", "Expanded teachers, classmates, grades and textbook import", "Added activity timeline, improved search and update deferral", "Updated PDF.js and other security dependencies", "Fixed broken Home layouts left by the experimental editor", "Full profile deletion now clears all local data and returns to onboarding when no profiles remain"] },
    },
  },
  {
    id: "v102", version: "1.0.2", code: "19.08a26_1.0.2", date: "19.08.2026",
    content: {
      uk: { title: "Protection & Interface Polish", changes: ["Виправлено збереження захисту з ключами або файлом без обов’язкових контрольних запитань", "Додано застосування змін безпосередньо в єдиному редакторі інтерфейсу", "Категорії бічного меню тепер можна видаляти без втрати пунктів", "Виправлено постійне відображення фото профілю та літери-заповнювача", "Прибрано зайвий блок фону карток у палітрі інтерфейсу", "Додано досягнення для планувальника, щоденника настрою, вчителів, захисту й власної навігації"] },
      ru: { title: "Protection & Interface Polish", changes: ["Исправлено сохранение защиты с ключами или файлом без обязательных контрольных вопросов", "Добавлено применение изменений прямо в едином редакторе интерфейса", "Категории бокового меню теперь можно удалять без потери пунктов", "Исправлено постоянное отображение фото профиля и буквы-заполнителя", "Убран лишний блок фона карточек в палитре интерфейса", "Добавлены достижения для планировщика, дневника настроения, учителей, защиты и своей навигации"] },
      en: { title: "Protection & Interface Polish", changes: ["Fixed lock setup with recovery keys or a file without mandatory security questions", "Added applying changes directly inside the unified interface editor", "Sidebar categories can now be deleted without losing navigation items", "Fixed persistent profile photo and initial fallback rendering", "Removed the redundant card-background block from the interface palette", "Added achievements for planning, mood tracking, teachers, security and custom navigation"] },
    },
  },
  {
    id: "v101", version: "1.0.1", code: "17.08a26_1.0.1", date: "17.08.2026",
    content: {
      uk: { title: "Windows Welcome Input Hotfix", changes: ["Виправлено введення імені та літери класу на екрані першого запуску", "Після запуску й оновлення Windows-вікно тепер гарантовано отримує фокус клавіатури", "Поля профілю автоматично повертають фокус після анімації переходу", "Декоративні шари більше не можуть перекривати елементи введення", "Екран налаштування профілю можна прокручувати на невеликих дисплеях"] },
      ru: { title: "Windows Welcome Input Hotfix", changes: ["Исправлен ввод имени и буквы класса на экране первого запуска", "После запуска и обновления Windows-окно теперь гарантированно получает фокус клавиатуры", "Поля профиля автоматически возвращают фокус после анимации перехода", "Декоративные слои больше не могут перекрывать элементы ввода", "Экран настройки профиля можно прокручивать на небольших дисплеях"] },
      en: { title: "Windows Welcome Input Hotfix", changes: ["Fixed name and class-letter input during first-run setup", "The Windows window now reliably receives keyboard focus after launch and update", "Profile fields restore focus after the transition animation", "Decorative layers can no longer cover form controls", "The profile setup screen can scroll on smaller displays"] },
    },
  },
  {
    id: "v100", version: "1.0.0", code: "17.08a26_1.0.0", date: "17.08.2026",
    content: {
      uk: { title: "Smart Answers & Creator Tools", changes: ["Додано багатофункціональний калькулятор зі звичайним і докладним режимами", "Калькулятор підтримує клавіатуру й NumPad, прибрано початковий приклад і розтягнуту кнопку дорівнює", "Відновлено вбудований журнал оновлень з усіма версіями та окремим вікном подробиць", "Міні-адмінка публікує спільні новини через Firebase", "Новини класу та новини застосунку розділено на вкладки", "Редактор головного екрана тимчасово позначено як функцію в розробці", "Додано змінювану форму та розмір області кадрування аватара", "Пошук GIF переведено на офіційний GIPHY Web SDK", "Додано вибір іконки Studelyx: Classic, Cloud, Pixel і Light", "Виправлено застосування заокруглення до карток і елементів керування"] },
      ru: { title: "Smart Answers & Creator Tools", changes: ["Добавлен многофункциональный калькулятор с обычным и подробным режимами", "Калькулятор поддерживает клавиатуру и NumPad, убраны начальный пример и растянутая кнопка равно", "Восстановлен встроенный журнал обновлений со всеми версиями и отдельным окном подробностей", "Мини-админка публикует общие новости через Firebase", "Новости класса и новости приложения разделены на вкладки", "Редактор главного экрана временно отмечен как функция в разработке", "Добавлены изменяемая форма и размер области кадрирования аватара", "Поиск GIF переведён на официальный GIPHY Web SDK", "Добавлен выбор иконки Studelyx: Classic, Cloud, Pixel и Light", "Исправлено применение закругления к карточкам и элементам управления"] },
      en: { title: "Smart Answers & Creator Tools", changes: ["Added a multifunction calculator with normal and detailed modes", "Added keyboard and NumPad control and removed the initial example and stretched equals key", "Restored the built-in release journal with every version and a dedicated details window", "The mini admin now publishes shared news through Firebase", "Class news and app news now have separate tabs", "The Home editor is temporarily marked as in development", "Added resizable square and circular avatar crop areas", "Moved GIF search to the official GIPHY Web SDK", "Added Classic, Cloud, Pixel and Light Studelyx icons", "Fixed corner-radius application across cards and controls"] },
    },
  },
  {
    id: "v096", version: "0.9.6", code: "17.08a26_0.9.6", date: "17.08.2026",
    content: {
      uk: { title: "Compact Home & Profile Safety", changes: ["Серію перенесено в компактний вогник у правому верхньому куті з тижневою панеллю", "Додано конструктор головного екрана: порядок, розмір і приховування дати, часу, погоди та серії", "Ущільнено палітру кольорів і список мов", "Оновлено студію аватара без темної круглої маски", "Додано завантаження власних GIF, нещодавні аватари та пошук GIPHY", "Після трьох неправильних ключів вмикається тимчасове блокування з таймером", "Повторні блокування стають довшими, а правильний ключ скидає лічильник"] },
      ru: { title: "Compact Home & Profile Safety", changes: ["Серия перенесена в компактный огонёк в правом верхнем углу с недельной панелью", "Добавлен конструктор главного экрана: порядок, размер и скрытие даты, времени, погоды и серии", "Уплотнены палитра цветов и список языков", "Обновлена студия аватара без дешёвой тёмной круглой маски", "Добавлены загрузка своих GIF, недавние аватары и поиск GIPHY", "После трёх неправильных ключей включается временная блокировка с таймером", "Повторные блокировки становятся длиннее, а правильный ключ сбрасывает счётчик"] },
      en: { title: "Compact Home & Profile Safety", changes: ["Moved streaks into a compact top-right fire menu with a weekly panel", "Added a Home builder for ordering, resizing and hiding date, time, weather and streak widgets", "Made the color palette and language list denser", "Redesigned the avatar studio without the dark circular mask", "Added local GIF upload, recent avatars and GIPHY search", "Three wrong keys now trigger a timed lockout", "Repeated lockouts grow longer and a correct key resets the counter"] },
    },
  },
  {
    id: "v095", version: "0.9.5", code: "17.08a26_0.9.5", date: "17.08.2026",
    content: {
      uk: { title: "Streaks & Academic Polish", changes: ["Літні канікули тепер повністю приховують семестр, а майстер нового року автоматично з’являється після їх завершення", "Ущільнено картки навчального року, подій, вигляду та оновлень", "Персоналізація тепер завжди відкрита в налаштуваннях без зайвої кнопки", "Виправлено прапори мов, незалежні зразки шрифтів, курсивне й нахилене накреслення", "Додано анімовану перевірку оновлень і різні кольори станів", "Додано поточні дату й час на головну", "Додано серію відвідувань із тижнем, анімацією, трьома заморозками та нагородами", "Додано досягнення серії від 3 до 1000 днів і відображення серії у профілі"] },
      ru: { title: "Streaks & Academic Polish", changes: ["Летние каникулы теперь полностью скрывают семестр, а мастер нового года автоматически появляется после их окончания", "Уплотнены карточки учебного года, событий, внешнего вида и обновлений", "Персонализация теперь всегда открыта в настройках без лишней кнопки", "Исправлены флаги языков, независимые примеры шрифтов, курсивное и наклонное начертания", "Добавлена анимированная проверка обновлений и разные цвета состояний", "Добавлены текущие дата и время на главную", "Добавлена серия посещений с неделей, анимацией, тремя заморозками и наградами", "Добавлены достижения серии от 3 до 1000 дней и отображение серии в профиле"] },
      en: { title: "Streaks & Academic Polish", changes: ["Summer vacation now hides semester status and the new-year wizard appears automatically after it ends", "Made academic, event, appearance and update cards denser", "Personalization is now always visible without an extra launcher button", "Fixed language flags, isolated font previews, italic and oblique variants", "Added animated update checks with distinct status colors", "Added live date and time to Home", "Added weekly visit streaks, animations, three freezes and freeze rewards", "Added streak achievements from 3 to 1,000 days and profile streak status"] },
    },
  },
  {
    id: "v090", version: "0.9.0", code: "17.08a26_0.9.0", date: "17.08.2026",
    content: {
      uk: { title: "Academic Year Update", changes: ["Додано події з датою початку й завершення та живими лічильниками", "Studelyx автоматично визначає перший і другий семестр", "Додано святкову анімацію початку другого семестру", "На головній показується поточний семестр і відлік до найближчих канікул", "Додано анімований майстер переходу до наступного класу", "Під час переходу можна окремо залишити або очистити підручники, ГДЗ, матеріали, завдання та розклад", "Події навчального року додано до резервних копій і синхронізації"] },
      ru: { title: "Academic Year Update", changes: ["Добавлены события с датой начала и окончания и живыми счётчиками", "Studelyx автоматически определяет первый и второй семестр", "Добавлена праздничная анимация начала второго семестра", "На главной показываются текущий семестр и отсчёт до ближайших каникул", "Добавлен анимированный мастер перехода в следующий класс", "При переходе можно отдельно оставить или очистить учебники, ГДЗ, материалы, задания и расписание", "События учебного года добавлены в резервные копии и синхронизацию"] },
      en: { title: "Academic Year Update", changes: ["Added ranged events with live start, elapsed and remaining-day counters", "Studelyx now detects the first and second semester automatically", "Added a celebration when the second semester starts", "Home now shows the current semester and the countdown to the next vacation", "Added an animated next-grade setup wizard", "Books, answer sources, materials, homework and schedule can be kept or cleared separately", "Academic events are included in backups and synchronization"] },
    },
  },
  {
    id: "v085", version: "0.8.5", code: "17.08a26_0.8.5", date: "17.08.2026",
    content: {
      uk: { title: "Windows Gray Screen Hotfix", changes: ["Виправлено сірий екран після оновлення поверх попередньої версії", "PWA Service Worker більше не додається до Windows-збірки", "Під час першого запуску очищається лише застаріла реєстрація Service Worker без втрати профілю, підручників і розкладу", "Якщо інтерфейс не запуститься, Studelyx покаже аварійний екран замість порожнього вікна", "До журналу запуску додано помилки preload та інтерфейсу"] },
      ru: { title: "Windows Gray Screen Hotfix", changes: ["Исправлен серый экран после обновления поверх предыдущей версии", "PWA Service Worker больше не добавляется в Windows-сборку", "При первом запуске очищается только устаревшая регистрация Service Worker без потери профиля, учебников и расписания", "Если интерфейс не запустится, Studelyx покажет аварийный экран вместо пустого окна", "В журнал запуска добавлены ошибки preload и интерфейса"] },
      en: { title: "Windows Gray Screen Hotfix", changes: ["Fixed the gray screen after updating an existing Windows installation", "The PWA Service Worker is no longer included in Windows builds", "The first launch removes only the stale Service Worker registration without touching profiles, books or schedules", "Studelyx now shows a recovery screen instead of an endless empty window", "Startup logs now include preload and renderer errors"] },
    },
  },
  {
    id: "v084", version: "0.8.4", code: "17.08a26_0.8.4", date: "17.08.2026",
    content: {
      uk: { title: "Unified Personalization", changes: ["Прибрано спливний мініпрофіль — картка користувача одразу відкриває налаштування профілю", "Вік, медаль рангу та прогрес досягнень перенесено до компактної картки профілю без порожніх колонок", "Колір, градієнт, вбудовані та власні шрифти зібрано в одному меню персоналізації", "Окремий рядок акцентного кольору замінено компактною кнопкою персоналізації", "Додано звичайне, жирне, курсивне та нахилене накреслення шрифту", "До меню додано вкладку екрана з темою, розміром тексту та масштабом інтерфейсу", "Підготовлено ручну перевірку, завантаження та встановлення оновлень із прогресом"] },
      ru: { title: "Unified Personalization", changes: ["Удалён всплывающий мини-профиль — карточка пользователя сразу открывает настройки профиля", "Возраст, медаль ранга и прогресс достижений перенесены в компактную карточку профиля без пустых колонок", "Цвет, градиент, встроенные и свои шрифты собраны в одном меню персонализации", "Отдельная строка акцентного цвета заменена компактной кнопкой персонализации", "Добавлены обычное, жирное, курсивное и наклонное начертания шрифта", "В меню добавлена вкладка экрана с темой, размером текста и масштабом интерфейса", "Подготовлена ручная проверка, загрузка и установка обновлений с прогрессом"] },
      en: { title: "Unified Personalization", changes: ["Removed the mini-profile popover; the user card now opens Profile settings directly", "Moved age, rank medal and achievement progress into a compact Profile card without empty columns", "Combined color, gradient, built-in fonts and custom fonts into one personalization menu", "Replaced the separate accent-color row with one compact personalization button", "Added regular, bold, italic and oblique font variants", "Added a Display tab with theme, text size and interface scale", "Prepared manual update checks, downloads, progress and confirmed installation"] },
    },
  },
  {
    id: "v083", version: "0.8.3", code: "17.08a26_0.8.3", date: "17.08.2026",
    content: {
      uk: { title: "Stability & Recovery Patch", changes: ["Виправлено причини сірого вікна під час запуску та додано зрозумілий аварійний екран", "Додано локальний журнал помилок запуску без видалення даних", "Відновлено стабільну адресу локального сховища та пошук попередніх даних IndexedDB", "Повторний запуск підіймає вже відкрите вікно Studelyx замість створення другого", "Повністю відновлено історію оновлень від перших етапів розробки", "Ущільнено профіль, мініпрофіль і екран першого запуску", "Керування даними перенесено до розділу «Про застосунок»", "Додано святкування дня народження, конфеті й повідомлення собі в майбутнє на головній", "Додано ручну перевірку оновлень з описом змін і прогресом встановлення", "Розширено персоналізацію: картки шрифтів Aa, власні шрифти, швидкі та нещодавні кольори, масштаб інтерфейсу"] },
      ru: { title: "Stability & Recovery Patch", changes: ["Исправлены причины серого окна при запуске и добавлен понятный аварийный экран", "Добавлен локальный журнал ошибок запуска без удаления данных", "Восстановлены стабильный адрес локального хранилища и поиск прежних данных IndexedDB", "Повторный запуск поднимает уже открытое окно Studelyx вместо создания второго", "Полностью восстановлена история обновлений от первых этапов разработки", "Уплотнены профиль, мини-профиль и экран первого запуска", "Управление данными перенесено в раздел «О приложении»", "Добавлены празднование дня рождения, конфетти и сообщение себе в будущее на главной", "Добавлена ручная проверка обновлений с описанием изменений и прогрессом установки", "Расширена персонализация: карточки шрифтов Aa, свои шрифты, быстрые и недавние цвета, масштаб интерфейса"] },
      en: { title: "Stability & Recovery Patch", changes: ["Fixed gray-window startup causes and added a readable recovery screen", "Added a local startup log without deleting user data", "Restored a stable local-storage origin and legacy IndexedDB recovery", "A second launch now focuses the existing Studelyx window", "Restored the complete update history from the earliest development stages", "Made profile, mini profile and first-run screens more compact", "Moved data management into About", "Added birthday celebration, confetti and a future-self message on Home", "Added manual update checks with release notes and installation progress", "Expanded personalization with Aa font cards, custom fonts, quick and recent colors, and interface scaling"] },
    },
  },
  {
    id: "v082", version: "0.8.2", code: "0.8.2-alpha", date: "08.2026",
    content: {
      uk: { title: "Profile & Personalization Patch", changes: ["Додано дату народження та обчислення віку в мініпрофілі", "Додано GIF-аватари з файлу або прямого посилання", "Додано вбудовані шрифти Roboto, Inter, Montserrat і Comic Sans MS", "Зроблено компактнішим мініпрофіль та виправлено його верстку", "Додано основу автоматичного календаря канікул і захист переходу до наступного класу"] },
      ru: { title: "Profile & Personalization Patch", changes: ["Добавлены дата рождения и расчёт возраста в мини-профиле", "Добавлены GIF-аватары из файла или по прямой ссылке", "Добавлены встроенные шрифты Roboto, Inter, Montserrat и Comic Sans MS", "Мини-профиль стал компактнее, исправлена его вёрстка", "Добавлена основа автоматического календаря каникул и защита перехода в следующий класс"] },
      en: { title: "Profile & Personalization Patch", changes: ["Added birth date and calculated age in the mini profile", "Added GIF avatars from files and direct links", "Added Roboto, Inter, Montserrat and Comic Sans MS", "Made the mini profile compact and fixed its layout", "Added the foundation for automatic vacations and safe grade promotion"] },
    },
  },
  {
    id: "v081", version: "0.8.1", code: "0.8.1-alpha", date: "08.2026",
    content: {
      uk: { title: "Library & School Tools", changes: ["Додано редагування, створення та видалення предметів і підручників", "Виправлено визначення предметів під час імпорту ZIP-архівів", "ГДЗ фільтруються за класом і доступними предметами", "Покращено обрізання, масштаб і позиціонування аватарів", "Додано медалі за тривалість користування Studelyx"] },
      ru: { title: "Library & School Tools", changes: ["Добавлены редактирование, создание и удаление предметов и учебников", "Исправлено определение предметов при импорте ZIP-архивов", "ГДЗ фильтруются по классу и доступным предметам", "Улучшены обрезка, масштаб и позиционирование аватаров", "Добавлены медали за продолжительность использования Studelyx"] },
      en: { title: "Library & School Tools", changes: ["Added editing, creation and deletion of subjects and textbooks", "Fixed subject detection for ZIP imports", "Filtered answer sources by grade and available subjects", "Improved avatar crop, zoom and positioning", "Added medals based on time spent with Studelyx"] },
    },
  },
  {
    id: "v080", version: "0.8.0", code: "0.8.0-alpha", date: "08.2026",
    content: {
      uk: { title: "Customization Update", changes: ["Перебудовано налаштування на компактні тематичні розділи з пошуком", "Додано власний акцентний колір, градієнт, шрифт із файлу та розмір тексту", "Додано перетягування пунктів бічного меню та окрему кнопку збереження", "Додано українську, російську, англійську, німецьку та іспанську мови", "Покращено екран привітання, системну тему, анімації й мініпрофіль", "Додано захист PIN-кодом, паролем або рисунком із контрольними запитаннями"] },
      ru: { title: "Customization Update", changes: ["Настройки перестроены в компактные тематические разделы с поиском", "Добавлены собственный акцентный цвет, градиент, шрифт из файла и размер текста", "Добавлены перетаскивание пунктов бокового меню и отдельная кнопка сохранения", "Добавлены украинский, русский, английский, немецкий и испанский языки", "Улучшены экран приветствия, системная тема, анимации и мини-профиль", "Добавлена защита PIN-кодом, паролем или рисунком с контрольными вопросами"] },
      en: { title: "Customization Update", changes: ["Rebuilt settings as compact searchable categories", "Added custom accent colors, gradients, file-based fonts and text sizes", "Added drag-and-drop sidebar ordering with explicit saving", "Added Ukrainian, Russian, English, German and Spanish", "Improved onboarding, system theme, animations and mini profile", "Added PIN, password or pattern protection with recovery questions"] },
    },
  },
  {
    id: "v072", version: "0.7.2", code: "04.08a26_0.7.2", date: "04.08.2026",
    content: {
      uk: { title: "UX & Stability Patch", changes: ["Додано інсталятор Windows в один клік зі збереженням даних користувача", "Додано архівування, відновлення та видалення домашніх завдань", "Покращено читач підручників і компактну панель закладок", "Додано першу картку перевірки оновлень у розділі про застосунок"] },
      ru: { title: "UX & Stability Patch", changes: ["Добавлен установщик Windows в один клик с сохранением пользовательских данных", "Добавлены архивирование, восстановление и удаление домашних заданий", "Улучшены читалка учебников и компактная панель закладок", "Добавлена первая карточка проверки обновлений в разделе о приложении"] },
      en: { title: "UX & Stability Patch", changes: ["Added a one-click Windows installer that preserves user data", "Added homework archiving, restoration and deletion", "Improved the textbook reader and compact bookmarks panel", "Added the first update-check card to About"] },
    },
  },
  {
    id: "v071", version: "0.7.1", code: "04.08a26_0.7.1", date: "04.08.2026",
    content: {
      uk: { title: "Persistence Fix", changes: ["Виправлено скидання профілю після перезапуску", "Прибрано передчасний вихід під час ініціалізації бази або PIN-блокування", "Зафіксовано локальний origin для стабільної роботи IndexedDB", "Додано захист від дублювання вікон у вебрежимі та Electron"] },
      ru: { title: "Persistence Fix", changes: ["Исправлен сброс профиля после перезапуска", "Убран преждевременный выход во время инициализации базы или PIN-блокировки", "Зафиксирован локальный origin для стабильной работы IndexedDB", "Добавлена защита от дублирования окон в веб-режиме и Electron"] },
      en: { title: "Persistence Fix", changes: ["Fixed profile reset after restart", "Removed premature logout during database or PIN initialization", "Pinned a stable local origin for IndexedDB", "Added duplicate-window protection for web and Electron"] },
    },
  },
  {
    id: "v070", version: "0.7.0", code: "04.08a26_0.7.0", date: "04.08.2026",
    content: {
      uk: { title: "Achievements Update", changes: ["Додано досягнення з рівнями: легке, звичайне, складне, легендарне та неможливе", "Додано прогрес, сортування й звукові сигнали отримання нагород", "В Обраному з’явилось групування збережених закладок за підручниками", "До домашніх завдань можна прикріплювати фото, PDF, документи та архіви", "Додано основу підключення Microsoft Teams; повна шкільна інтеграція залишилась прототипом"] },
      ru: { title: "Achievements Update", changes: ["Добавлены достижения с уровнями: лёгкое, обычное, сложное, легендарное и невозможное", "Добавлены прогресс, сортировка и звуковые сигналы получения наград", "В Избранном появилось группирование сохранённых закладок по учебникам", "К домашним заданиям можно прикреплять фото, PDF, документы и архивы", "Добавлена основа подключения Microsoft Teams; полная школьная интеграция осталась прототипом"] },
      en: { title: "Achievements Update", changes: ["Added easy, normal, hard, legendary and impossible achievements", "Added progress, sorting and achievement sounds", "Grouped saved bookmarks by textbook in Favorites", "Added photos, PDFs, documents and archives to homework", "Added the Microsoft Teams connection foundation; full school integration remained a prototype"] },
    },
  },
  {
    id: "v060", version: "0.6.0", code: "03.08a26_V6", date: "03.08.2026",
    content: {
      uk: { title: "Settings & Desktop Polish", changes: ["Налаштування зібрано в єдине компактне меню з категоріями", "Додано акцентні кольори, градієнти, власні шрифти та порядок бічного меню", "Історію, завантаження й налаштування перенесено до компактної системної панелі", "Додано екран блокування, таймер автоблокування та відновлення через три запитання", "Виправлено розтягнуті поля, переповнення карток і зайві проміжки"] },
      ru: { title: "Settings & Desktop Polish", changes: ["Настройки собраны в единое компактное меню с категориями", "Добавлены акцентные цвета, градиенты, собственные шрифты и порядок бокового меню", "История, загрузки и настройки перенесены в компактную системную панель", "Добавлены экран блокировки, таймер автоблокировки и восстановление через три вопроса", "Исправлены растянутые поля, переполнение карточек и лишние пустые места"] },
      en: { title: "Settings & Desktop Polish", changes: ["Unified settings into compact categories", "Added accent colors, gradients, custom fonts and sidebar ordering", "Moved History, Downloads and Settings to a compact system panel", "Added auto-lock timing and three recovery questions", "Fixed stretched controls, card overflow and excess empty space"] },
    },
  },
  {
    id: "v050", version: "0.5.0", code: "legacy-stage-5", date: "03.08.2026",
    content: {
      uk: { title: "Workshop & Downloads", changes: ["Додано майстерню підручників із кількома інтернет-каталогами", "Додано вбудований браузер із навігацією та безпечним режимом перегляду", "Завантажені PDF з’являються в менеджері завантажень і можуть бути додані до Підручників", "Покращено розпізнавання прямих PDF-посилань на сайтах підручників", "Застосунок перейменовано на Studelyx та оновлено логотип Windows і Android"] },
      ru: { title: "Workshop & Downloads", changes: ["Добавлена мастерская учебников с несколькими интернет-каталогами", "Добавлен встроенный браузер с навигацией и безопасным режимом просмотра", "Загруженные PDF появляются в менеджере загрузок и могут быть добавлены в Учебники", "Улучшено распознавание прямых PDF-ссылок на сайтах учебников", "Приложение переименовано в Studelyx, обновлены логотипы Windows и Android"] },
      en: { title: "Workshop & Downloads", changes: ["Added a textbook workshop with multiple web catalogs", "Added an embedded browser with navigation and safe viewing", "Downloaded PDFs appear in Downloads and can be added to Textbooks", "Improved direct PDF-link recognition on textbook sites", "Renamed the app to Studelyx and refreshed Windows and Android branding"] },
    },
  },
  {
    id: "v040", version: "0.4.0", code: "legacy-stage-4", date: "07–08.2026",
    content: {
      uk: { title: "Organization & Connections", changes: ["Розклад отримав дві зміни, окремі дзвінки, редаговані перерви та підгрупи", "Додано домашні завдання з фото й локальними вкладеннями", "Додано новини, сповіщення про уроки та основу Telegram-бота; читання шкільної групи залишилось експериментальним", "Додано Google/Firebase-профіль і основу синхронізації між ПК та телефоном", "Створено перші Android-збірки та адаптивний мобільний інтерфейс"] },
      ru: { title: "Organization & Connections", changes: ["Расписание получило две смены, отдельные звонки, редактируемые перемены и подгруппы", "Добавлены домашние задания с фотографиями и локальными вложениями", "Добавлены новости, уведомления об уроках и основа Telegram-бота; чтение школьной группы осталось экспериментальным", "Добавлены Google/Firebase-профиль и основа синхронизации между ПК и телефоном", "Созданы первые Android-сборки и адаптивный мобильный интерфейс"] },
      en: { title: "Organization & Connections", changes: ["Added two shifts, separate bells, editable breaks and subgroups", "Added homework photos and local attachments", "Added news, lesson notifications and a Telegram-bot foundation; school-group reading remained experimental", "Added Google/Firebase profile and cross-device sync foundations", "Created the first Android builds and responsive mobile UI"] },
    },
  },
  {
    id: "v030", version: "0.3.0", code: "legacy-stage-3", date: "07.2026",
    content: {
      uk: { title: "Textbook Reader", changes: ["Вбудований переглядач переведено на PDF.js для локальних і завантажених книжок", "Додано одну сторінку та двосторінковий книжковий режим", "Додано масштаб, повний екран, перехід за номером сторінки й анімацію перегортання", "Додано нотатки, жовті закладки, Обране та покращене виділення тексту", "Обкладинки створюються з PDF; виправлялись пропорції нестандартних підручників"] },
      ru: { title: "Textbook Reader", changes: ["Встроенный просмотрщик переведён на PDF.js для локальных и загруженных книг", "Добавлены одностраничный и двухстраничный книжный режимы", "Добавлены масштаб, полный экран, переход по номеру страницы и анимация перелистывания", "Добавлены заметки, жёлтые закладки, Избранное и улучшенное выделение текста", "Обложки создаются из PDF; исправлялись пропорции нестандартных учебников"] },
      en: { title: "Textbook Reader", changes: ["Moved the built-in reader to PDF.js for local and downloaded books", "Added single-page and two-page book modes", "Added zoom, fullscreen, page navigation and page-turn animation", "Added notes, yellow bookmarks, Favorites and improved text selection", "Generated covers from PDFs and improved unusual book proportions"] },
    },
  },
  {
    id: "v020", version: "0.2.0", code: "legacy-stage-2", date: "07.2026",
    content: {
      uk: { title: "Library & Answer Sources", changes: ["Додано бібліотеку PDF-підручників з обкладинками, предметами й авторами", "Додано імпорт власного PDF, ZIP і RAR-архівів", "За замовчуванням додано GDZ Online, Вшколе, Школа.in.ua та Моя школа з можливістю вибору джерела", "Додано всі шкільні предмети з фільтрацією за класом", "Виправлено помилкові позначки про відсутні підручники"] },
      ru: { title: "Library & Answer Sources", changes: ["Добавлена библиотека PDF-учебников с обложками, предметами и авторами", "Добавлен импорт собственных PDF, ZIP и RAR-архивов", "По умолчанию добавлены GDZ Online, Вшколе, Школа.in.ua и Моя школа с выбором источника", "Добавлены все школьные предметы с фильтрацией по классу", "Исправлены ошибочные отметки об отсутствии учебников"] },
      en: { title: "Library & Answer Sources", changes: ["Added a PDF textbook library with covers, subjects and authors", "Added personal PDF, ZIP and RAR imports", "Added selectable default answer sources", "Added school subjects filtered by grade", "Fixed incorrect missing-textbook indicators"] },
    },
  },
  {
    id: "v010", version: "0.1.0", code: "legacy-stage-1", date: "07.2026",
    content: {
      uk: { title: "Studelyx Foundation", changes: ["Створено локальний навчальний застосунок для Windows", "Додано екран привітання з ім’ям, класом і темою", "Додано Головну, Предмети, Підручники, ГДЗ, Розклад і Домашні завдання", "Додано українську та російську мови й темне/світле оформлення", "Профіль, розклад, книжки й нотатки зберігаються локально на пристрої"] },
      ru: { title: "Studelyx Foundation", changes: ["Создано локальное учебное приложение для Windows", "Добавлен экран приветствия с именем, классом и темой", "Добавлены Главная, Предметы, Учебники, ГДЗ, Расписание и Домашние задания", "Добавлены украинский и русский языки, тёмное и светлое оформление", "Профиль, расписание, книги и заметки сохраняются локально на устройстве"] },
      en: { title: "Studelyx Foundation", changes: ["Created the local Windows learning app", "Added onboarding with name, grade and theme", "Added Home, Subjects, Textbooks, Answers, Schedule and Homework", "Added Ukrainian and Russian plus light and dark themes", "Stored profile, schedule, books and notes locally on the device"] },
    },
  },
];

type SettingsSectionId =
  | "general"
  | "profile"
  | "security"
  | "appearance"
  | "schedule"
  | "notifications"
  | "connections"
  | "news"
  | "sources"
  | "data"
  | "about";

interface AppearanceDraft extends AppearanceThemeData {
  language: Language;
  theme: ThemeMode;
  fontFamily: string;
  fontVariant: NonNullable<UserSettings["fontVariant"]>;
  fontRendering: NonNullable<UserSettings["fontRendering"]>;
  fontSize: UserSettings["fontSize"];
  uiScale: number;
  reducedMotion: boolean;
  seasonalDecorations: boolean;
  seasonalEffects: boolean;
  accentColor: string;
  quickColors: string[];
  recentColors: string[];
  gradientEnabled: boolean;
  gradientStart: string;
  gradientEnd: string;
  surfaceColor: string;
  customFontName?: string;
  customFontData?: string;
  navigationOrder: string[];
  navigationGroups: Array<{ id: string; name: string; itemPaths: string[] }>;
  navigationHiddenPaths: string[];
  navigationLabels: Record<string, string>;
  sidebarPosition: "left" | "right" | "top" | "bottom";
  sidebarAutoHide: boolean;
  dashboardWidgetOrder: DashboardWidgetId[];
  dashboardHiddenWidgets: DashboardWidgetId[];
  dashboardWidgetSizes: Partial<Record<DashboardWidgetId, DashboardWidgetSize>>;
  dashboardSectionOrder: DashboardSectionId[];
  dashboardHiddenSections: DashboardSectionId[];
  dashboardSectionSizes: Partial<Record<DashboardSectionId, DashboardWidgetSize>>;
  dashboardPlacements: Partial<Record<DashboardItemId, DashboardPlacement>>;
  dashboardCanvas: UserSettings["dashboardCanvas"];
  cornerRadius: number;
  appIconVariant: AppIconVariant;
}

const DEFAULT_NAVIGATION_ORDER = [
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
];

const DEFAULT_DASHBOARD_WIDGET_ORDER: DashboardWidgetId[] = ["date", "time", "weather", "streak"];
const DEFAULT_DASHBOARD_SECTION_ORDER: DashboardSectionId[] = ["lesson", "continue", "today", "academic", "homework", "stats", "recent", "favorites", "custom1", "custom2", "custom3", "custom4", "custom5", "custom6"];

const FONT_OPTIONS = [
  { value: "System", label: "System", sample: "Aa" },
  { value: "Inter", label: "Inter", sample: "Aa" },
  { value: "Roboto", label: "Roboto", sample: "Aa" },
  { value: "Montserrat", label: "Montserrat", sample: "Aa" },
  { value: "Comic Sans MS", label: "Comic Sans", sample: "Aa" },
  { value: "Press Start 2P", label: "Press Start 2P", sample: "Aa" },
];

function completeNavigationOrder(order?: string[]) {
  const saved = order?.filter((path) => DEFAULT_NAVIGATION_ORDER.includes(path)) ?? [];
  return [...saved, ...DEFAULT_NAVIGATION_ORDER.filter((path) => !saved.includes(path))];
}

function createAppearanceDraft(
  settings: UserSettings,
  language: Language,
  theme: ThemeMode,
): AppearanceDraft {
  return {
    language,
    theme,
    fontFamily: settings.fontFamily ?? "System",
    fontVariant: settings.fontVariant ?? "normal",
    fontRendering: settings.fontRendering === "legible" ? "legible" : "balanced",
    fontSize: settings.fontSize,
    uiScale: Math.max(80, Math.min(120, settings.uiScale ?? 100)),
    reducedMotion: settings.reducedMotion,
    seasonalDecorations: settings.seasonalDecorations !== false,
    seasonalEffects: settings.seasonalEffects !== false,
    accentColor: settings.accentColor ?? STUDELYX_THEME.accent,
    quickColors: settings.quickColors ?? [],
    recentColors: settings.recentColors ?? [],
    gradientEnabled: settings.gradientEnabled ?? false,
    gradientStart: settings.gradientStart ?? settings.accentColor ?? STUDELYX_THEME.gradientStart,
    gradientEnd: settings.gradientEnd ?? STUDELYX_THEME.gradientEnd,
    surfaceColor: settings.surfaceColor ?? "",
    customFontName: settings.customFontName,
    customFontData: settings.customFontData,
    navigationOrder: completeNavigationOrder(settings.navigationOrder),
    navigationGroups: settings.navigationGroups?.length ? settings.navigationGroups.map((group) => ({ ...group, itemPaths: [...group.itemPaths] })) : [
      { id: "study", name: language === "ru" ? "Учёба" : "Навчання", itemPaths: ["/", "/subjects", "/books", "/answers"] },
      { id: "organization", name: language === "ru" ? "Организация" : "Організація", itemPaths: ["/schedule", "/homework", "/news", "/favorites", "/achievements", "/community"] },
    ],
    navigationHiddenPaths: settings.navigationHiddenPaths ?? [],
    navigationLabels: settings.navigationLabels ?? {},
    sidebarPosition: settings.sidebarPosition ?? "left",
    sidebarAutoHide: settings.sidebarAutoHide ?? false,
    dashboardWidgetOrder: [...(settings.dashboardWidgetOrder ?? []), ...DEFAULT_DASHBOARD_WIDGET_ORDER].filter((item, index, items) => DEFAULT_DASHBOARD_WIDGET_ORDER.includes(item) && items.indexOf(item) === index),
    dashboardHiddenWidgets: settings.dashboardHiddenWidgets ?? [],
    dashboardWidgetSizes: settings.dashboardWidgetSizes ?? {},
    dashboardSectionOrder: [...(settings.dashboardSectionOrder ?? []), ...DEFAULT_DASHBOARD_SECTION_ORDER].filter((item, index, items) => DEFAULT_DASHBOARD_SECTION_ORDER.includes(item) && items.indexOf(item) === index),
    dashboardHiddenSections: settings.dashboardHiddenSections ?? [],
    dashboardSectionSizes: settings.dashboardSectionSizes ?? {},
    dashboardPlacements: settings.dashboardPlacements ?? {},
    dashboardCanvas: {...normalizeDashboardCanvas(settings.dashboardCanvas),cards:{...normalizeDashboardCanvas(settings.dashboardCanvas).cards!,clock:settings.dashboardCanvas?.cards?.clock??{clockStyle:settings.clockStyle??'digital',showSeconds:settings.showSeconds??false,timeFormat:settings.timeFormat}}},
    cornerRadius: settings.cornerRadius ?? 18,
    appIconVariant: settings.appIconVariant ?? "classic",
    customLogoData: settings.customLogoData,
    customLogoName: settings.customLogoName,
    interfaceSounds: settings.interfaceSounds ?? true,
    interfaceSoundVolume: settings.interfaceSoundVolume ?? 28,
    interfaceSoundSet: normalizeSoundSet(settings.interfaceSoundSet),
    homeAudio: normalizeHomeAudio(settings.homeAudio),
  };
}

function normalizeUpdateNotes(value: unknown): string[] {
  if (typeof value === "string") {
    return value
      .replace(/<[^>]+>/g, " ")
      .split(/\r?\n|•|(?=-\s)/)
      .map((item) => item.replace(/^[-\s]+/, "").trim())
      .filter(Boolean);
  }
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      if (typeof item === "string") return normalizeUpdateNotes(item);
      if (item && typeof item === "object" && "note" in item) return normalizeUpdateNotes((item as { note?: unknown }).note);
      return [];
    });
  }
  return [];
}

function sectionFromSearch(search: string): SettingsSectionId {
  const value = new URLSearchParams(search).get('section');
  if (value === 'privacy') return 'security';
  if (value === 'news') return 'connections';
  return ['general', 'profile', 'security', 'appearance', 'schedule', 'notifications', 'connections', 'sources', 'data', 'about'].includes(value ?? '') ? value as SettingsSectionId : 'general';
}

export function SettingsPage() {
  const profileId = useAppStore(state => state.userId);
  const location = useLocation();
  const query = new URLSearchParams(location.search);
  if (query.get('section') === 'schedule' && query.get('scheduleSection') === 'notifications') {
    query.set('section','notifications');
    query.delete('scheduleSection');
    if (!query.has('setting')) query.set('setting','lesson-reminders');
    return <Navigate replace to={'/settings?' + query.toString()} />;
  }
  return <ProfileSettingsPage key={profileId ?? 'no-profile'}/>;
}

function ProfileSettingsPage() {
  const { t, language } = useTranslation();
  const userId = useAppStore((state) => state.userId)!;
  const theme = useAppStore((state) => state.theme);
  const logout = useAppStore((state) => state.logout);
  const forgetUser = useAppStore((state) => state.forgetUser);
  const fontRef = useRef<HTMLInputElement>(null);
  const languageMenuRef = useRef<HTMLDetailsElement>(null);
  const settingsSearchRef = useRef<HTMLInputElement>(null);
  const settingsPanelRef = useRef<HTMLElement>(null);
  const [message, setMessage] = useTransientNotice();
  const [avatarImage, setAvatarImage] = useState<string | undefined>();
  const [avatarShape, setAvatarShape] = useState<"circle" | "square">("circle");
  const [profileBannerColor, setProfileBannerColor] = useState("#587bb2");
  const [profileBannerImage, setProfileBannerImage] = useState<string | undefined>();
  const [profileAccentColor, setProfileAccentColor] = useState("#6f91d8");
  const [avatarFile, setAvatarFile] = useState<File | undefined>();
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const supportRef = useRef<HTMLDetailsElement>(null);
  const supportNavigationKey = useRef<string | undefined>(undefined);
  const [supportOpen, setSupportOpen] = useState(() => new URLSearchParams(location.search).get("support") === "1");
  const activeSection = sectionFromSearch(location.search);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setSupportOpen(params.get("support") === "1");
  }, [location.search, location.key]);
  const [settingsQuery, setSettingsQuery] = useState("");
  const [selectedReleaseId, setSelectedReleaseId] = useState("v100");
  const [managedUpdates, setManagedUpdates] = useState<AdminContentEntry[]>([]);
  const [releaseJournalOpen, setReleaseJournalOpen] = useState(false);
  const [updateState, setUpdateState] = useState<UpdateViewState>("idle");
  const [updateProgress, setUpdateProgress] = useState(0);
  const [currentVersion, setCurrentVersion] = useState<string | null>(null);
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [updateReleaseNotes, setUpdateReleaseNotes] = useState<string[]>([]);
  const [updateSnoozeDays, setUpdateSnoozeDays] = useState(1);
  const settingsRef = useRef<UserSettings | undefined>(undefined);
  const manualUpdateCheckRef = useRef(false);
  const [appearanceDraft, setAppearanceDraft] =
    useState<AppearanceDraft | null>(null);
  const [savedAppearance, setSavedAppearance] =
    useState<AppearanceDraft | null>(null);
  const [appearanceSaving, setAppearanceSaving] = useState(false);
  const appearanceSaveLock = useRef(false);
  const layoutControllerRef=useRef<LayoutEditorController|null>(null);
  const [layoutDirty,setLayoutDirty]=useState(false);
  const soundUploads = useRef<string[]>([]);
  useEffect(() => {
    const uploads: string[] = [];
    soundUploads.current = uploads;
    return () => { void discardSoundUploads(userId, uploads).catch(() => {}); };
  }, [userId]);
  const data = useLiveQuery(
    async () => ({
      user: await db.users.get(userId),
      settings: await db.settings.where("userId").equals(userId).first(),
      templates: await db.bellSchedules
        .where("userId")
        .equals(userId)
        .toArray(),
      syncAccount: await db.syncAccounts.where("userId").equals(userId).first(),
    }),
    [userId],
  );
  const user = data?.user;
  const settings = data?.settings;
  const connectedCloudUser = Boolean(
    firebaseAuth.currentUser && data?.syncAccount?.accountId === firebaseAuth.currentUser.uid,
  );
  useEffect(() => { settingsRef.current = settings; }, [settings]);
  const achievementSnapshot = useLiveQuery(
    () => getAchievementSnapshot(userId),
    [userId],
  );

  useEffect(() => subscribePublishedAdminContent(setManagedUpdates, "update"), []);

  useEffect(() => {
    const updater = window.studyFlowDesktop?.appUpdate;
    if (!updater) return;
    void updater.getVersion().then((result) => {setCurrentVersion(result.version);if(result.updatesSupported===false){setUpdateState('dev-mode');setUpdateMessage(result.message??'')}}).catch(()=>{setUpdateState('error');setUpdateMessage(language==='ru'?'Не удалось узнать версию приложения':'Не вдалося дізнатися версію застосунку')});
    const unsubscribe = updater.onStatus((event) => {
      switch (event.status) {
        case "checking":
          setUpdateState("checking");
          setUpdateMessage(language === "ru" ? "Проверяем наличие обновлений…" : "Перевіряємо наявність оновлень…");
          setUpdateProgress(0);
          break;
        case "available":
          setUpdateState("available");
          setAvailableVersion(event.version);
          setUpdateReleaseNotes(normalizeUpdateNotes(event.releaseNotes));
          {
            const saved = settingsRef.current;
            const snoozed = !manualUpdateCheckRef.current && saved?.updateSnoozedVersion === event.version && Boolean(saved.updateSnoozedUntil) && new Date(saved.updateSnoozedUntil!).getTime() > Date.now();
            manualUpdateCheckRef.current = false;
            if (snoozed) {
              const date = new Intl.DateTimeFormat(language === "ru" ? "ru-RU" : "uk-UA", { day: "numeric", month: "long" }).format(new Date(saved!.updateSnoozedUntil!));
              setUpdateMessage(language === "ru" ? `Версия ${event.version} отложена до ${date}.` : `Версію ${event.version} відкладено до ${date}.`);
              setUpdateModalOpen(false);
            } else {
              setUpdateMessage(language === "ru" ? `Доступна версия ${event.version}.` : `Доступна версія ${event.version}.`);
              setUpdateModalOpen(true);
            }
          }
          break;
        case "downloading":
          setUpdateState("downloading");
          setUpdateProgress(Math.max(0, Math.min(100, event.percent ?? 0)));
          setUpdateMessage(language === "ru" ? `Загрузка обновления: ${event.percent ?? 0}%` : `Завантаження оновлення: ${event.percent ?? 0}%`);
          setUpdateModalOpen(true);
          break;
        case "downloaded":
          setUpdateState("downloaded");
          setAvailableVersion(event.version);
          setUpdateProgress(100);
          setUpdateMessage(language === "ru" ? `Версия ${event.version} загружена и готова к установке.` : `Версію ${event.version} завантажено та готово до встановлення.`);
          setUpdateModalOpen(true);
          break;
        case "not-available":
          setUpdateState("not-available");
          setUpdateMessage(language === "ru" ? "У вас установлена последняя версия." : "У вас встановлено найновішу версію.");
          setUpdateModalOpen(false);
          break;
        case "dev-mode":
          setUpdateState("dev-mode");
          setUpdateMessage(event.message);
          break;
        case "error":
          setUpdateState("error");
          setUpdateMessage(event.message || (language === "ru" ? "Не удалось проверить обновления." : "Не вдалося перевірити оновлення."));
          break;
      }
    });
    return unsubscribe;
  }, [language]);

  useEffect(() => setAvatarImage(user?.avatarImage), [user?.avatarImage]);
  useEffect(() => setAvatarShape(user?.avatarShape ?? "circle"), [user?.avatarShape]);
  useEffect(() => setProfileBannerColor(user?.profileBannerColor || user?.accent || "#587bb2"), [user?.profileBannerColor, user?.accent]);
  useEffect(() => setProfileBannerImage(user?.profileBannerImage), [user?.profileBannerImage]);
  useEffect(() => setProfileAccentColor(user?.profileAccentColor || user?.accent || "#6f91d8"), [user?.profileAccentColor, user?.accent]);
  useEffect(() => {
    if (!settings || appearanceDraft) return;
    const nextDraft = createAppearanceDraft(settings, language, theme);
    setAppearanceDraft(nextDraft);
    setSavedAppearance(nextDraft);
  }, [appearanceDraft, language, settings, theme]);
  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if (
        matchesShortcut(event, profileShortcuts(settings?.shortcuts).search)
      ) {
        event.preventDefault();
        settingsSearchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, [settings?.shortcuts]);
  useEffect(() => {
    const closeLanguageMenu = (event: PointerEvent) => {
      if (!languageMenuRef.current?.contains(event.target as Node)) {
        languageMenuRef.current?.removeAttribute("open");
      }
    };
    document.addEventListener("pointerdown", closeLanguageMenu);
    return () => document.removeEventListener("pointerdown", closeLanguageMenu);
  }, []);
  useEffect(() => {
    if (!appearanceDraft || !supportOpen || activeSection !== "about" || new URLSearchParams(location.search).get("support") !== "1" || supportNavigationKey.current === location.key) return;
    const frame = requestAnimationFrame(() => {
      supportRef.current?.scrollIntoView({ block: "start" });
      supportRef.current?.querySelector("summary")?.focus({ preventScroll: true });
      supportNavigationKey.current = location.key;
    });
    return () => cancelAnimationFrame(frame);
  }, [appearanceDraft, activeSection, supportOpen, location.key, location.search]);
  const hasAppearanceDraft=!!appearanceDraft;
  useEffect(() => {
    if (!hasAppearanceDraft) return;
    const target = settingSearchTargets.find(item => item.id === new URLSearchParams(location.search).get('setting'));
    if (!target || target.section !== activeSection) return;
    let frame = 0, attempts = 0, timer = 0;
    let highlighted: HTMLElement | undefined;
    const reveal = () => {
      const node = settingsPanelRef.current?.querySelector<HTMLElement>(target.selector)
        ?? (target.id === 'email' ? settingsPanelRef.current?.querySelector<HTMLElement>('.cloud-sync-card') : undefined);
      // Open disclosure ancestors before checking visibility.
      for (let parent = node?.parentElement; parent && parent !== settingsPanelRef.current; parent = parent.parentElement) if (parent instanceof HTMLDetailsElement) parent.open = true;
      if (node instanceof HTMLDetailsElement) node.open = true;
      if (!node?.getClientRects().length) {
        if (++attempts < 60) frame = requestAnimationFrame(reveal);
        return;
      }
      highlighted = node;
      node.classList.add('settings-search-highlight');
      if (!node.hasAttribute('tabindex')) node.tabIndex = -1;
      node.focus({preventScroll:true});
      node.scrollIntoView({block:'center',behavior:'auto'});
      if (target.id === 'editor-animations') node.click();
      timer = window.setTimeout(() => node.classList.remove('settings-search-highlight'), 3500);
    };
    frame = requestAnimationFrame(reveal);
    return () => { cancelAnimationFrame(frame); window.clearTimeout(timer); highlighted?.classList.remove('settings-search-highlight'); };
  }, [activeSection, hasAppearanceDraft, location.search, location.key]);
  if (!user || !settings || !appearanceDraft || !savedAppearance)
    return <div className="loading-screen">{t("common.loading")}</div>;
  const membershipDays = Math.max(0, Math.floor((Date.now() - new Date(user.createdAt ?? Date.now()).getTime()) / (1000 * 60 * 60 * 24)));
  const rankDays = Math.max(membershipDays, settings.currentStreak ?? 0);
  const membershipMonths = rankDays / 30;
  const profileRank = membershipMonths >= 12
    ? { name: language === "ru" ? "Золотой ранг" : language === "uk" ? "Золотий ранг" : "Gold rank", detail: language === "ru" ? "1 год со Studelyx" : language === "uk" ? "1 рік зі Studelyx" : "1 year with Studelyx", color: "#ffd058" }
    : membershipMonths >= 6
      ? { name: language === "ru" ? "Серебряный ранг" : language === "uk" ? "Срібний ранг" : "Silver rank", detail: language === "ru" ? "6 месяцев со Studelyx" : language === "uk" ? "6 місяців зі Studelyx" : "6 months with Studelyx", color: "#bfc8d7" }
      : membershipMonths >= 1
        ? { name: language === "ru" ? "Бронзовый ранг" : language === "uk" ? "Бронзовий ранг" : "Bronze rank", detail: language === "ru" ? "1 месяц со Studelyx" : language === "uk" ? "1 місяць зі Studelyx" : "1 month with Studelyx", color: "#d9915a" }
        : { name: language === "ru" ? "Новичок" : language === "uk" ? "Новачок" : "Newcomer", detail: language === "ru" ? "Начало пути" : language === "uk" ? "Початок шляху" : "The journey begins", color: "#8b7cf6" };
  const profileUnlockedAchievements = achievementSnapshot?.achievements.filter((item) => item.unlocked).length ?? 0;
  const profileTotalAchievements = achievementSnapshot?.achievements.length ?? 0;
  const calculatedAge = profileAge(user.birthDate);
  const updateSettings = async (changes: Partial<UserSettings>) => {
    const updated = await db.settings.update(settings.id, changes);
    if (useAppStore.getState().userId === settings.userId && ('interfaceSounds' in changes || 'interfaceSoundVolume' in changes)) {
      const soundPatch = { ...('interfaceSounds' in changes ? { interfaceSounds: changes.interfaceSounds ?? true } : {}),
        ...('interfaceSoundVolume' in changes ? { interfaceSoundVolume: changes.interfaceSoundVolume ?? 28 } : {}) };
      setAppearanceDraft(current => current ? { ...current, ...soundPatch } : current);
      setSavedAppearance(current => current ? { ...current, ...soundPatch } : current);
    }
    return updated;
  };
  const selectCustomFont = async (file?: File) => {
    if (!file) return;
    if (
      !/\.(ttf|otf|woff2?|ttc)$/i.test(file.name) ||
      file.size > 6 * 1024 * 1024
    ) {
      setMessage(t("settings.fontFileError"));
      return;
    }
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    setAppearanceDraft((current) =>
      current
        ? {
            ...current,
            customFontData: data,
            customFontName: file.name,
            fontFamily: "Studelyx Custom",
          }
        : current,
    );
  };

  const appearanceDirty =
    !!appearanceDraft &&
    !!savedAppearance &&
    JSON.stringify(appearanceDraft) !== JSON.stringify(savedAppearance);
  const resetAppearance = () => {
    if (savedAppearance) {
      setAppearanceDraft({
        ...savedAppearance,
        navigationOrder: [...savedAppearance.navigationOrder],
        navigationGroups: savedAppearance.navigationGroups.map((group) => ({ ...group, itemPaths: [...group.itemPaths] })),
        navigationHiddenPaths: [...savedAppearance.navigationHiddenPaths],
        navigationLabels: { ...savedAppearance.navigationLabels },
        dashboardWidgetOrder: [...savedAppearance.dashboardWidgetOrder],
        dashboardHiddenWidgets: [...savedAppearance.dashboardHiddenWidgets],
        dashboardWidgetSizes: { ...savedAppearance.dashboardWidgetSizes },
        dashboardSectionOrder: [...savedAppearance.dashboardSectionOrder],
        dashboardHiddenSections: [...savedAppearance.dashboardHiddenSections],
        dashboardSectionSizes: { ...savedAppearance.dashboardSectionSizes },
        dashboardPlacements: { ...savedAppearance.dashboardPlacements },
      });
    }
  };
  const resetAppearanceToDefault = () => setAppearanceDraft((current) => current ? {
    ...current,
    theme: STUDELYX_THEME.mode,
    accentColor: STUDELYX_THEME.accent,
    gradientEnabled: false,
    gradientStart: STUDELYX_THEME.gradientStart,
    gradientEnd: STUDELYX_THEME.gradientEnd,
    surfaceColor: "",
    fontFamily: "System",
    fontVariant: "normal",
    fontRendering: "balanced",
    fontSize: "normal",
    uiScale: 100,
    cornerRadius: 18,
    appIconVariant: "classic",
    customLogoData: undefined,
    customLogoName: undefined,
    interfaceSounds: true,
    interfaceSoundVolume: 28,
    interfaceSoundSet: normalizeSoundSet(),
    homeAudio: normalizeHomeAudio(),
  } : current);
  const saveAppearance = async (event?: ReactMouseEvent<HTMLButtonElement>) => {
    if (!appearanceDraft || appearanceSaveLock.current) return;
    appearanceSaveLock.current = true; setAppearanceSaving(true);
    try {
    await changeAppearanceLibrary(settings.userId, () => ({
      language: appearanceDraft.language,
      theme: appearanceDraft.theme,
      fontFamily: appearanceDraft.fontFamily,
      fontVariant: appearanceDraft.fontVariant,
      fontRendering: appearanceDraft.fontRendering,
      fontSize: appearanceDraft.fontSize,
      uiScale: appearanceDraft.uiScale,
      reducedMotion: appearanceDraft.reducedMotion,
      seasonalDecorations: appearanceDraft.seasonalDecorations,
      seasonalEffects: appearanceDraft.seasonalEffects,
      accentColor: appearanceDraft.accentColor,
      quickColors: appearanceDraft.quickColors,
      recentColors: appearanceDraft.recentColors,
      gradientEnabled: appearanceDraft.gradientEnabled,
      gradientStart: appearanceDraft.gradientStart,
      gradientEnd: appearanceDraft.gradientEnd,
      surfaceColor: appearanceDraft.surfaceColor,
      customFontName: appearanceDraft.customFontName,
      customFontData: appearanceDraft.customFontData,
      navigationOrder: appearanceDraft.navigationOrder,
      navigationGroups: appearanceDraft.navigationGroups,
      navigationHiddenPaths: appearanceDraft.navigationHiddenPaths,
      navigationLabels: appearanceDraft.navigationLabels,
      sidebarPosition: appearanceDraft.sidebarPosition,
      sidebarAutoHide: appearanceDraft.sidebarAutoHide,
      dashboardWidgetOrder: appearanceDraft.dashboardWidgetOrder,
      dashboardHiddenWidgets: appearanceDraft.dashboardHiddenWidgets,
      dashboardWidgetSizes: appearanceDraft.dashboardWidgetSizes,
      dashboardSectionOrder: appearanceDraft.dashboardSectionOrder,
      dashboardHiddenSections: appearanceDraft.dashboardHiddenSections,
      dashboardSectionSizes: appearanceDraft.dashboardSectionSizes,
      dashboardPlacements: appearanceDraft.dashboardPlacements,
      dashboardCanvas: appearanceDraft.dashboardCanvas,
      cornerRadius: appearanceDraft.cornerRadius,
      appIconVariant: appearanceDraft.appIconVariant,
      customLogoData: appearanceDraft.customLogoData,
      customLogoName: appearanceDraft.customLogoName,
      interfaceSounds: appearanceDraft.interfaceSounds,
      interfaceSoundVolume: appearanceDraft.interfaceSoundVolume,
      interfaceSoundSet: appearanceDraft.interfaceSoundSet,
      homeAudio: appearanceDraft.homeAudio,
    }));
    if (useAppStore.getState().userId !== settings.userId) return;
    useAppStore.setState({ language: appearanceDraft.language, fontFamily: appearanceDraft.fontFamily });
    window.dispatchEvent(new CustomEvent('studelyx:sound',{detail:{tone:'save',userId:settings.userId}}));
    if (appearanceDraft.theme !== theme) {
      changeThemeWithCircle(appearanceDraft.theme, async value => {
        if (useAppStore.getState().userId === settings.userId) useAppStore.setState({ theme: value });
      }, event);
    }
    setSavedAppearance({
      ...appearanceDraft,
      navigationOrder: [...appearanceDraft.navigationOrder],
      navigationGroups: appearanceDraft.navigationGroups.map((group) => ({ ...group, itemPaths: [...group.itemPaths] })),
      navigationHiddenPaths: [...appearanceDraft.navigationHiddenPaths],
      navigationLabels: { ...appearanceDraft.navigationLabels },
      dashboardWidgetOrder: [...appearanceDraft.dashboardWidgetOrder],
      dashboardHiddenWidgets: [...appearanceDraft.dashboardHiddenWidgets],
      dashboardWidgetSizes: { ...appearanceDraft.dashboardWidgetSizes },
      dashboardSectionOrder: [...appearanceDraft.dashboardSectionOrder],
      dashboardHiddenSections: [...appearanceDraft.dashboardHiddenSections],
      dashboardSectionSizes: { ...appearanceDraft.dashboardSectionSizes },
      dashboardPlacements: { ...appearanceDraft.dashboardPlacements },
    });
    setMessage(
      language === "ru"
        ? "Настройки внешнего вида сохранены"
        : "Налаштування вигляду збережено",
    );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Не удалось сохранить / Не вдалося зберегти');
    } finally { appearanceSaveLock.current = false; setAppearanceSaving(false); }
  };
  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim() || user.name;
    const grade = Number(form.get("grade")) || 8;
    const classLetter = String(form.get("classLetter")).trim().toUpperCase();
    const birthDate = String(form.get("birthDate")).trim();
    const genderValue = String(form.get("gender"));
    const gender = genderValue === "boy" || genderValue === "girl" ? genderValue : "unspecified";
    const username = String(form.get("username") || "").trim().replace(/^@/, "").toLocaleLowerCase();
    const publicBio = String(form.get("publicBio") || "").trim().slice(0, 240);
    const cloudDisplayName = String(form.get("cloudDisplayName") || "").trim() || name;
    try {
      const ageDetails = validateAgeDetails(birthDate, String(form.get("ageCategory") || ""), language);
      if (connectedCloudUser && firebaseAuth.currentUser && username)
        await assertUsernameAvailable(username, firebaseAuth.currentUser.uid);
      await db.users.update(userId, {
        name,
        avatar: profileInitials(name),
        avatarImage,
        avatarShape,
        grade,
        classLetter: classLetter || undefined,
        ...ageDetails,
        gender,
        username: connectedCloudUser ? username || undefined : undefined,
        publicBio: publicBio || undefined,
        cloudDisplayName,
        cloudAvatar: avatarImage,
        publicProfile: form.get("publicProfile") === "on",
        profileBannerColor,
        profileBannerImage,
        profileAccentColor,
        accent: profileAccentColor,
      });
      if (connectedCloudUser) {
        const updated = await db.users.get(userId);
        if (updated) await publishLocalProfile(updated);
      }
      setMessage(language === "ru" ? "Профиль сохранён" : "Профіль збережено");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : (language === "ru" ? "Не удалось сохранить профиль" : "Не вдалося зберегти профіль"));
    }
  };
  const savePrivacy = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const audience = (name: string, fallback: PrivacyAudience) => {
      const value = String(form.get(name));
      return value === "everyone" || value === "friends" || value === "nobody"
        ? value
        : fallback;
    };
    const rawStatus = String(form.get("presenceStatus"));
    const presenceStatus: UserPresenceStatus = rawStatus === "away" || rawStatus === "dnd" || rawStatus === "invisible"
      ? rawStatus
      : "online";
    await db.users.update(userId, {
      profileVisibility: audience("profileVisibility", "everyone"),
      statisticsVisibility: audience("statisticsVisibility", "everyone"),
      lastSeenVisibility: audience("lastSeenVisibility", "friends"),
      friendRequestVisibility: audience("friendRequestVisibility", "everyone"),
      reputationVisibility: audience("reputationVisibility", "everyone"),
      commentVisibility: audience("commentVisibility", "everyone"),
      presenceStatus,
      ghostMode: {
        enabled: form.get('ghost-enabled') === 'on', hideStatus: form.get('ghost-hideStatus') === 'on',
        hideStatistics: form.get('ghost-hideStatistics') === 'on', hideProfile: form.get('ghost-hideProfile') === 'on',
        blockRequests: form.get('ghost-blockRequests') === 'on', hideNotificationText: form.get('ghost-hideNotificationText') === 'on',
      },
    });
    try {
      if (connectedCloudUser) {
        const updated = await db.users.get(userId);
        if (updated) await publishLocalProfile(updated);
      }
      setMessage(language === "ru" ? "Настройки приватности сохранены" : "Налаштування приватності збережено");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : (language === "ru" ? "Не удалось обновить приватность" : "Не вдалося оновити приватність"));
    }
  };
  const checkForUpdates = async () => {
    const updater = window.studyFlowDesktop?.appUpdate;
    if (!updater) {
      setUpdateState("dev-mode");
      setUpdateMessage(language === "ru" ? "Обновления доступны в установленной версии Studelyx." : "Оновлення доступні у встановленій версії Studelyx.");
      return;
    }
    manualUpdateCheckRef.current = true;
    setUpdateState("checking");
    setUpdateModalOpen(false);
    await updater.check();
  };
  const downloadUpdate = async () => {
    const updater = window.studyFlowDesktop?.appUpdate;
    if (!updater) return;
    setUpdateState("downloading");
    setUpdateProgress(0);
    await updateSettings({ updateSnoozedVersion: undefined, updateSnoozedUntil: undefined });
    await updater.download();
  };
  const installUpdate = async () => {
    const updater = window.studyFlowDesktop?.appUpdate;
    if (!updater) return;
    await updater.install();
  };
  const postponeUpdate = async () => {
    if (!availableVersion) return;
    const until = new Date(Date.now() + updateSnoozeDays * 86_400_000).toISOString();
    await updateSettings({ updateSnoozedVersion: availableVersion, updateSnoozedUntil: until });
    setUpdateModalOpen(false);
    const date = new Intl.DateTimeFormat(language === "ru" ? "ru-RU" : "uk-UA", { day: "numeric", month: "long" }).format(new Date(until));
    setUpdateMessage(language === "ru" ? `Напомним об обновлении ${date}.` : `Нагадаємо про оновлення ${date}.`);
  };
  const selectAvatar = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setMessage(
        language === "ru" ? "Выберите изображение" : "Оберіть зображення",
      );
      return;
    }
    setAvatarFile(file);
  };
  const toggleNotification = async (
    key: "lessonNotifications" | "homeworkNotifications" | "newsNotifications",
    enabled: boolean,
  ) => {
    if (enabled && Capacitor.isNativePlatform()) {
      try {
        await subscribeToPush(userId);
      } catch (error) {
        setMessage(
          error instanceof Error ? error.message : "Notification error",
        );
        return;
      }
    } else if (
      enabled &&
      !window.studyFlowDesktop?.background &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      const result = await Notification.requestPermission();
      if (result !== "granted") return;
    }
    if (
      enabled &&
      key === "newsNotifications" &&
      !Capacitor.isNativePlatform()
    ) {
      try {
        await subscribeToPush(userId);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Push error");
        return;
      }
    }
    await updateSettings({ [key]: enabled });
  };
  const backup = async () => downloadBackup(await exportFullBackup());
  const restore = async (file?: File) => {
    if (
      !file ||
      !confirm(
        language === "ru"
          ? "Заменить все локальные данные резервной копией?"
          : "Замінити всі локальні дані резервною копією?",
      )
    )
      return;
    try {
      await importFullBackup(file);
      setMessage(
        language === "ru" ? "Копия восстановлена" : "Копію відновлено",
      );
    } catch {
      setMessage(
        language === "ru"
          ? "Не удалось прочитать копию"
          : "Не вдалося прочитати копію",
      );
    }
  };
  const clearCache = async () => {
    if ("caches" in window)
      await Promise.all((await caches.keys()).map((key) => caches.delete(key)));
    setMessage(language === "ru" ? "Офлайн-кеш очищен" : "Офлайн-кеш очищено");
  };
  // Transition to next grade removed per user request

  // Vacation generator removed per user request
  const deleteCurrentProfile = async () => {
    if (!confirm(t("settings.deleteProfileConfirm"))) return;
    try { await deleteUserProfile(userId); forgetUser(userId); }
    catch (error) { setMessage((error as Error).message); }
  };
  const reset = async () => {
    try { for (const profile of await db.users.toArray()) requireParentalFeature(profile.id, 'profileRemoval'); }
    catch (error) { setMessage((error as Error).message); return; }
    if (!confirm(t("settings.resetConfirm"))) return;
    try { await resetDatabase(); logout(); }
    catch (error) { setMessage((error as Error).message); }
  };
  const languages = [
    { value: "uk", label: "Українська" },
    { value: "ru", label: "Русский" },
    { value: "en", label: "English" },
    { value: "de", label: "Deutsch" },
    { value: "es", label: "Español" },
  ] as const;
  const appearanceCopy: Record<
    Language,
    {
      dragHint: string;
      saved: string;
      unsaved: string;
      solid: string;
      gradient: string;
      firstColor: string;
      secondColor: string;
    }
  > = {
    uk: {
      dragHint: "Затисніть картку та перетягніть її в потрібне місце",
      saved: "Усі зміни збережено",
      unsaved: "Є незбережені зміни",
      solid: "Один колір",
      gradient: "Градієнт",
      firstColor: "Перший колір",
      secondColor: "Другий колір",
    },
    ru: {
      dragHint: "Зажмите карточку и перетащите её в нужное место",
      saved: "Все изменения сохранены",
      unsaved: "Есть несохранённые изменения",
      solid: "Один цвет",
      gradient: "Градиент",
      firstColor: "Первый цвет",
      secondColor: "Второй цвет",
    },
    en: {
      dragHint: "Hold a card and drag it to the desired position",
      saved: "All changes are saved",
      unsaved: "There are unsaved changes",
      solid: "Solid color",
      gradient: "Gradient",
      firstColor: "First color",
      secondColor: "Second color",
    },
    de: {
      dragHint: "Karte gedrückt halten und an die gewünschte Stelle ziehen",
      saved: "Alle Änderungen sind gespeichert",
      unsaved: "Es gibt ungespeicherte Änderungen",
      solid: "Einfarbig",
      gradient: "Farbverlauf",
      firstColor: "Erste Farbe",
      secondColor: "Zweite Farbe",
    },
    es: {
      dragHint: "Mantén pulsada una tarjeta y arrástrala a la posición deseada",
      saved: "Todos los cambios están guardados",
      unsaved: "Hay cambios sin guardar",
      solid: "Color sólido",
      gradient: "Gradiente",
      firstColor: "Primer color",
      secondColor: "Segundo color",
    },
  };
  const appearanceText = appearanceCopy[language];
  const aboutCopy: Record<
    Language,
    {
      history: string;
      historyHint: string;
      current: string;
      released: string;
      changes: string;
    }
  > = {
    uk: {
      history: "Історія оновлень",
      historyHint: "Оберіть версію, щоб переглянути список змін",
      current: "Поточна версія",
      released: "Дата виходу",
      changes: "Що змінилося",
    },
    ru: {
      history: "История обновлений",
      historyHint: "Выберите версию, чтобы посмотреть список изменений",
      current: "Текущая версия",
      released: "Дата выхода",
      changes: "Что изменилось",
    },
    en: {
      history: "Update history",
      historyHint: "Select a version to view its changes",
      current: "Current version",
      released: "Release date",
      changes: "What changed",
    },
    de: {
      history: "Updateverlauf",
      historyHint: "Version auswählen, um die Änderungen anzuzeigen",
      current: "Aktuelle Version",
      released: "Veröffentlichungsdatum",
      changes: "Änderungen",
    },
    es: {
      history: "Historial de actualizaciones",
      historyHint: "Selecciona una versión para ver sus cambios",
      current: "Versión actual",
      released: "Fecha de lanzamiento",
      changes: "Cambios",
    },
  };
  const aboutText = aboutCopy[language];
  const changelogLocale: ChangelogLocale = language === "ru" ? "ru" : language === "uk" ? "uk" : "en";
  const selectedRelease = CHANGELOG_RELEASES.find((release) => release.id === selectedReleaseId) ?? CHANGELOG_RELEASES[0];
  const androidBuild = androidApp;
  const installedVersion = androidBuild ? "1.0 Beta" : currentVersion ?? CHANGELOG_RELEASES[0].version;
  const updateStatusTitle = updateState === "checking"
    ? (language === "ru" ? "Проверяем обновления…" : "Перевіряємо оновлення…")
    : updateState === "available"
      ? (language === "ru" ? `Доступна версия ${availableVersion ?? ""}` : `Доступна версія ${availableVersion ?? ""}`)
      : updateState === "error"
        ? (language === "ru" ? "Не удалось проверить обновления" : "Не вдалося перевірити оновлення")
        : updateState === 'not-available' ? (language === "ru" ? "Установлена последняя версия" : "Встановлено найновішу версію")
        : updateState === 'dev-mode' ? (language === 'ru' ? 'Источник обновлений недоступен' : 'Джерело оновлень недоступне')
        : updateState === 'downloading' ? (language === 'ru' ? 'Загрузка обновления' : 'Завантаження оновлення')
        : updateState === 'downloaded' ? (language === 'ru' ? 'Обновление готово к установке' : 'Оновлення готове до встановлення')
        : (language === 'ru' ? 'Обновления ещё не проверялись' : 'Оновлення ще не перевірялися');
  const navigationItems = [
    { path: "/", label: t("nav.home") },
    { path: "/subjects", label: t("nav.subjects") },
    { path: "/books", label: t("nav.books") },
    { path: "/answers", label: t("nav.answers") },
    { path: "/schedule", label: t("nav.schedule") },
    { path: "/homework", label: t("nav.homework") },
    { path: "/news", label: t("nav.news") },
    { path: "/favorites", label: t("nav.favorites") },
    { path: "/achievements", label: t("nav.achievements") },
    { path: "/community", label: t("nav.community") },
  ];
  const extendedSectionCopy: Partial<
    Record<
      typeof language,
      Partial<Record<SettingsSectionId, { label: string; description: string }>>
    >
  > = {
    en: {
      profile: { label: "Profile", description: "Name, class and photo" },
      security: {
        label: "Security & privacy",
        description: "App lock, recovery and social permissions",
      },
      appearance: {
        label: "Appearance",
        description: "Theme, language, font and animation",
      },
      schedule: {
        label: "Schedule",
        description: "Week, bells and lesson countdown",
      },
      notifications: {
        label: "Notifications",
        description: "Lessons, homework and news",
      },
      connections: {
        label: "Connections",
        description: "Sync and Microsoft Teams",
      },
      news: { label: "News", description: "Telegram announcements" },
      sources: {
        label: "Answer sources",
        description: "Sites with ready answers",
      },
      data: { label: "Data", description: "Backup, cache and deletion" },
      about: { label: "About", description: "Version, updates and help" },
    },
    de: {
      profile: { label: "Profil", description: "Name, Klasse und Foto" },
      security: {
        label: "Sicherheit & Privatsphäre",
        description: "App-Sperre, Wiederherstellung und soziale Rechte",
      },
      appearance: {
        label: "Darstellung",
        description: "Design, Sprache, Schrift und Animation",
      },
      schedule: {
        label: "Stundenplan",
        description: "Woche, Klingelzeiten und Countdown",
      },
      notifications: {
        label: "Benachrichtigungen",
        description: "Unterricht, Aufgaben und Neuigkeiten",
      },
      connections: {
        label: "Verbindungen",
        description: "Synchronisierung und Microsoft Teams",
      },
      news: { label: "Neuigkeiten", description: "Telegram-Ankündigungen" },
      sources: {
        label: "Lösungsquellen",
        description: "Websites mit fertigen Antworten",
      },
      data: { label: "Daten", description: "Sicherung, Cache und Löschen" },
      about: { label: "Über Studelyx", description: "Version, Updates und Hilfe" },
    },
    es: {
      profile: { label: "Perfil", description: "Nombre, clase y foto" },
      security: {
        label: "Seguridad y privacidad",
        description: "Bloqueo, recuperación y permisos sociales",
      },
      appearance: {
        label: "Apariencia",
        description: "Tema, idioma, fuente y animación",
      },
      schedule: {
        label: "Horario",
        description: "Semana, timbres y cuenta atrás",
      },
      notifications: {
        label: "Notificaciones",
        description: "Clases, tareas y noticias",
      },
      connections: {
        label: "Conexiones",
        description: "Sincronización y Microsoft Teams",
      },
      news: { label: "Noticias", description: "Anuncios de Telegram" },
      sources: {
        label: "Fuentes de respuestas",
        description: "Sitios con respuestas preparadas",
      },
      data: { label: "Datos", description: "Copia, caché y eliminación" },
      about: { label: "Acerca de", description: "Versión, actualizaciones y ayuda" },
    },
  };
  const settingsSections: Array<{
    id: SettingsSectionId;
    label: string;
    description: string;
    keywords: string;
    icon: typeof UserRound;
  }> = [
    { id: 'general', label: language === 'ru' ? 'Общее' : 'Загальне', description: language === 'ru' ? 'Работа приложения на этом устройстве' : 'Робота застосунку на цьому пристрої', keywords: 'general desktop background startup tray фон запуск трей компьютер загальне общее погода источник джерело weather прогноз meteo icon gfs', icon: Settings2 },
    {
      id: "profile",
      label: language === "ru" ? "Профиль" : "Профіль",
      description:
        language === "ru"
          ? "Имя, класс и фотография"
          : "Ім’я, клас і фотографія",
      keywords:
        "profile account avatar name class профиль аккаунт аватар имя класс профіль акаунт ім’я клас",
      icon: UserRound,
    },
    {
      id: "security",
      label: language === "ru" ? "Защита и приватность" : "Захист і приватність",
      description:
        language === "ru"
          ? "Блокировка, восстановление и социальные разрешения"
          : "Блокування, відновлення та соціальні дозволи",
      keywords:
        "security privacy online status friends reputation comments lock pin password pattern questions защита приватность статус друзья репутация комментарии блокировка пин пароль захист приватність друзі коментарі блокування графічний",
      icon: LockKeyhole,
    },
    {
      id: "appearance",
      label: language === "ru" ? "Внешний вид" : "Вигляд",
      description:
        language === "ru"
          ? "Тема, язык, шрифт и анимации"
          : "Тема, мова, шрифт і анімації",
      keywords:
        "appearance theme language font animation внешний вид тема язык шрифт анимации вигляд мова анімації",
      icon: Palette,
    },
    {
      id: "schedule",
      label: language === "ru" ? "Расписание" : "Розклад",
      description:
        language === "ru"
          ? "Неделя, звонки и отсчёт до урока"
          : "Тиждень, дзвінки й відлік до уроку",
      keywords:
        "schedule bells week saturday countdown расписание звонки неделя суббота розклад дзвінки тиждень субота",
      icon: CalendarDays,
    },
    {
      id: "notifications",
      label: language === "ru" ? "Уведомления" : "Сповіщення",
      description:
        language === "ru"
          ? "Уроки, задания и новости"
          : "Уроки, завдання й новини",
      keywords:
        "notifications push lesson homework news уведомления уроки задания новости сповіщення завдання новини",
      icon: Bell,
    },
    {
      id: "connections",
      label: language === "ru" ? "Подключения" : "Підключення",
      description:
        language === "ru"
          ? "Аккаунт, Teams, Telegram и статус Discord"
          : "Акаунт, Teams, Telegram і статус Discord",
      keywords:
        "connections sync cloud google teams microsoft telegram news bot email почта восстановление новости телеграм підключення синхронізація хмара пошта відновлення новини",
      icon: Cloud,
    },
    { id: 'data', label: language === 'ru' ? 'Данные и импорт' : 'Дані та імпорт', description: language === 'ru' ? 'Резервные копии, папка сохранения и тестовый профиль' : 'Резервні копії, папка збереження й тестовий профіль', keywords: 'data import export backup cache данные импорт экспорт копия кеш кеш дані імпорт резервна папка сохранения збереження downloads folder demo тестовый тестовий профиль профіль', icon: Database },
    {
      id: "sources",
      label: language === "ru" ? "Источники ГДЗ" : "Джерела ГДЗ",
      description:
        language === "ru"
          ? "Сайты с готовыми ответами"
          : "Сайти з готовими відповідями",
      keywords:
        "sources gdz answers links источники гдз ответы ссылки джерела відповіді посилання",
      icon: Link2,
    },
    {
      id: "about",
      label: language === "ru" ? "О приложении" : "Про застосунок",
      description: language === "ru" ? "Версия, обновления и помощь" : "Версія, оновлення та допомога",
      keywords: "about version changelog updates help support feedback faq о приложении версия история обновлений помощь поддержка обратная связь про застосунок версія історія оновлень допомога підтримка зворотний зв’язок",
      icon: Info,
    },
  ];
  const sectionOrder = ['general', 'profile', 'security', 'appearance', 'schedule', 'notifications', 'connections', 'sources', 'data', 'about'];
  const localizedSettingsSections = settingsSections.sort((a,b) => sectionOrder.indexOf(a.id)-sectionOrder.indexOf(b.id)).map((section) => ({
    ...section,
    ...(extendedSectionCopy[language]?.[section.id] ?? {}),
    ...(androidApp && section.id === 'connections' ? {description: language === 'ru' ? 'Аккаунт, синхронизация и Telegram' : 'Акаунт, синхронізація і Telegram', keywords: 'account sync email telegram'} : {}),
  }));
  const normalizedQuery = settingsQuery.trim().toLocaleLowerCase();
  const connectionParam = new URLSearchParams(location.search).get('connection');
  const connection = (androidApp ? ['telegram'] : ['telegram','teams','discord']).includes(connectionParam ?? '') ? connectionParam! : new URLSearchParams(location.search).get('section') === 'news' ? 'telegram' : 'account';
  const overview = !new URLSearchParams(location.search).get('section');
  const scheduleCategory = scheduleCategories.find(category => (!androidApp || category.id !== "auto-open") && category.id === new URLSearchParams(location.search).get('scheduleSection'));
  const schedulePage = scheduleCategory?.id ?? '';
  const schedulePreferencesOpen = ['general','appearance','notifications','meals'].includes(schedulePage);
  const matchingSettings = searchSettings(settingsQuery);
  const visibleSections = normalizedQuery
    ? localizedSettingsSections.filter((section) =>
        matchingSettings.some(target => target.section === section.id) ||
        `${section.label} ${section.description} ${section.keywords}`
          .toLocaleLowerCase()
          .includes(normalizedQuery),
      )
    : localizedSettingsSections;
  const activeSectionInfo =
    localizedSettingsSections.find((section) => section.id === activeSection) ??
    localizedSettingsSections[0];
  const ActiveSectionIcon = activeSectionInfo.icon;
  const changeSettingsQuery = (value: string) => {
    setSettingsQuery(value);
    const query = value.trim().toLocaleLowerCase();
    if (!query) return;
  };
  return (
    <div className={`settings-page settings-center ${overview ? 'settings-overview' : ''}`} data-schedule-page={schedulePage}>
      <TransientNotice value={message} onDismiss={() => setMessage('')} language={language} />
      <div className="settings-workspace">
        <aside
          className="settings-navigation"
          aria-label={t("settings.sections")}
        >
          <button type="button" className="settings-back" onClick={() => navigate(settingsReturnPath(userId))}><ArrowLeft size={18}/>{language === 'ru' ? 'Вернуться в приложение' : 'Повернутися до застосунку'}</button>
          <label className="settings-search"><Search size={17}/><input ref={settingsSearchRef} value={settingsQuery} onChange={event => changeSettingsQuery(event.target.value)} placeholder={t('settings.search')} aria-label={t('settings.search')}/>{settingsQuery && <button type="button" className="icon-button" aria-label={language === 'ru' ? 'Очистить поиск' : 'Очистити пошук'} onClick={() => setSettingsQuery('')}><X size={14}/></button>}</label>
          <nav className="settings-navigation-list">
            <button type="button" className={overview ? 'active' : ''} onClick={()=>{setSettingsQuery('');navigate('/settings',{replace:true})}}><Settings2 size={18}/>{language==='ru'?'Все настройки':'Усі налаштування'}</button>
            {visibleSections.map(({ id, label, icon: Icon }) => (
              <div className="settings-nav-entry" key={id}>
              {!normalizedQuery && ['general','schedule','connections','data'].includes(id) && <p className="settings-nav-group">{id === 'general' ? (language === 'ru' ? 'Личное' : 'Особисте') : id === 'schedule' ? (language === 'ru' ? 'Учёба' : 'Навчання') : id === 'connections' ? (language === 'ru' ? 'Интеграции' : 'Інтеграції') : (language === 'ru' ? 'Приложение' : 'Застосунок')}</p>}
              <button
                type="button"
                className={!overview && activeSection === id ? "active" : ""}
                aria-current={!overview && activeSection === id ? "page" : undefined}
                onClick={() => {setSettingsQuery('');navigate('/settings?section='+id, {replace:true})}}
                key={id}
              >
                <Icon size={18} />
                <span>{label}</span>
              </button>
              </div>
            ))}
            {visibleSections.length === 0 && (
              <p className="settings-navigation-empty">
                {t("search.noResults")}
              </p>
            )}
          </nav>
        </aside>
        <section
          ref={settingsPanelRef}
          className="settings-panel"
          aria-labelledby="settings-section-title"
        >
          {normalizedQuery && <section className="settings-search-results" aria-label={language === 'ru' ? 'Результаты поиска настроек' : 'Результати пошуку налаштувань'}>
            <h2>{language === 'ru' ? 'Найденные параметры' : 'Знайдені параметри'} <span>{matchingSettings.length}</span></h2>
            {matchingSettings.length ? matchingSettings.map(target => <button key={target.id} type="button" onClick={() => {setSettingsQuery('');navigate(settingTargetUrl(target),{replace:true})}}><Search size={17}/><span><strong>{language === 'ru' ? target.ru : target.uk}</strong><small>{localizedSettingsSections.find(section => section.id === target.section)?.label}</small></span></button>) : <p>{language === 'ru' ? 'Параметр не найден. Попробуйте «тихие часы», «шрифт» или «Telegram».' : 'Параметр не знайдено. Спробуйте «тихі години», «шрифт» або «Telegram».'}</p>}
          </section>}
          <header className="settings-section-heading">
            <span>
              <ActiveSectionIcon size={21} />
            </span>
            <div>
              <h2 id="settings-section-title">{overview ? (language==='ru'?'Настройки':'Налаштування') : activeSectionInfo.label}</h2>
              <p>{overview ? (language==='ru'?'Выберите категорию — внутри собраны связанные параметры':'Оберіть категорію — всередині зібрано пов’язані параметри') : activeSectionInfo.description}</p>
            </div>
          </header>
          {overview && !normalizedQuery && <SettingsCanvas key={`overview-${userId}`} userId={userId} scope="overview" language={language} className="settings-category-tiles">{localizedSettingsSections.map(({id,label,description,icon:Icon})=><button data-settings-block={id} data-settings-title={label} type="button" key={id} onClick={()=>navigate('/settings?section='+id,{replace:true})}><Icon size={24}/><span><strong>{label}</strong><small>{description}</small></span><ChevronRight size={18}/></button>)}</SettingsCanvas>}
          {!overview && activeSection==='schedule' && (!scheduleCategory ? <ScheduleCategories userId={userId} ru={language==='ru'} onSelect={id=>navigate(id==='notifications'?'/settings?section=notifications&setting=lesson-reminders':'/settings?section=schedule&scheduleSection='+id,{replace:true})}/> : <div className="settings-subpage-heading"><button type="button" onClick={()=>navigate('/settings?section=schedule',{replace:true})}><ArrowLeft size={18}/>{language==='ru'?'Все настройки расписания':'Усі налаштування розкладу'}</button><h3>{language==='ru'?scheduleCategory.ru:scheduleCategory.uk}</h3></div>)}
          {androidApp && !overview && activeSection==='schedule' && !scheduleCategory && <PhoneWidgetsCard language={language}/>}
          {!overview && activeSection === 'connections' && <SettingsCanvas key={`connections-${userId}`} userId={userId} scope="connections" language={language} className="settings-connection-tabs">{(['account','teams','telegram','discord'] as const).filter(provider=>!androidApp || (provider!=='teams' && provider!=='discord')).map(provider => <button data-settings-block={provider} data-settings-title={provider==='account'?(language==='ru'?'Аккаунт и почта':'Акаунт і пошта'):provider==='teams'?'Microsoft Teams':provider==='discord'?'Discord':'Telegram'} key={provider} type="button" aria-current={connection===provider?'page':undefined} onClick={() => navigate('/settings?section=connections&connection='+provider,{replace:true})}>{provider==='account'?(language==='ru'?'Аккаунт и почта':'Акаунт і пошта'):provider==='teams'?'Microsoft Teams':provider==='discord'?'Discord':'Telegram'}</button>)}</SettingsCanvas>}
          <div
            className={`settings-category-grid category-${activeSection}`}
            data-active={activeSection}
            data-connection={connection}
          >
            <section className="settings-card card profile-settings-card">
              <BestSubjectSummary userId={userId} language={language}/>
              <form key={`${user.id}:${user.grade}:${settings.academicYearStartYear}`} className="settings-form profile-settings-form" onSubmit={saveProfile}>
                <SettingsCanvas key={`profile-${userId}`} userId={userId} scope="profile" language={language} className="settings-profile-blocks">
                <label className="profile-name-field" data-settings-block="name">
                  <span>{t("settings.name")}</span>
                  <input name="name" defaultValue={user.name} />
                </label>
                <div className="profile-class-fields" data-settings-block="class">
                  <label>
                    <span>{language === "ru" ? "Класс" : "Клас"}</span>
                    <select name="grade" defaultValue={user.grade ?? 8}>
                      {Array.from({ length: 11 }, (_, index) => index + 1).map(
                        (grade) => (
                          <option value={grade} key={grade}>
                            {grade}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    <span>{language === "ru" ? "Буква класса" : "Літера класу"}</span>
                    <input name="classLetter" defaultValue={user.classLetter ?? ""} placeholder={language === "ru" ? "Своя" : "Власна"} maxLength={2} list="settings-class-letter-options" />
                    <datalist id="settings-class-letter-options">
                      {['А', 'Б', 'В', 'Г', 'Д', 'Е'].map((letter) => <option value={letter} key={letter} />)}
                    </datalist>
                  </label>
                </div>
                <div className="profile-demographics-grid span-2" data-settings-block="age">
                  <ProfileAgeFields key={`${user.id}:${user.birthDate}:${user.ageCategory}`} birthDate={user.birthDate} ageCategory={user.ageCategory} language={language} />
                  <label>
                    <span>{language === "ru" ? "Пол" : language === "uk" ? "Стать" : "Gender"}</span>
                    <select name="gender" defaultValue={user.gender ?? ""}>
                      <option value="">{language === "ru" ? "Не указывать" : language === "uk" ? "Не вказувати" : "Prefer not to say"}</option>
                      <option value="boy">{language === "ru" ? "Мальчик" : language === "uk" ? "Хлопець" : "Boy"}</option>
                      <option value="girl">{language === "ru" ? "Девочка" : language === "uk" ? "Дівчина" : "Girl"}</option>
                    </select>
                  </label>
                </div>
                <div className="profile-cloud-fields span-2" data-settings-block="public">
                  <h3 className="profile-section-title">{language === 'ru' ? 'Публичный профиль' : 'Публічний профіль'}</h3>
                  {connectedCloudUser ? <label><span>{language === "ru" ? "Имя пользователя · необязательно" : "Ім'я користувача · необов’язково"}</span><input name="username" defaultValue={user.username ?? ""} placeholder={language === "ru" ? "Можно оставить пустым" : "Можна залишити порожнім"} pattern="[A-Za-z0-9_.-]{3,30}" /><small>{language === "ru" ? 'Публичное имя меняется раз в 30 дней. Без него поиск работает по постоянному ID.' : 'Публічне ім’я змінюється раз на 30 днів. Без нього пошук працює за постійним ID.'}</small></label> : <p className="privacy-account-note"><Cloud size={16} />{language === "ru" ? 'У гостя нет публичного @username. Подключи аккаунт, чтобы выбрать имя в сообществе.' : 'У гостя немає публічного @username. Підключи акаунт, щоб обрати ім’я у спільноті.'}</p>}
                  {connectedCloudUser && firebaseAuth.currentUser && <button className="social-user-id" type="button" title={language === "ru" ? "Скопировать постоянный ID" : "Скопіювати постійний ID"} onClick={() => void navigator.clipboard.writeText(socialUserId(firebaseAuth.currentUser!.uid)).then(() => setMessage(language === "ru" ? "ID скопирован" : "ID скопійовано")).catch(() => setMessage(language === "ru" ? "Не удалось скопировать ID" : "Не вдалося скопіювати ID"))}>ID: {socialUserId(firebaseAuth.currentUser.uid)}</button>}
                  <label><span>{language === "ru" ? "Имя в комментариях" : "Ім'я в коментарях"}</span><input name="cloudDisplayName" defaultValue={user.cloudDisplayName ?? user.name} maxLength={60} /></label>
                  <label className="span-2"><span>{language === "ru" ? "О себе" : "Про себе"}</span><textarea name="publicBio" defaultValue={user.publicBio ?? ""} maxLength={240} rows={2} /></label>
                  <label className="profile-public-switch span-2"><Switch name="publicProfile" defaultChecked={user.publicProfile ?? true} /><span>{language === "ru" ? "Показывать публичный профиль и разрешить поиск по @имени или ID" : "Показувати публічний профіль і дозволити пошук за @іменем або ID"}</span></label>
                </div>
                {/* Remote avatar URL input removed - use photo upload only */}
                <div className="avatar-editor span-2" data-settings-block="avatar" data-settings-title={language==='ru'?'Фото профиля':'Фото профілю'}>
                  <button type="button" className="profile-avatar-picker" onClick={() => setAvatarPickerOpen(true)}>
                    <UserAvatar user={{ ...user, avatarImage }} className="avatar-editor-preview" />
                    <span className="profile-avatar-action"><ImagePlus size={15} />{language === "ru" ? "Поставить фото" : "Поставити фото"}</span>
                  </button>
                  {avatarImage && <button type="button" className="profile-avatar-remove" onClick={() => setAvatarImage(undefined)} aria-label={language === "ru" ? "Удалить фото" : "Видалити фото"}><X size={13} /></button>}
                </div>
                <div className="profile-appearance-editor span-2" data-settings-block="profile-appearance">
                  <h3 className="profile-section-title">{language === 'ru' ? 'Оформление профиля' : 'Оформлення профілю'}</h3>
                  <div className="profile-banner-preview" style={{ backgroundColor: profileBannerColor, backgroundImage: profileBannerImage ? `url(${profileBannerImage})` : undefined }}>
                  </div>
                  <div className="profile-color-fields">
                    <label><span>{language === "ru" ? "Цвет профиля" : "Колір профілю"}</span><input type="color" value={profileAccentColor} onChange={(event) => setProfileAccentColor(event.target.value)} /></label>
                    <label><span>{language === "ru" ? "Цвет обложки" : "Колір обкладинки"}</span><input type="color" value={profileBannerColor} onChange={(event) => setProfileBannerColor(event.target.value)} /></label>
                    <label className="profile-banner-file"><span>{language === "ru" ? "Своё изображение обложки" : "Власне зображення обкладинки"}</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; void prepareAttachedImage(file).then((image) => { setProfileBannerImage(image); setMessage(language === "ru" ? "Обложка подготовлена — сохраните профиль" : "Обкладинку підготовлено — збережіть профіль"); }).catch((reason) => setMessage(reason instanceof Error ? reason.message : String(reason))); event.currentTarget.value = ""; }} /></label>
                    {profileBannerImage && <button type="button" className="secondary-button" onClick={() => setProfileBannerImage(undefined)}>{language === "ru" ? "Убрать обложку" : "Прибрати обкладинку"}</button>}
                  </div>
                </div>
                </SettingsCanvas>
                <div className="profile-progress-summary span-2">
                  <div className="profile-rank-card" style={{ "--profile-rank-color": profileRank.color } as CSSProperties}>
                    <span><Medal size={19} /></span>
                    <div>
                      <small>{language === "ru" ? "Ранг" : language === "uk" ? "Ранг" : "Rank"}</small>
                      <strong>{profileRank.name}</strong>
                      <em>{profileRank.detail}</em>
                    </div>
                  </div>
                  <div className="profile-stat-card">
                    <strong>{calculatedAge ?? "—"}</strong>
                    <span>{language === "ru" ? "лет" : language === "uk" ? "років" : "years"}</span>
                  </div>
                  <div className="profile-stat-card">
                    <strong>{profileUnlockedAchievements}/{profileTotalAchievements}</strong>
                    <span>{language === "ru" ? "достижений" : language === "uk" ? "досягнень" : "achievements"}</span>
                  </div>
                  <div className="profile-stat-card profile-streak-stat">
                    <strong><Flame size={14} />{settings.currentStreak ?? 0}</strong>
                    <span>{language === "ru" ? `серия · ${settings.streakFreezes ?? 0} зам.` : language === "uk" ? `серія · ${settings.streakFreezes ?? 0} зам.` : `streak · ${settings.streakFreezes ?? 0} freezes`}</span>
                  </div>
                </div>
                <div className="form-actions span-2">
                  <button
                    type="button"
                    className="secondary-button danger-soft"
                    onClick={logout}
                  >
                    {language === "ru" ? "Выйти из профиля" : language === "uk" ? "Вийти з профілю" : "Sign out"}
                  </button>
                  <button className="primary-button">
                    <Save size={15} />
                    {t("common.save")}
                  </button>
                </div>
              </form>
            </section>
            <LockSettingsCard
              user={user}
              language={language}
              onMessage={(value) => {
                setMessage(value);
              }}
            />
            <section className="settings-card card appearance-settings-card">
              <header>
                <span>
                  <Palette size={19} />
                </span>
                <div>
                  <h2>{t("settings.appearance")}</h2>
                  <p>{t("settings.language")}</p>
                </div>
              </header>
              <SettingsCanvas key={`appearance-${userId}`} userId={userId} scope="appearance" language={language}>
              <div className="setting-block" data-settings-block="language">
                <label>{t("settings.language")}</label>
                <details
                  className="appearance-language-select"
                  ref={languageMenuRef}
                >
                  <summary>
                    <span>
                      <Languages size={17} />
                    </span>
                    <div>
                      <strong>
                        {languages.find((item) => item.value === appearanceDraft.language)?.label}
                      </strong>
                      <small>{appearanceDraft.language.toUpperCase()}</small>
                    </div>
                    <ChevronDown size={16} />
                  </summary>
                  <div
                    className="appearance-language-menu"
                    role="listbox"
                    aria-label={t("settings.language")}
                  >
                    {languages.map(({ value, label }) => (
                      <button
                        type="button"
                        role="option"
                        aria-selected={appearanceDraft.language === value}
                        className={
                          appearanceDraft.language === value ? "active" : ""
                        }
                        onClick={() => {
                          setAppearanceDraft((current) =>
                            current ? { ...current, language: value } : current,
                          );
                          if (languageMenuRef.current)
                            languageMenuRef.current.open = false;
                        }}
                        key={value}
                      >
                        <span><Languages size={16} /></span>
                        <strong>{label}</strong>
                        {appearanceDraft.language === value && (
                          <Check size={15} />
                        )}
                      </button>
                    ))}
                  </div>
                </details>
              </div>
              <label className="setting-row" data-setting="seasons" data-settings-block="seasons"><span><strong>{language === 'ru' ? 'Времена года на главной' : 'Пори року на головній'}</strong><small>{language === 'ru' ? 'Сезонные цвета и небольшие детали в приветствии. Сезон определяется по календарю, оформление не меняет твой макет.' : 'Сезонні кольори й невеликі деталі у привітанні. Сезон визначається за календарем, оформлення не змінює твій макет.'}</small></span><Switch checked={appearanceDraft.seasonalDecorations} onChange={event => setAppearanceDraft(current => current ? {...current,seasonalDecorations:event.target.checked} : current)}/></label>
              <label className="setting-row" data-setting="season-effects" data-settings-block="season-effects"><span><strong>{language === 'ru' ? 'Падающие сезонные частицы' : 'Сезонні частинки, що падають'}</strong><small>{language === 'ru' ? 'Листья, снежинки и лепестки на главной реагируют на курсор. Не мешают кнопкам; отключаются при уменьшении движения.' : 'Листя, сніжинки та пелюстки на головній реагують на курсор. Не заважають кнопкам; вимикаються зі зменшенням руху.'}</small></span><Switch disabled={!appearanceDraft.seasonalDecorations} checked={appearanceDraft.seasonalEffects} onChange={event => setAppearanceDraft(current => current ? {...current,seasonalEffects:event.target.checked} : current)}/></label>
              <div className="setting-row" data-setting="motion" data-settings-block="motion"><span><strong>{t('settings.reducedMotion')}</strong><small>{language==='ru'?'Переходы страниц, эффекты прокрутки и уменьшение движения.':'Переходи сторінок, ефекти прокручування та зменшення руху.'}</small></span><button type="button" className="secondary-button" onClick={()=>navigate('/settings?section=appearance&appearancePanel=editor&setting=editor-animations')}>{language==='ru'?'Открыть анимации':'Відкрити анімації'}</button></div>
              <div className="setting-row" data-setting="sidebar-auto-hide" data-settings-block="sidebar-auto-hide"><span><strong>{language==='ru'?'Расположение и автоскрытие меню':'Розташування й автоприховування меню'}</strong><small>{language==='ru'?'Настраиваются на холсте, кнопка «Меню».':'Налаштовуються на полотні, кнопка «Меню».'}</small></span><button type="button" className="secondary-button" onClick={()=>navigate('/settings?section=appearance&appearancePanel=editor&setting=canvas-menu')}>{language==='ru'?'Настроить меню':'Налаштувати меню'}</button></div>
              <div className="setting-block appearance-personalization-block" data-settings-block="personalization" data-settings-title={language==='ru'?'Персонализация':'Персоналізація'}>
                <ColorPicker
                  inline
                  requestedPanel={settingSearchTargets.find(item => item.id === new URLSearchParams(location.search).get('setting'))?.appearancePanel ?? new URLSearchParams(location.search).get('appearancePanel') ?? undefined}
                  motionRequest={new URLSearchParams(location.search).get('setting') === 'editor-animations' ? location.key : undefined}
                  navigationKey={location.key}
                  value={appearanceDraft.accentColor}
                  onChange={(accentColor) =>
                    setAppearanceDraft((current) =>
                      current ? { ...current, accentColor, recentColors: [accentColor, ...current.recentColors.filter((color) => color !== accentColor)].slice(0, 6) } : current,
                    )
                  }
                  label={language === "ru" ? "Персонализация" : language === "uk" ? "Персоналізація" : "Personalization"}
                  gradient={{
                    enabled: appearanceDraft.gradientEnabled,
                    start: appearanceDraft.gradientStart,
                    end: appearanceDraft.gradientEnd,
                    onEnabledChange: (gradientEnabled) =>
                      setAppearanceDraft((current) =>
                        current
                          ? {
                              ...current,
                              gradientEnabled,
                            }
                          : current,
                      ),
                    onStartChange: (gradientStart) =>
                      setAppearanceDraft((current) =>
                        current ? { ...current, gradientStart } : current,
                      ),
                    onEndChange: (gradientEnd) =>
                      setAppearanceDraft((current) =>
                        current ? { ...current, gradientEnd } : current,
                      ),
                    solidLabel: appearanceText.solid,
                    gradientLabel: appearanceText.gradient,
                    startLabel: appearanceText.firstColor,
                    endLabel: appearanceText.secondColor,
                  }}
                  appearanceTools={{
                    preview: <AppearancePreview value={appearanceDraft} language={language}/>,
                    renderLibrary: (layout,onLoad,disabled)=><DesignLibrary key={'designs-'+settings.userId} profileId={settings.userId} language={language} current={layout} disabled={disabled} extras={{appearance:captureAppearance(appearanceDraft),navigation:captureNavigation(appearanceDraft),reducedMotion:appearanceDraft.reducedMotion}} onLoad={value=>{
                      if(value.layout)onLoad(value.layout);
                      setAppearanceDraft(current=>current?{...current,...value.appearance,...value.navigation,...(typeof value.reducedMotion==='boolean'?{reducedMotion:value.reducedMotion}:{})}:current);
                    }}/>,
                    externalDirty:appearanceDirty,
                    controllerRef:layoutControllerRef,
                    onDirtyChange:setLayoutDirty,
                    onDiscard:()=>{resetAppearance();return savedAppearance?dashboardDocumentFromSettings(savedAppearance):undefined},
                    logo:logoSource(appearanceDraft),
                    motion:{value:appearanceDraft.reducedMotion,onChange:reducedMotion=>setAppearanceDraft(current=>current?{...current,reducedMotion}:current)},
                    assetsEditor: <AppearanceAssetsEditor key={'assets-'+settings.userId} settings={settings} draft={appearanceDraft} language={language} onSoundUpload={id => soundUploads.current.push(id)} onChange={value => setAppearanceDraft(current => current ? { ...current, ...value } : current)}/>,
                    language,
                    fontFamily: appearanceDraft.fontFamily,
                    fontVariant: appearanceDraft.fontVariant,
                    fontRendering: appearanceDraft.fontRendering,
                    onFontRenderingChange: (fontRendering) => setAppearanceDraft((current) => current ? { ...current, fontRendering } : current),
                    fonts: FONT_OPTIONS,
                    resolveFontFamily: resolveAppFontFamily,
                    customFontName: appearanceDraft.customFontName,
                    hasCustomFont: Boolean(appearanceDraft.customFontData),
                    onFontChange: (fontFamily) => setAppearanceDraft((current) => current ? { ...current, fontFamily } : current),
                    onFontVariantChange: (fontVariant) => setAppearanceDraft((current) => current ? { ...current, fontVariant } : current),
                    onChooseFont: () => fontRef.current?.click(),
                    onRemoveCustomFont: () => setAppearanceDraft((current) => current ? { ...current, customFontData: undefined, customFontName: undefined, fontFamily: current.fontFamily === "Studelyx Custom" ? "System" : current.fontFamily } : current),
                    theme: appearanceDraft.theme,
                    onThemeChange: (nextTheme) => setAppearanceDraft((current) => current ? { ...current, theme: nextTheme } : current),
                    fontSize: appearanceDraft.fontSize,
                    onFontSizeChange: (fontSize) => setAppearanceDraft((current) => current ? { ...current, fontSize } : current),
                    uiScale: appearanceDraft.uiScale,
                    onUiScaleChange: (uiScale) => setAppearanceDraft((current) => current ? { ...current, uiScale } : current),
                    surfaceColor: appearanceDraft.surfaceColor,
                    onSurfaceColorChange: (surfaceColor) => setAppearanceDraft((current) => current ? { ...current, surfaceColor } : current),
                    onResetTheme: resetAppearanceToDefault,
                    onApply: () => void saveAppearance(),
                    dashboard: {
                      order: appearanceDraft.dashboardWidgetOrder,
                      hidden: appearanceDraft.dashboardHiddenWidgets,
                      sizes: appearanceDraft.dashboardWidgetSizes,
                      onOrderChange: (dashboardWidgetOrder) => setAppearanceDraft((current) => current ? { ...current, dashboardWidgetOrder } : current),
                      onHiddenChange: (dashboardHiddenWidgets) => setAppearanceDraft((current) => current ? { ...current, dashboardHiddenWidgets } : current),
                      onSizeChange: (id, size) => setAppearanceDraft((current) => current ? { ...current, dashboardWidgetSizes: { ...current.dashboardWidgetSizes, [id]: size } } : current),
                      placements: appearanceDraft.dashboardPlacements,
                      canvas: appearanceDraft.dashboardCanvas,
                      profileId: settings.userId,
                      revisions: settings.dashboardLayoutHistory,
                      onLayoutSave: async (layout) => {
                        if(appearanceSaveLock.current)throw Error('Сохранение уже выполняется / Збереження вже триває');
                        appearanceSaveLock.current=true;setAppearanceSaving(true);
                        try {
                        const savedAt = new Date().toISOString();
                        const changes: Partial<UserSettings> = {...appearanceDraft,...captureAppearance(appearanceDraft),...captureNavigation(appearanceDraft),...layoutSettings(layout),dashboardCanvas:normalizeDashboardCanvas(layout.canvas),dashboardLayoutVersion:3,dashboardLayoutMode:'custom',dashboardLayoutUpdatedAt:savedAt};
                        await changeAppearanceLibrary(settings.userId,previous=>({...changes,dashboardLayoutHistory:[{savedAt:previous.dashboardLayoutUpdatedAt??savedAt,layout:dashboardDocumentFromSettings(previous)},...(previous.dashboardLayoutHistory??[])].slice(0,10)}));
                        if(useAppStore.getState().userId!==settings.userId)return;
                        useAppStore.setState({theme:appearanceDraft.theme,fontFamily:appearanceDraft.fontFamily,language:appearanceDraft.language});
                        setAppearanceDraft((current) => current ? { ...current, ...changes } as AppearanceDraft : current);
                        setSavedAppearance((current) => current ? { ...current, ...changes } as AppearanceDraft : current);
                        setMessage(language === "ru" ? "Оформление, холст и меню сохранены" : "Оформлення, полотно й меню збережено");
                        } finally {appearanceSaveLock.current=false;setAppearanceSaving(false)}
                      },
                    },
                    sections: {
                      order: appearanceDraft.dashboardSectionOrder,
                      hidden: appearanceDraft.dashboardHiddenSections,
                      sizes: appearanceDraft.dashboardSectionSizes,
                      onOrderChange: (dashboardSectionOrder) => setAppearanceDraft((current) => current ? { ...current, dashboardSectionOrder } : current),
                      onHiddenChange: (dashboardHiddenSections) => setAppearanceDraft((current) => current ? { ...current, dashboardHiddenSections } : current),
                      onSizeChange: (id, size) => setAppearanceDraft((current) => current ? { ...current, dashboardSectionSizes: { ...current.dashboardSectionSizes, [id]: size } } : current),
                    },
                    navigation: {
                      order: appearanceDraft.navigationOrder,
                      items: navigationItems,
                      groups: appearanceDraft.navigationGroups,
                      hiddenPaths: appearanceDraft.navigationHiddenPaths,
                      labels: appearanceDraft.navigationLabels,
                      position: appearanceDraft.sidebarPosition,
                      autoHide:appearanceDraft.sidebarAutoHide,
                      onAutoHideChange:androidApp ? undefined : sidebarAutoHide=>setAppearanceDraft(current=>current?{...current,sidebarAutoHide}:current),
                      onOrderChange: (navigationOrder) => setAppearanceDraft((current) => current ? { ...current, navigationOrder } : current),
                      onGroupsChange: (navigationGroups) => setAppearanceDraft((current) => current ? { ...current, navigationGroups } : current),
                      onHiddenPathsChange: (navigationHiddenPaths) => setAppearanceDraft((current) => current ? { ...current, navigationHiddenPaths } : current),
                      onLabelsChange: (navigationLabels) => setAppearanceDraft((current) => current ? { ...current, navigationLabels } : current),
                      onPositionChange: (sidebarPosition) => setAppearanceDraft((current) => current ? { ...current, sidebarPosition } : current),
                    },
                    cornerRadius: appearanceDraft.cornerRadius,
                    onCornerRadiusChange: (cornerRadius) => setAppearanceDraft((current) => current ? { ...current, cornerRadius } : current),
                    appIconVariant: appearanceDraft.appIconVariant,
                    onAppIconVariantChange: (appIconVariant) => setAppearanceDraft((current) => current ? { ...current, appIconVariant } : current),
                    labels: {
                      colors: language === "ru" ? "Цвет" : language === "uk" ? "Колір" : "Color",
                      personalization: language === "ru" ? "Персонализация" : language === "uk" ? "Персоналізація" : "Personalization",
                      fonts: language === "ru" ? "Шрифты" : language === "uk" ? "Шрифти" : "Fonts",
                      display: language === "ru" ? "Экран" : language === "uk" ? "Екран" : "Display",
                      sidebar: language === "ru" ? "Боковое меню" : language === "uk" ? "Бічне меню" : "Sidebar",
                      resetTheme: language === "ru" ? "Сбросить оформление" : language === "uk" ? "Скинути оформлення" : "Reset appearance",
                      addFont: language === "ru" ? "Добавить свой" : language === "uk" ? "Додати свій" : "Add custom",
                      removeFont: language === "ru" ? "Удалить свой шрифт" : language === "uk" ? "Видалити власний шрифт" : "Remove custom font",
                      light: t("settings.light"),
                      dark: t("settings.dark"),
                      system: t("settings.system"),
                      textSize: t("settings.fontSize"),
                      interfaceScale: language === "ru" ? "Масштаб интерфейса" : language === "uk" ? "Масштаб інтерфейсу" : "Interface scale",
                      small: t("settings.small"),
                      normal: t("settings.normal"),
                      large: t("settings.large"),
                      fontStyle: language === "ru" ? "Начертание" : language === "uk" ? "Накреслення" : "Font style",
                      regular: language === "ru" ? "Обычный" : language === "uk" ? "Звичайний" : "Regular",
                      bold: language === "ru" ? "Жирный" : language === "uk" ? "Жирний" : "Bold",
                      italic: language === "ru" ? "Курсив" : language === "uk" ? "Курсив" : "Italic",
                      oblique: language === "ru" ? "Наклонный" : language === "uk" ? "Нахилений" : "Oblique",
                      homeScreen: language === "ru" ? "Главный экран" : language === "uk" ? "Головний екран" : "Home screen",
                      homeScreenHint: language === "ru" ? "Перетаскивайте, меняйте размер или скрывайте виджеты" : language === "uk" ? "Перетягуйте, змінюйте розмір або приховуйте віджети" : "Drag, resize or hide widgets",
                      date: language === "ru" ? "Дата" : language === "uk" ? "Дата" : "Date",
                      time: language === "ru" ? "Время" : language === "uk" ? "Час" : "Time",
                      weather: language === "ru" ? "Погода" : language === "uk" ? "Погода" : "Weather",
                      streak: language === "ru" ? "Серия" : language === "uk" ? "Серія" : "Streak",
                      hide: language === "ru" ? "Скрыть" : language === "uk" ? "Приховати" : "Hide",
                      cornerRadius: language === "ru" ? "Закруглённость" : language === "uk" ? "Заокруглення" : "Corner radius",
                      appIcon: language === "ru" ? "Иконка Studelyx" : language === "uk" ? "Іконка Studelyx" : "Studelyx icon",
                      lesson: language === "ru" ? "Текущий урок" : language === "uk" ? "Поточний урок" : "Current lesson",
                      continue: language === "ru" ? "Продолжить чтение" : language === "uk" ? "Продовжити читання" : "Continue reading",
                      today: language === "ru" ? "Сегодняшние уроки" : language === "uk" ? "Сьогоднішні уроки" : "Today's lessons",
                      academic: language === "ru" ? "Учебный год" : language === "uk" ? "Навчальний рік" : "Academic year",
                      homework: language === "ru" ? "Ближайшее задание" : language === "uk" ? "Найближче завдання" : "Next homework",
                      stats: language === "ru" ? "Статистика" : language === "uk" ? "Статистика" : "Statistics",
                      recent: language === "ru" ? "Последние материалы" : language === "uk" ? "Останні матеріали" : "Recent materials",
                      favorites: language === "ru" ? "Недавно сохранённое" : language === "uk" ? "Нещодавно збережене" : "Recently saved",
                    },
                  }}
                />
                <input
                  ref={fontRef}
                  hidden
                  type="file"
                  accept=".ttf,.otf,.woff,.woff2,.ttc,font/ttf,font/otf,font/woff,font/woff2"
                  onChange={(event) => {
                    void selectCustomFont(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </div>
              </SettingsCanvas>
              <div className="appearance-save-bar appearance-wide">
                <span className={appearanceDirty||layoutDirty ? "dirty" : "saved"}>
                  <i />
                  {appearanceDirty||layoutDirty
                    ? appearanceText.unsaved
                    : appearanceText.saved}
                </span>
                <button
                  type="button"
                  className="secondary-button appearance-prominent-reset"
                  onClick={resetAppearanceToDefault}
                  disabled={appearanceSaving}
                >
                  <RotateCcw size={14} />
                  {language === "ru" ? "Сбросить оформление" : language === "uk" ? "Скинути оформлення" : "Reset appearance"}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={(!appearanceDirty&&!layoutDirty) || appearanceSaving}
                  onClick={()=>layoutControllerRef.current?layoutControllerRef.current.discard():resetAppearance()}
                >
                  <RotateCcw size={14} />
                  {t("common.cancel")}
                </button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={(!appearanceDirty&&!layoutDirty) || appearanceSaving}
                  onClick={(event) => void (layoutControllerRef.current?layoutControllerRef.current.save():saveAppearance(event))}
                >
                  <Save size={14} />
                  {t("common.save")}
                </button>
              </div>
            </section>
            <section className="settings-card card schedule-settings-card">
              {!androidApp&&schedulePage==='auto-open'&&<LessonAutoOpenSettings key={userId} userId={userId} language={language}/>}
              <div hidden={schedulePage!=='year'}><ProfileSchoolYear user={user} settings={settings} language={language} /></div>
              <div hidden={!schedulePreferencesOpen}>
              <ScheduleSettingsDialog key={userId} embedded settings={settings} navigationKey={location.key} initialSection={new URLSearchParams(location.search).get('scheduleSection') ?? undefined} onClose={() => {}} onSave={async (preferences, notifications) => {
                const fresh = await db.settings.get(settings.id);
                if (!fresh) throw new Error('Профіль недоступний');
                await commitSchedule(userId, 'Налаштування розкладу', scheduleDiff('settings', [fresh], [{...fresh, schedulePreferences:preferences, weekStartsOn:preferences.firstDay, showSaturday:preferences.days.includes(6), showCountdown:notifications.showCountdown, lessonTimerMode:notifications.lessonTimerMode}]));
                setMessage(language === 'ru' ? 'Настройки расписания сохранены' : 'Налаштування розкладу збережено');
              }}/>
              </div>
              <div hidden={schedulePage!=='transfer'}><ScheduleShareDialog embedded open userId={userId} onClose={()=>{}}/></div>
              <div hidden={schedulePage!=='clock'}>
              <SettingsCanvas key={`clock-${userId}`} userId={userId} scope="schedule-clock" language={language}>
              <div className="setting-row" data-settings-block="style"><span><strong>{language==='ru'?'Часы и стили виджетов':'Годинник і стилі віджетів'}</strong><small>{language==='ru'?'Часы, формат времени, секунды и отсчёт теперь собраны в редакторе холста.':'Годинник, формат часу, секунди й відлік тепер зібрані в редакторі полотна.'}</small></span><button type="button" className="secondary-button" onClick={()=>navigate('/settings?section=appearance&appearancePanel=editor&setting=widget-styles')}>{language==='ru'?'Открыть стили виджетов':'Відкрити стилі віджетів'}</button></div>
              <div className="setting-row" data-settings-block="bells"><span><strong>{t("schedule.activeTemplate")}</strong><small>{language === "ru" ? "Шаблоны и время уроков — во вкладке «Звонки»" : "Шаблони й час уроків — у вкладці «Дзвінки»"}</small></span><button type="button" className="secondary-button" onClick={() => navigate('/schedule?tab=bells')}>{language === "ru" ? "Открыть звонки" : "Відкрити дзвінки"}</button></div>
              </SettingsCanvas>
              </div>
            </section>
            {/* Organization / vacation generator removed per user request */}
            <section className="settings-card card notification-settings-card">
              <header>
                <span>
                  <Bell size={19} />
                </span>
                <div>
                  <h2>{t("settings.notifications")}</h2>
                  <p>{t("settings.notificationsOff")}</p>
                </div>
              </header>
              <SettingsCanvas key={`notifications-${userId}`} userId={userId} scope="notifications" language={language}>
              <LessonCallPhone userId={userId} language={language}/>
              {!androidApp && <div data-settings-block="desktop-notices"><DesktopNotificationSettings language={language} sound={settings.notificationSound??true}/></div>}
              <section data-settings-block="lesson-reminders" className="notification-lesson-settings">
                {activeSection === 'notifications' && <ScheduleSettingsDialog key={userId} embedded settings={settings} initialSection="notifications" onClose={() => {}} onSave={async (_, values) => {
                  const {lessonNotifications, breakNotifications, notificationMinutes, lessonEndReminderMinutes, lessonBellSound, lessonBellAnimation, lessonSounds} = values;
                  await db.settings.update(settings.id, {lessonNotifications, breakNotifications, notificationMinutes, lessonEndReminderMinutes, lessonBellSound, lessonBellAnimation, lessonSounds});
                  setMessage(language === 'ru' ? 'Уведомления сохранены' : 'Сповіщення збережено');
                }}/>}
              </section>
              <div className="setting-row" data-settings-block="notification-sound">
                <span><strong>{language === "uk" ? "Звук сповіщень" : "Звук уведомлений"}</strong><small>{language === "uk" ? "М'який двотональний сигнал Studelyx" : "Мягкий двухтональный сигнал Studelyx"}</small></span>
                <Switch aria-label={language === "uk" ? "Звук сповіщень" : "Звук уведомлений"} checked={settings.notificationSound ?? true} onChange={(event) => updateSettings({ notificationSound: event.target.checked })} />
              </div>
              <div className="setting-row interface-sound-setting" data-settings-block="interface-sounds">
                <span>
                  <strong>{language === "uk" ? "Звуки інтерфейсу" : "Звуки интерфейса"}</strong>
                  <small>{language === "uk" ? "Натискання, перемикання та переміщення елементів" : "Клики, переключения и перемещение элементов"}</small>
                </span>
                <div className="interface-sound-controls">
                  {(settings.interfaceSounds ?? true) && (
                    <label className="interface-volume" title={language === "uk" ? "Гучність" : "Громкость"}>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={settings.interfaceSoundVolume ?? 28}
                        onChange={(event) => updateSettings({ interfaceSoundVolume: Number(event.target.value) })}
                      />
                      <small>{settings.interfaceSoundVolume ?? 28}%</small>
                    </label>
                  )}
                  <Switch
                    
                    aria-label={language === "uk" ? "Звуки інтерфейсу" : "Звуки интерфейса"}
                    checked={settings.interfaceSounds ?? true}
                    onChange={(event) => updateSettings({ interfaceSounds: event.target.checked })}
                  />
                </div>
              </div>

              <div className="setting-row" data-setting="homework-reminders" data-settings-block="homework-reminders">
                <span>
                  <strong>{t("settings.homeworkNotifications")}</strong>
                  <small>
                    {language === "ru"
                      ? "Перед приближением срока"
                      : "Перед наближенням терміну"}
                  </small>
                </span>
                <Switch
                  
                  aria-label={t("settings.homeworkNotifications")}
                  checked={settings.homeworkNotifications}
                  onChange={(event) =>
                    toggleNotification(
                      "homeworkNotifications",
                      event.target.checked,
                    )
                  }
                />
              </div>
              <div data-settings-block="debts" data-settings-title={language==='ru'?'Напоминания о долгах':'Нагадування про борги'}><HomeworkDebtSettings key={userId} userId={userId} settings={settings} language={language}/></div>
              <div className="setting-row" data-setting="news-notifications" data-settings-block="news-notifications">
                <span>
                  <strong>
                    {language === "ru"
                      ? "Новости и объявления"
                      : "Новини й оголошення"}
                  </strong>
                  <small>
                    {language === "ru"
                      ? "Новые сообщения и изменения расписания"
                      : "Нові повідомлення та зміни розкладу"}
                  </small>
                </span>
                <Switch
                  
                  aria-label={language === "uk" ? "Сповіщення про новини" : "Уведомления о новостях"}
                  checked={settings.newsNotifications}
                  onChange={(event) =>
                    toggleNotification(
                      "newsNotifications",
                      event.target.checked,
                    )
                  }
                />
              </div>
              </SettingsCanvas>
            </section>
            <TelegramNewsCard
              userId={userId}
              language={language}
              onMessage={(value) => {
                setMessage(value);
              }}
            />
            <CloudSyncCard
              userId={userId}
              language={language}
              name={user.name}
            />
            {!androidApp && <TeamsConnectionCard userId={userId} language={language} />}
            <GdzSourcesCard userId={userId} language={language} />
            <section className="settings-card card data-card compact-data-card">
              <header>
                <span>
                  <Database size={19} />
                </span>
                <div>
                  <h2>{t("settings.data")}</h2>
                  <p>
                    {language === "ru"
                      ? "Все данные, включая PDF и расписание"
                      : "Усі дані, зокрема PDF і розклад"}
                  </p>
                </div>
              </header>
              <SettingsCanvas key={`data-${userId}`} userId={userId} scope="data" language={language}>
              <div data-settings-block="transfer" data-settings-title={language==='ru'?'Импорт и резервные копии':'Імпорт і резервні копії'}><UniversalImport userId={userId} settings={settings} language={language} onRestore={restore} onBackup={backup}/></div>
              {!androidApp && <div data-settings-block="downloads" data-settings-title={language==='ru'?'Папка сохранения':'Папка збереження'}><DownloadLocationSettings language={language}/></div>}
              <div data-settings-block="test-profile" data-settings-title={language==='ru'?'Тестовый профиль':'Тестовий профіль'}><TestProfileCard language={language}/></div>
              <details className="data-action-group" data-settings-block="maintenance"><summary>{language === 'ru' ? 'Обслуживание хранилища' : 'Обслуговування сховища'}</summary><button className="secondary-button" onClick={clearCache}><RotateCcw size={16}/>{t("settings.clearCache")}</button></details>
              <div className="data-action-group data-danger-zone" data-settings-block="deletion"><strong>{language === "ru" ? "Удаление данных" : "Видалення даних"}</strong><small>{language === "ru" ? "Эти действия нельзя отменить" : "Ці дії неможливо скасувати"}</small><div className="settings-actions">
                <button
                  className="secondary-button danger-soft"
                  onClick={deleteCurrentProfile}
                >
                  <UserRound size={16} />
                  {t("settings.deleteProfile")}
                </button>
                <button
                  className="secondary-button danger-soft"
                  onClick={reset}
                >
                  <Trash2 size={16} />
                  {t("settings.reset")}
                </button>
              </div></div>
              </SettingsCanvas>
            </section>
            <section className="settings-card card about-card">
              <header>
                <span>
                  <Info size={19} />
                </span>
                <div>
                  <h2>Studelyx</h2>
                  <p>{installedVersion}{androidBuild ? "" : " · Release Candidate 1"}</p>
                </div>
              </header>
              <SettingsCanvas key={`about-${userId}`} userId={userId} scope="about" language={language}>
              {!androidApp && <section data-settings-block="updates" className={`studyflow-update-center is-${updateState}`} aria-busy={updateState === "checking"}>
                <header>
                  <span><Rocket size={18} /></span>
                  <div>
                    <h3>{language === "ru" ? "Обновления Studelyx" : "Оновлення Studelyx"}</h3>
                    <p>{language === "ru" ? "Исправления, новые функции и улучшения стабильности." : "Виправлення, нові функції та покращення стабільності."}</p>
                  </div>
                </header>
                <div className="studyflow-update-status">
                  <span className="studyflow-update-status__icon">{updateState === "checking" ? <RotateCcw className="update-check-spin" size={17} /> : <Check size={17} />}</span>
                  <div><strong>{updateStatusTitle}</strong><small>{language === "ru" ? `Сейчас установлена версия ${installedVersion}` : `Зараз встановлено версію ${installedVersion}`}</small></div>
                  <button type="button" className="secondary-button" disabled={updateState === "checking" || updateState === "downloading"} onClick={() => void checkForUpdates()}><RotateCcw size={15} />{language === "ru" ? "Проверить обновления" : "Перевірити оновлення"}</button>
                </div>
                {updateMessage && updateState !== "idle" && <p className={`studyflow-update-message update-message--${updateState}`}>{updateMessage}</p>}
                {updateState === "downloading" && <div className="update-progress"><div className="update-progress__track"><div className="update-progress__value" style={{ width: `${updateProgress}%` }} /></div><span>{updateProgress}%</span></div>}
                <div className="studyflow-update-version"><span>{language === "ru" ? "Версия" : "Версія"} {CHANGELOG_RELEASES[0].version}</span><button type="button" onClick={() => { setSelectedReleaseId(CHANGELOG_RELEASES[0].id); setReleaseJournalOpen(true); }}>{language === "ru" ? "Что нового" : "Що нового"}</button></div>
                <button type="button" className="studyflow-update-journal" onClick={() => setReleaseJournalOpen(true)}><span><strong>{language === "ru" ? "Показать журнал обновлений" : "Показати журнал оновлень"}</strong><small>{CHANGELOG_RELEASES.length} {language === "ru" ? "версий в истории" : "версій в історії"}</small></span><ChevronDown size={18} /></button>
              </section>}
              {managedUpdates.length > 0 && <section data-settings-block="published-updates" className="managed-update-list">
                <header><Rocket size={17} /><strong>{language === "ru" ? "Опубликовано через мини-админку" : "Опубліковано через міні-адмінку"}</strong></header>
                {managedUpdates.map((entry) => <article key={entry.id}>
                  <div><b>{entry.version ?? (language === "ru" ? "Обновление" : "Оновлення")}</b><strong>{entry.title}</strong><p>{entry.description}</p></div>
                  {entry.changes.length > 0 && <ul>{entry.changes.map((change) => <li key={change}><Check size={13} />{change}</li>)}</ul>}
                </article>)}
              </section>}
              <div data-settings-block="policy" data-settings-title={language==='ru'?'Условия и политика':'Умови та політика'}><SocialPolicyDraft ru={language === 'ru'} /></div>
              <details data-settings-block="support" ref={supportRef} className="about-support" open={supportOpen} onToggle={(event) => setSupportOpen(event.currentTarget.open)}>
                <summary><CircleHelp size={21} /><span><strong>{language === "ru" ? "Помощь и обратная связь" : "Допомога та зворотний зв’язок"}</strong><small>{language === "ru" ? "FAQ, сообщение об ошибке и связь с разработчиком" : "FAQ, повідомлення про помилку та зв’язок із розробником"}</small></span><ChevronDown size={18} /></summary>
                <SupportPage embedded />
              </details>
              </SettingsCanvas>
            </section>
            <section className="settings-card card community-privacy-card">
              <header>
                <span><ShieldCheck size={19} /></span>
                <div>
                  <h2>{language === "ru" ? "Приватность сообщества" : "Приватність спільноти"}</h2>
                  <p>{language === "ru" ? "Выберите, что увидят другие пользователи" : "Оберіть, що бачитимуть інші користувачі"}</p>
                </div>
              </header>
              <form className="community-privacy-form" onSubmit={savePrivacy}>
                <SettingsCanvas key={`privacy-${userId}`} userId={userId} scope="privacy" language={language}>
                <div data-settings-block="privacy-help" data-settings-title={language==='ru'?'Хранение данных':'Збереження даних'}>
                <details className="settings-inline-help"><summary>ⓘ {language==='ru'?'Где хранятся мои данные?':'Де зберігаються мої дані?'}</summary><p>{language==='ru'?'Studelyx хранит учебные данные локально на этом устройстве. Подключение облачной синхронизации позволяет переносить профиль между устройствами; публичность в сообществе настраивается отдельно. Локальная резервная копия может содержать личные данные — передавайте её только доверенным людям.':'Studelyx зберігає навчальні дані локально на цьому пристрої. Підключення хмарної синхронізації дає змогу переносити профіль між пристроями; публічність у спільноті налаштовується окремо. Локальна резервна копія може містити особисті дані — передавайте її лише довіреним людям.'}</p></details>
                </div>
                <div data-settings-block="ghost-mode" data-settings-title={language==='ru'?'Режим невидимки':'Режим невидимки'}><GhostModeFields key={user.id} user={user} ru={language === 'ru'} /></div>
                <label className="privacy-presence-select" data-settings-block="presence">
                  <span><Eye size={16} />{language === "ru" ? "Статус сети" : "Статус мережі"}</span>
                  <select name="presenceStatus" defaultValue={user.presenceStatus ?? "online"}>
                    <option value="online">{language === "ru" ? "В сети" : "У мережі"}</option>
                    <option value="away">{language === "ru" ? "Нет на месте" : "Немає на місці"}</option>
                    <option value="dnd">{language === "ru" ? "Не беспокоить" : "Не турбувати"}</option>
                    <option value="invisible">{language === "ru" ? "Невидимый" : "Невидимий"}</option>
                  </select>
                  <small>{language === "ru" ? "При бездействии статус «В сети» временно меняется на «Нет на месте»." : "За відсутності активності статус «У мережі» тимчасово змінюється на «Немає на місці»."}</small>
                </label>
                {([
                  ["profileVisibility", language === "ru" ? "Кто видит профиль" : "Хто бачить профіль", user.profileVisibility ?? "everyone"],
                  ["statisticsVisibility", language === "ru" ? "Кто видит учебную статистику" : "Хто бачить навчальну статистику", user.statisticsVisibility ?? "everyone"],
                  ["lastSeenVisibility", language === "ru" ? "Кто видит статус и последнее посещение" : "Хто бачить статус і останнє відвідування", user.lastSeenVisibility ?? "friends"],
                  ["friendRequestVisibility", language === "ru" ? "Кто может добавлять в друзья" : "Хто може додавати в друзі", user.friendRequestVisibility ?? "everyone"],
                  ["reputationVisibility", language === "ru" ? "Кто может ставить +rep" : "Хто може ставити +rep", user.reputationVisibility ?? "everyone"],
                  ["commentVisibility", language === "ru" ? "Кто может комментировать профиль" : "Хто може коментувати профіль", user.commentVisibility ?? "everyone"],
                ] as Array<[string, string, PrivacyAudience]>).map(([name, label, value]) => (
                  <label key={name} data-settings-block={name.replace(/[A-Z]/g,letter=>'-'+letter.toLowerCase())} data-settings-title={label}>
                    <span>{name === 'profileVisibility' ? <UserRound size={16} /> : name === 'statisticsVisibility' ? <Medal size={16} /> : name === 'lastSeenVisibility' ? <EyeOff size={16} /> : name === 'friendRequestVisibility' ? <UserPlus size={16} /> : name === 'reputationVisibility' ? <ShieldCheck size={16} /> : <MessageCircle size={16} />}{label}</span>
                    <select name={name} defaultValue={value}>
                      <option value="everyone">{language === "ru" ? "Все пользователи" : "Усі користувачі"}</option>
                      <option value="friends">{language === "ru" ? "Только друзья" : "Лише друзі"}</option>
                      <option value="nobody">{language === "ru" ? "Никто" : "Ніхто"}</option>
                    </select>
                  </label>
                ))}
                {!connectedCloudUser && <p className="privacy-account-note"><Cloud size={16} />{language === "ru" ? "Настройки сохранятся локально и начнут действовать после подключения аккаунта." : "Налаштування збережуться локально й почнуть діяти після підключення акаунта."}</p>}
                </SettingsCanvas>
                <div className="form-actions">
                  <button className="primary-button"><Save size={15} />{language === "ru" ? "Сохранить приватность" : "Зберегти приватність"}</button>
                </div>
              </form>
            </section>
            <section className="settings-card card general-settings-card">
              <SettingsCanvas key={`general-${userId}`} userId={userId} scope="general" language={language}>
                {!androidApp && <div data-settings-block="shortcuts" data-settings-title={language==='ru'?'Горячие клавиши':language==='uk'?'Гарячі клавіші':'Keyboard shortcuts'}><ShortcutSettings settings={settings} language={language}/></div>}
              <div data-settings-block="weather" data-settings-title={language==='ru'?'Погода':'Погода'}><WeatherSettings language={language}/></div>
              {!androidApp && <div data-settings-block="desktop" data-settings-title={language==='ru'?'Фоновая работа':'Фонова робота'}><DesktopBackgroundCard language={language}/></div>}
              <div className="setting-row" data-settings-block="readability"><span><strong>{language === 'ru' ? 'Язык и читаемость' : 'Мова й читабельність'}</strong><small>{language === 'ru' ? 'Размер, качество шрифта и масштаб интерфейса' : 'Розмір, якість шрифту й масштаб інтерфейсу'}</small></span><button type="button" className="secondary-button" onClick={() => navigate('/settings?section=appearance',{replace:true})}>{language === 'ru' ? 'Внешний вид' : 'Вигляд'}</button></div>
              </SettingsCanvas>
            </section>
            {!androidApp && <section className="settings-card card discord-settings-card">
              <h2>Discord</h2>
              <DiscordPresenceCard enabled={settings.discordRichPresence ?? false} privateMode={Boolean(user.ghostMode?.enabled && user.ghostMode.hideStatus)} ru={language === 'ru'} onChange={(enabled) => updateSettings({ discordRichPresence: enabled })} />
            </section>}
          </div>
        </section>
      </div>
      <Modal
        open={releaseJournalOpen}
        onClose={() => setReleaseJournalOpen(false)}
        title={aboutText.history}
        className="release-journal-dialog"
      >
        <p className="release-journal-hint">{aboutText.historyHint}</p>
        <div className="changelog-layout release-journal-layout">
          <nav aria-label={aboutText.history}>
            {CHANGELOG_RELEASES.map((release) => (
              <button type="button" className={selectedRelease.id === release.id ? "active" : ""} onClick={() => setSelectedReleaseId(release.id)} key={release.id}>
                <span>{release.version}</span>
                <div><strong>{release.content[changelogLocale].title}</strong><small>{release.date}</small></div>
                {release.current && <i>{aboutText.current}</i>}
              </button>
            ))}
          </nav>
          <article className="changelog-release" key={selectedRelease.id}>
            <header><div><small>{aboutText.released}</small><time>{selectedRelease.date}</time></div><code>{selectedRelease.code}</code></header>
            <h3>{selectedRelease.content[changelogLocale].title}</h3>
            <h4>{aboutText.changes}</h4>
            <ul>{selectedRelease.content[changelogLocale].changes.map((change) => <li key={change}><Check size={14} />{change}</li>)}</ul>
          </article>
        </div>
      </Modal>
      <Modal
        open={updateModalOpen}
        onClose={() => updateState !== "downloading" && setUpdateModalOpen(false)}
        title={language === "ru" ? "Доступно обновление" : "Доступне оновлення"}
        className={`update-dialog update-dialog--${updateState}`}
      >
        <div className="update-dialog-version">
          <span><Rocket size={25} /></span>
          <div>
            <small>{language === "ru" ? "Новая версия Studelyx" : "Нова версія Studelyx"}</small>
            <div className="update-dialog-version-row">
              <strong>{availableVersion ?? "—"}</strong>
              <em>{language === "ru" ? `Установлена ${installedVersion}` : `Встановлена ${installedVersion}`}</em>
            </div>
          </div>
        </div>
        <div className="update-dialog-steps" aria-label={language === "ru" ? "Состояние обновления" : "Стан оновлення"}>
          <span className="done"><Check size={13} />{language === "ru" ? "Найдено" : "Знайдено"}</span><i />
          <span className={updateState === "downloading" || updateState === "downloaded" ? "done" : ""}><Download size={13} />{language === "ru" ? "Загрузка" : "Завантаження"}</span><i />
          <span className={updateState === "downloaded" ? "done" : ""}><Rocket size={13} />{language === "ru" ? "Установка" : "Встановлення"}</span>
        </div>
        <div className="update-dialog-notes">
          <div className="update-dialog-notes-title"><Info size={15} /><strong>{language === "ru" ? "Что изменилось" : "Що змінилося"}</strong></div>
          <ul>{(updateReleaseNotes.length ? updateReleaseNotes : CHANGELOG_RELEASES[0].content[changelogLocale].changes).map((note, index) => <li key={`${index}-${note}`}>{note}</li>)}</ul>
        </div>
        <p className="update-backup-warning"><ShieldCheck size={16} />{language === "ru" ? "Перед обновлением сохраните полную резервную копию локальных данных в разделе «Данные»." : "Перед оновленням збережіть повну резервну копію локальних даних у розділі «Дані»."}</p>
        {(updateState === "downloading" || updateState === "downloaded") && <div className="update-dialog-progress"><div><span style={{ width: `${updateProgress}%` }} /></div><small>{updateState === "downloaded" ? (language === "ru" ? "Готово к установке" : "Готово до встановлення") : `${updateProgress}%`}</small></div>}
        {updateMessage && <p className={`update-message update-message--${updateState}`}>{updateMessage}</p>}
        <div className="update-dialog-actions">
          {updateState === "available" && <><div className="update-snooze-control"><select value={updateSnoozeDays} onChange={(event) => setUpdateSnoozeDays(Number(event.target.value))} aria-label={language === "ru" ? "Отложить обновление" : "Відкласти оновлення"}><option value={1}>{language === "ru" ? "На 1 день" : "На 1 день"}</option><option value={3}>{language === "ru" ? "На 3 дня" : "На 3 дні"}</option><option value={7}>{language === "ru" ? "На неделю" : "На тиждень"}</option></select><button type="button" className="secondary-button" onClick={() => void postponeUpdate()}>{language === "ru" ? "Напомнить позже" : "Нагадати пізніше"}</button></div><button type="button" className="primary-button" onClick={() => void downloadUpdate()}>{language === "ru" ? "Установить" : "Встановити"}</button></>}
          {updateState === "downloaded" && <button type="button" className="primary-button" onClick={() => void installUpdate()}>{language === "ru" ? "Перезапустить и установить" : "Перезапустити й встановити"}</button>}
        </div>
      </Modal>
      <AvatarPicker
        open={avatarPickerOpen}
        language={language}
        currentImage={avatarImage}
        onClose={() => setAvatarPickerOpen(false)}
        onChooseFile={(file) => {
          setAvatarPickerOpen(false);
          void selectAvatar(file);
        }}
        onChooseUrl={(url) => {
          setAvatarImage(url);
          setAvatarPickerOpen(false);
        }}
      />
      <AvatarCropper
        file={avatarFile}
        language={language}
        initialShape={avatarShape}
        onClose={() => setAvatarFile(undefined)}
        onSave={(image, shape) => {
          setAvatarImage(image);
          setAvatarShape(shape);
          setAvatarFile(undefined);
        }}
      />
    </div>
  );
}
