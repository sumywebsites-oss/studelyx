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

import { CHANGELOG_RELEASES as journal, type ChangelogLocale } from '../services/releaseHistory'
const CHANGELOG_RELEASES = journal.map(release => ({ ...release, current: release.id === 'v105rc1' }))
const bundledVersion = CHANGELOG_RELEASES.find(release => release.current)!.version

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
  const installedVersion = androidBuild ? "1.0 Beta" : currentVersion ?? bundledVersion;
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
                <div className="studyflow-update-version"><span>{language === "ru" ? "Версия" : "Версія"} {installedVersion}</span><button type="button" onClick={() => { setSelectedReleaseId(CHANGELOG_RELEASES[0].id); setReleaseJournalOpen(true); }}>{language === "ru" ? "Что нового" : "Що нового"}</button></div>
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
            <ul>{[...selectedRelease.content[changelogLocale].changes,...(selectedRelease.fixes?.[changelogLocale]??[])].map((change) => <li key={change}><Check size={14} />{change}</li>)}</ul>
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
