import { androidApp } from '../config/android';
import { androidWidgets } from '../services/androidWidgets';
import { useLiveQuery } from "dexie-react-hooks";
import {DesktopLessonStatus} from '../components/DesktopLessonStatus';
import {LensLauncher} from '../components/LensLauncher';
import { describeShortcut, matchesShortcut, profileShortcuts } from '../services/appShortcuts';
import {DashboardBackground} from '../components/DashboardBackground';
import {normalizeDashboardBackground} from '../services/dashboardBackground';
import {TestProfileBanner} from '../components/TestProfileCard';
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import {PageFrame, useSystemReducedMotion} from '../components/PageTransition';
import { ControlMorphIcon } from '../components/ControlMorphIcon';
import {ThemeMorphIcon} from '../components/ThemeMorphIcon';
import { AnimatePresence, MotionConfig } from "framer-motion";
import {
  BookOpen,
  BarChart3,
  CalendarDays,
  Cloud,
  Download,
  HardDrive,
  Heart,
  Home,
  LibraryBig,
  Newspaper,
  Search,
  Settings,
  Sigma,
  Tags,
  Trophy,
  Trash2,
  UsersRound,
  X,
} from "lucide-react";
import '../components/ScrollEffects.css';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import './HorizontalNavigation.css';
import { NavLink, useLocation, useNavigate, useOutlet } from "react-router-dom";
import { CommandSearch } from "../components/CommandSearch";
import {rememberSettingsReturn} from '../services/settingsReturn';
import { FocusSessionController } from "../components/FocusSessionController";
import { LessonBellController } from "../components/LessonBellController";
import { AchievementTracker } from "../components/AchievementTracker";
import { BirthdayCelebration } from "../components/BirthdayCelebration";
import { VacationCelebration } from "../components/VacationCelebration";
import { AcademicYearExperience } from "../components/AcademicYearExperience";
import { ParentalAgeObserver, ParentalGate } from '../components/ParentalControls';
import { Logo } from "../components/Logo";
import { OfflineBanner } from "../components/OfflineBanner";
import { NotificationCenter } from "../components/NotificationCenter";
import { NotificationToast } from "../components/NotificationToast";
import { ProfileWelcome } from '../components/ProfileWelcome';
import { hasAppLock } from '../services/appLock';
import { InterfaceSoundController } from "../components/InterfaceSoundController";
import {HomeAudioPlayer} from '../components/HomeAudioPlayer';
import { PageErrorBoundary } from "../components/PageErrorBoundary";
import { UserAvatar } from "../components/UserAvatar";
import { UndoDeleteToast } from "../components/UndoDeleteToast";
import { db } from "../database/db";
import { useTranslation } from "../i18n";
import { resolveAppFontFamily } from "../services/fonts";
import { runLocalNotifications, refreshNotificationSchedule } from "../services/notifications";
import { desktopBackground, isDesktopWindowHidden, sendDesktopNotification, useDesktopBackgroundState, useDesktopCoordinator } from "../services/desktopBackground";
import { effectiveSocialPrivacy } from '../services/ghostMode';
import { recordNotificationHistory,markNotificationHistoryRead } from "../services/notificationHistory";
import { AutoUpdateChecker } from "../components/AutoUpdateChecker";
import { subscribePublishedAdminContent } from "../services/contentAdmin";
import { recordActivity } from "../services/activityHistory";
import { changeThemeWithCircle } from "../services/themeTransition";
import {useSolarTheme} from '../services/solarTheme';
import { recordDailyVisit } from "../services/streaks";
import { useAppStore } from "../store/useAppStore";
import { firebaseAuth } from "../services/firebase";
import { updateCurrentPresence } from "../services/userDirectory";
import { useDiscordPresence } from "../services/discordPresence";
import { onAuthStateChanged } from "firebase/auth";
import type { NotificationHistoryEntry } from "../types";
import './SidebarAutoHide.css';
import {CompactSidebarHint,SidebarProfileLayer} from './SidebarOverlays';

type NavigationItem = {
  to: string;
  key: string;
  icon: typeof Home;
  end?: boolean;
  iconOnly?: boolean;
};

const studyNavItems: NavigationItem[] = [
  { to: "/", key: "nav.home", icon: Home, end: true },
  { to: "/subjects", key: "nav.subjects", icon: Tags },
  { to: "/books", key: "nav.books", icon: LibraryBig },
  { to: "/answers", key: "nav.answers", icon: Sigma },
];

const organizationNavItems: NavigationItem[] = [
  { to: "/schedule", key: "nav.schedule", icon: CalendarDays },
  { to: "/homework", key: "nav.homework", icon: BookOpen },
  { to: "/news", key: "nav.news", icon: Newspaper },
  { to: "/favorites", key: "nav.favorites", icon: Heart },
  { to: "/achievements", key: "nav.achievements", icon: Trophy },
  { to: "/community", key: "nav.community", icon: UsersRound },
];

const systemNavItems: NavigationItem[] = [
  { to: "/statistics", key: "nav.statistics", icon: BarChart3, iconOnly: true },
  { to: "/downloads", key: "nav.downloads", icon: Download, iconOnly: true },
  { to: "/trash", key: "nav.trash", icon: Trash2, iconOnly: true },
];

const navItems = [...studyNavItems, ...organizationNavItems, ...systemNavItems];

const mobilePrimary = navItems.filter((item) =>
  ["/", "/books", "/schedule", "/homework"].includes(item.to),
);
const mobileSecondary = navItems.filter(
  (item) => !mobilePrimary.includes(item),
);

const routeActivity: Array<{
  match: (path: string) => boolean;
  uk: string;
  ru: string;
}> = [
  {
    match: (path) => path === "/",
    uk: "Відкрито головний екран",
    ru: "Открыт главный экран",
  },
  {
    match: (path) => path === "/subjects",
    uk: "Відкрито предмети",
    ru: "Открыты предметы",
  },
  {
    match: (path) => path === "/books",
    uk: "Відкрито бібліотеку",
    ru: "Открыта библиотека",
  },
  {
    match: (path) => path.startsWith("/books/"),
    uk: "Відкрито підручник",
    ru: "Открыт учебник",
  },
  {
    match: (path) => path === "/answers",
    uk: "Відкрито готові відповіді",
    ru: "Открыты готовые ответы",
  },
  {
    match: (path) => path === "/schedule",
    uk: "Відкрито розклад",
    ru: "Открыто расписание",
  },
  {
    match: (path) => path === "/homework",
    uk: "Відкрито домашні завдання",
    ru: "Открыты домашние задания",
  },
  {
    match: (path) => path === "/news",
    uk: "Відкрито новини",
    ru: "Открыты новости",
  },
  {
    match: (path) => path === "/favorites",
    uk: "Відкрито збережене",
    ru: "Открыто сохранённое",
  },
  {
    match: (path) => path === "/achievements",
    uk: "Відкрито досягнення",
    ru: "Открыты достижения",
  },
  {
    match: (path) => path === "/statistics",
    uk: "Відкрито статистику",
    ru: "Открыта статистика",
  },
  {
    match: (path) => path === "/community",
    uk: "Відкрито спільноту",
    ru: "Открыто сообщество",
  },
  {
    match: (path) => path === "/downloads",
    uk: "Відкрито завантаження",
    ru: "Открыты загрузки",
  },
  {
    match: (path) => path === "/support",
    uk: "Відкрито довідку",
    ru: "Открыта помощь",
  },
  {
    match: (path) => path === "/settings",
    uk: "Відкрито налаштування",
    ru: "Открыты настройки",
  },
  {
    match: (path) => path === "/search",
    uk: "Відкрито пошук",
    ru: "Открыт поиск",
  },
];

export function AppShell() {
  useEffect(watchLessonCallPhone,[]);
  const { t, language } = useTranslation();
  const location = useLocation();
  const [settingsShell, setSettingsShell] = useState(location.pathname === '/settings');
  const navigate = useNavigate();
  const outlet = useOutlet();
  const userId = useAppStore((state) => state.userId)!;
  const theme = useAppStore((state) => state.theme);
  const visibleTheme=useSolarTheme()??theme;
  const setTheme = useAppStore((state) => state.setTheme);
  const setCommandOpen = useAppStore((state) => state.setCommandOpen);
  const savedSidebarCollapsed = useAppStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useAppStore((state) => state.toggleSidebar);
  const fontFamily = useAppStore((state) => state.fontFamily);
  const showProfileChooser = useAppStore((state) => state.logout);
  const unlockedUserId = useAppStore(state => state.unlockedUserId);
  const user = useLiveQuery(() => db.users.get(userId), [userId]);
  const syncAccount = useLiveQuery(
    () => db.syncAccounts.where("userId").equals(userId).first(),
    [userId],
  );
  const settings = useLiveQuery(
    () => db.settings.where("userId").equals(userId).first(),
    [userId],
  );
  const [moreOpen, setMoreOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [cloudUid, setCloudUid] = useState(firebaseAuth.currentUser?.uid ?? "");
  useEffect(() => onAuthStateChanged(firebaseAuth, (account) => setCloudUid(account?.uid ?? "")), []);
  const activeCloudUid = syncAccount?.accountId === cloudUid ? cloudUid : "";
  const desktopState = useDesktopBackgroundState();
  const shortcuts = profileShortcuts(settings?.userId === userId ? settings.shortcuts : undefined);
  useDesktopCoordinator(language, Boolean(activeCloudUid), navigate, userId, shortcuts.globalLens ? shortcuts.lens : null);
  useDiscordPresence(Boolean(settings?.discordRichPresence), Boolean(user?.ghostMode?.enabled && user.ghostMode.hideStatus), location.pathname, language);
  const automaticSyncEnabled = Boolean(syncAccount?.autoSync);
  const presenceReady = Boolean(user);
  const preferredPresenceStatus = user ? effectiveSocialPrivacy(user).presenceStatus : "online";
  useEffect(() => {
    if (!activeCloudUid || !presenceReady) return;
    let lastPresenceRefresh = 0;
    const refreshPresence = () => {
      lastPresenceRefresh = Date.now();
      void updateCurrentPresence(preferredPresenceStatus, isDesktopWindowHidden() || document.visibilityState !== "visible").catch(() => undefined);
    };
    const backgroundPresence = () => { if (Date.now() - lastPresenceRefresh >= 55_000) refreshPresence(); };
    refreshPresence();
    const timer = window.setInterval(refreshPresence, 60_000);
    document.addEventListener("visibilitychange", refreshPresence);
    window.addEventListener("studelyx:desktop-visibility", refreshPresence);
    window.addEventListener("focus", refreshPresence);
    window.addEventListener("studelyx:background-tick", backgroundPresence);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshPresence);
      window.removeEventListener("studelyx:desktop-visibility", refreshPresence);
      window.removeEventListener("focus", refreshPresence);
      window.removeEventListener("studelyx:background-tick", backgroundPresence);
      void updateCurrentPresence(preferredPresenceStatus, true).catch(() => undefined);
    };
  }, [activeCloudUid, preferredPresenceStatus, presenceReady]);
  useDaypartNotifications(userId, language);
  const [toastQueue,setToastQueue] = useState<NotificationHistoryEntry[]>([]);
  const toast=toastQueue.find(entry=>entry.userId===userId);
  const notificationSeen=useRef<{userId:string;ids:Set<string>}>({userId:'',ids:new Set()});
  const previousRoute = useRef(location.pathname);
  const recentNotifications = useLiveQuery(async () => {
    const entries = await db.notificationHistory
      .where("userId")
      .equals(userId)
      .toArray();
    return entries.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [userId]);
  const closeToast = useCallback(() => setToastQueue(queue=>queue.slice(1)), []);
  useEffect(() => {
    if (!androidApp) return;
    const openSchedule = () => { void androidWidgets.consumeScheduleTap().then(({open}) => { if (open) navigate('/schedule') }).catch(() => undefined) };
    openSchedule();
    window.addEventListener('studelyx:widget-tap', openSchedule);
    return () => window.removeEventListener('studelyx:widget-tap', openSchedule);
  }, [navigate]);
  const nativePlatform = Capacitor.isNativePlatform();
  const reduceMotion = settings?.reducedMotion ?? false;
  const systemReducedMotion = useSystemReducedMotion();
  const pageTransition = reduceMotion || systemReducedMotion ? 'none' : settings?.dashboardCanvas?.cards?.pageTransition ?? 'fade';
  const wallpaper = normalizeDashboardBackground(settings?.dashboardCanvas?.background);
  const globalWallpaper = settings?.userId===userId && wallpaper.kind!=='none' && (wallpaper.scope==='app'||location.pathname==='/');
  const sidebarPosition = settings?.sidebarPosition ?? "left";
  const edgeNav = useRef<HTMLElement>(null);
  const [edgeNavHeight,setEdgeNavHeight] = useState(72);
  useEffect(()=>{const el=edgeNav.current;if(!el)return;const measure=()=>setEdgeNavHeight(el.getBoundingClientRect().height);const observer=new ResizeObserver(measure);observer.observe(el);measure();return()=>observer.disconnect()},[sidebarPosition]);
  const scrollEdgeNav=(direction:number)=>edgeNav.current?.querySelector('.side-nav:not(.sidebar-system)')?.scrollBy({left:direction*280,behavior:'smooth'});
  const sidebarCollapsed = savedSidebarCollapsed && (sidebarPosition==='left'||sidebarPosition==='right');
  const previousLinkOffsets = useRef<Map<HTMLElement,number> | null>(null);
  function changeSidebarSize() {
    if (!reduceMotion && !systemReducedMotion && edgeNav.current) {
      previousLinkOffsets.current = new Map(Array.from(edgeNav.current.querySelectorAll<HTMLElement>('.nav-group a'),
        link => [link, link.getBoundingClientRect().top]));
    }
    toggleSidebar();
  }
  useLayoutEffect(() => {
    const offsets = previousLinkOffsets.current;
    previousLinkOffsets.current = null;
    if (!offsets || reduceMotion || systemReducedMotion) return;
    const animations: Animation[] = [];
    for (const [link, before] of offsets) {
      const distance = before - link.getBoundingClientRect().top;
      if (distance) animations.push(link.animate([{translate:`0 ${distance}px`},{translate:'0 0'}],
        {duration:220, easing:'cubic-bezier(.2,.75,.25,1)'}));
    }
    return () => animations.forEach(animation => animation.cancel());
  }, [sidebarCollapsed, reduceMotion, systemReducedMotion]);
  useEffect(()=>rememberSettingsReturn(userId,location.pathname+location.search),[userId,location.pathname,location.search]);
  const navigationOrder =
    settings?.navigationOrder ?? navItems.map((item) => item.to);
  const navigationHiddenPaths = new Set(settings?.navigationHiddenPaths ?? []);
  const navigationLabel = (path: string, key: string) =>
    settings?.navigationLabels?.[path]?.trim() || t(key);
  const customizableItems = [...studyNavItems, ...organizationNavItems];
  const storedGroups = settings?.navigationGroups?.length
    ? settings.navigationGroups
    : [
        {
          id: "study",
          name: t("nav.group.study"),
          itemPaths: studyNavItems.map((item) => item.to),
        },
        {
          id: "organization",
          name: t("nav.group.organization"),
          itemPaths: organizationNavItems.map((item) => item.to),
        },
      ];
  const assignedPaths = new Set(
    storedGroups.flatMap((group) => group.itemPaths),
  );
  const orderedNavGroups = storedGroups.map((group, groupIndex) => ({
    id: group.id,
    name: group.name,
    items: customizableItems
      .filter(
        (item) =>
          !navigationHiddenPaths.has(item.to) &&
          (group.itemPaths.includes(item.to) ||
          (groupIndex === 0 && !assignedPaths.has(item.to))),
      )
      .sort((left, right) => {
        const leftIndex = navigationOrder.indexOf(left.to);
        const rightIndex = navigationOrder.indexOf(right.to);
        return (
          (leftIndex < 0 ? 999 : leftIndex) -
          (rightIndex < 0 ? 999 : rightIndex)
        );
      }),
  }));
  const sidebarToggleLabel = sidebarCollapsed
    ? language === "uk"
      ? "Розгорнути бічне меню"
      : "Развернуть боковое меню"
    : language === "uk"
      ? "Згорнути бічне меню"
      : "Свернуть боковое меню";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (matchesShortcut(event, shortcuts.search)) {
        if (location.pathname === '/settings') return;
        event.preventDefault();
        setCommandOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [setCommandOpen, location.pathname, shortcuts.search]);

  useEffect(() => {
    setMoreOpen(false);
    setProfileMenuOpen(false);
    if (previousRoute.current !== location.pathname)
      window.dispatchEvent(
        new CustomEvent("studelyx:sound", { detail: { tone: "transition" } }),
      );
    previousRoute.current = location.pathname;
  }, [location.pathname]);

  useEffect(() => {
    const route = routeActivity.find((item) => item.match(location.pathname));
    if (!route) return;
    void recordActivity({
      userId,
      type: "navigation",
      entityId: `${location.pathname}${location.search}`,
      title: route.uk,
      titleRu: route.ru,
      detail: location.search
        ? "Відкрито з параметрами"
        : "Перехід усередині застосунку",
      detailRu: location.search
        ? "Открыто с параметрами"
        : "Переход внутри приложения",
    });
  }, [location.pathname, location.search, userId]);

  useEffect(() => {
    void recordDailyVisit(userId);
  }, [userId]);

  useEffect(
    () =>
      subscribePublishedAdminContent((entries) => {
        entries
          .filter((entry) => entry.type !== "update")
          .slice(0, 12)
          .forEach((entry) => {
            void recordNotificationHistory({
              userId,
              type: "news",
              title: entry.title,
              body: entry.description,
              sourceKey: `app-content:${entry.id}`,
              actionPath: "/news?tab=app",
            });
          });
      }),
    [userId],
  );

  useEffect(() => {
    if(!recentNotifications||recentNotifications.some(entry=>entry.userId!==userId))return;
    const seen=notificationSeen.current;
    if(seen.userId!==userId){notificationSeen.current={userId,ids:new Set(recentNotifications.map(entry=>entry.id))};setToastQueue([]);return}
    const fresh=recentNotifications.filter(entry=>!seen.ids.has(entry.id)&&!entry.read&&Date.now()-Date.parse(entry.createdAt)>=0&&Date.now()-Date.parse(entry.createdAt)<90_000);
    notificationSeen.current={userId,ids:new Set(recentNotifications.map(entry=>entry.id))};
    const unread=new Set(recentNotifications.filter(entry=>!entry.read).map(entry=>entry.id));
    setToastQueue(queue=>[...queue.filter(entry=>entry.userId===userId&&unread.has(entry.id)),...fresh].slice(-8));
    // School notices have their own retry/receipt scheduler; mirror other new
    // events while minimized without re-sending them on read/delete updates.
    if(desktopBackground()&&(desktopState?.customNotificationsSupported||isDesktopWindowHidden()||document.visibilityState==='hidden'))for(const entry of fresh){
      if(['lesson','homework'].includes(entry.type)||entry.type==='news'&&!settings?.newsNotifications)continue;
      void sendDesktopNotification({title:entry.title,body:entry.body,key:entry.sourceKey??entry.id,path:entry.actionPath??'/',sound:settings?.notificationSound}).catch(()=>undefined);
    }
  }, [recentNotifications,userId,settings?.newsNotifications,settings?.notificationSound,desktopState?.customNotificationsSupported]);
  useEffect(()=>{
    const discardStale=()=>{if(document.visibilityState==='visible')setToastQueue(queue=>queue.filter(entry=>Date.now()-Date.parse(entry.createdAt)<90_000))};
    document.addEventListener('visibilitychange',discardStale);window.addEventListener('studelyx:desktop-visibility',discardStale);
    return()=>{document.removeEventListener('visibilitychange',discardStale);window.removeEventListener('studelyx:desktop-visibility',discardStale)};
  },[]);

  useEffect(() => {
    if (!activeCloudUid) return;
    let stopped = false;
    let running = false;
    let lastAttempt = 0;
    const synchronize = async (manual = false) => {
      if (stopped || running || (!manual && (!automaticSyncEnabled || Date.now() - lastAttempt < 45_000))) return;
      const report = (phase: "syncing" | "success" | "error" | "offline", message = "") => {
        if (!stopped) void desktopBackground()?.setSyncStatus({ phase, message }).catch(() => undefined);
      };
      lastAttempt = Date.now();
      if (!navigator.onLine) { report("offline", language === "ru" ? "Нет подключения к сети" : "Немає підключення до мережі"); return; }
      running = true;
      report("syncing");
      try {
        const { syncNow } = await import("../services/sync");
        await syncNow(userId);
        report("success");
      } catch (error) {
        /* A conflict is shown in Settings and never resolved silently. */
        report("error", error instanceof Error ? error.message : String(error));
      } finally {
        running = false;
      }
    };
    const automatic = () => void synchronize();
    const manual = () => void synchronize(true);
    const online = () => { lastAttempt = 0; automatic(); };
    const timer = window.setInterval(automatic, 45_000);
    window.addEventListener("online", online);
    window.addEventListener("studelyx:background-tick", automatic);
    window.addEventListener("studelyx:sync-now", manual);
    void synchronize();
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener("online", online);
      window.removeEventListener("studelyx:background-tick", automatic);
      window.removeEventListener("studelyx:sync-now", manual);
    };
  }, [automaticSyncEnabled, activeCloudUid, userId, language]);

  useEffect(() => {
    if (!syncAccount || !settings?.newsNotifications) return;
    let lastRefresh = 0;
    const update = () => {
      if (navigator.onLine && Date.now() - lastRefresh >= 60_000) {
        lastRefresh = Date.now();
        void import("../services/news")
          .then(({ refreshNews }) => refreshNews(userId, true))
          .catch(() => undefined);
      }
    };
    const timer = window.setInterval(update, 60_000);
    update();
    window.addEventListener("studelyx:background-tick", update);
    return () => { window.clearInterval(timer); window.removeEventListener("studelyx:background-tick", update); };
  }, [settings?.newsNotifications, syncAccount, userId]);

  useEffect(() => {
    const check = () =>
      void runLocalNotifications(userId, language).catch(() => undefined);
    void refreshNotificationSchedule(userId, language).catch(() => undefined);
    if (!settings?.lessonNotifications && !settings?.lessonEndReminderMinutes?.length && !settings?.breakNotifications && !settings?.homeworkNotifications && !settings?.debtReminders?.enabled)
      return;
    const changed = (event: Event) => {
      if ((event as CustomEvent<{userId:string}>).detail.userId === userId)
        void refreshNotificationSchedule(userId, language).catch(() => undefined);
    };
    const timer = window.setInterval(check, 20_000);
    window.addEventListener("studelyx:background-tick", check);
    window.addEventListener("studelyx:schedule-changed", changed);
    return () => { window.clearInterval(timer); window.removeEventListener("studelyx:background-tick", check); window.removeEventListener("studelyx:schedule-changed", changed); };
  }, [
    language,
    settings?.homeworkNotifications,
    settings?.debtReminders?.enabled,
    settings?.debtReminders?.everyDays,
    settings?.debtReminders?.time,
    settings?.debtReminders?.minimumAgeDays,
    settings?.debtReminders?.intervalMinutes,
    settings?.debtReminders?.repeatCount,
    settings?.lessonNotifications,
    settings?.lessonEndReminderMinutes,
    settings?.lessonSounds,
    settings?.breakNotifications,
    settings?.notificationMinutes,
    userId,
  ]);

  useEffect(() => {
    if (!nativePlatform) return;
    let disposed = false;
    let removeListener: (() => Promise<void>) | undefined;
    void LocalNotifications.addListener(
      "localNotificationReceived",
      (notification) => {
        const extra = notification.extra as
          { type?: string; lessonId?: string; homeworkId?: string } | undefined;
        const type =
          extra?.type === "lesson"
            ? "lesson"
            : extra?.type === "homework"
              ? "homework"
              : "system";
        void recordNotificationHistory({
          userId,
          type,
          title: notification.title ?? "Studelyx",
          body: notification.body ?? "",
          sourceKey: `native:${notification.id}:${notification.schedule?.at ?? "received"}`,
          actionPath:
            type === "lesson"
              ? "/schedule"
              : type === "homework"
                ? "/homework"
                : undefined,
        });
      },
    ).then((handle) => {
      if (disposed) void handle.remove();
      else removeListener = () => handle.remove();
    });
    return () => {
      disposed = true;
      if (removeListener) void removeListener();
    };
  }, [nativePlatform, userId]);

  return (
    <MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>
      {!androidApp && <LessonAutoOpen key={userId} userId={userId} language={language}/>}
      {!androidApp && <DesktopLessonStatus key={'desktop-'+userId} userId={userId} language={language}/>}
      <div
        className={`app-shell sidebar-position-${sidebarPosition} ${sidebarCollapsed ? "sidebar-collapsed" : ""} ${sidebarCollapsed && settings?.sidebarAutoHide ? 'sidebar-auto-hide' : ''} ${settingsShell ? 'settings-shell' : ''}`}
        data-scroll-effect={settings?.userId === userId && !reduceMotion && location.pathname !== '/settings' ? settings.dashboardCanvas?.cards?.scrollEffect : undefined}
        data-app-wallpaper={globalWallpaper || undefined}
        data-wallpaper-readable={globalWallpaper && wallpaper.readable || undefined}
        style={{ fontFamily: resolveAppFontFamily(fontFamily), '--edge-nav-height': `${edgeNavHeight}px` } as React.CSSProperties}
      >
        {globalWallpaper&&<div className="app-wallpaper"><DashboardBackground key={userId} value={wallpaper}/></div>}
        {sidebarCollapsed && settings?.sidebarAutoHide && <button className="sidebar-reveal-handle" aria-label={language === 'ru' ? 'Показать боковое меню' : 'Показати бічне меню'} aria-controls="main-sidebar" onClick={() => document.querySelector<HTMLElement>('#main-sidebar button')?.focus()} />}
        <aside ref={edgeNav} className="sidebar" id="main-sidebar">
          <div className="sidebar-head">
            <Logo compact={sidebarCollapsed} />
            <div className="sidebar-tagline-row">
              <span className="sidebar-tagline" aria-hidden={sidebarCollapsed || undefined}>{t("app.tagline")}</span>
              <button className="sidebar-head-toggle" type="button" onClick={changeSidebarSize}
                aria-label={sidebarToggleLabel} title={sidebarToggleLabel} aria-expanded={!sidebarCollapsed}>
                <ControlMorphIcon kind="sidebar" active={sidebarCollapsed} size={16} reduced={reduceMotion} />
              </button>
            </div>
          </div>
          <button type="button" className="edge-nav-scroll" aria-label={language==='ru'?'Меню влево':'Меню ліворуч'} onClick={()=>scrollEdgeNav(-1)}>‹</button>
          <nav
            className="side-nav"
            aria-label={
              language === "uk" ? "Основна навігація" : "Основная навигация"
            }
          >
            {orderedNavGroups.map((group) => (
              <section className="nav-group" key={group.id}>
                {!sidebarCollapsed && <h2>{group.name}</h2>}
                {group.items.map(({ to, key, icon: Icon, end, iconOnly }) => (
                  <NavLink
                    to={to}
                    end={end}
                    key={to}
                    title={sidebarCollapsed || iconOnly ? navigationLabel(to, key) : undefined}
                    aria-label={sidebarCollapsed || iconOnly ? navigationLabel(to, key) : undefined}
                    className={({ isActive }) =>
                      `${isActive ? "active" : ""}${iconOnly ? " nav-icon-only" : ""}`.trim()
                    }
                  >
                    <Icon size={18} />
                    {!iconOnly && <span className="nav-link-label" aria-hidden={sidebarCollapsed || undefined}>{navigationLabel(to, key)}</span>}
                  </NavLink>
                ))}
              </section>
            ))}
          </nav>
          <button type="button" className="edge-nav-scroll" aria-label={language==='ru'?'Меню вправо':'Меню праворуч'} onClick={()=>scrollEdgeNav(1)}>›</button>
          <nav className="side-nav nav-group nav-system sidebar-system">
            {!sidebarCollapsed && <h2>{t("nav.group.system")}</h2>}
            <div className="nav-system-icons">
              {systemNavItems.map(({ to, key, icon: Icon }) => (
                <NavLink
                  to={to}
                  key={to}
                  title={t(key)}
                  aria-label={t(key)}
                  onClick={() => {
                    if (to === "/statistics")
                      window.setTimeout(
                        () => window.scrollTo({ top: 0, behavior: "smooth" }),
                        0,
                      );
                  }}
                  className={({ isActive }) =>
                    `nav-icon-only${isActive ? " active" : ""}`
                  }
                >
                  <Icon size={18} />
                </NavLink>
              ))}
              <NavLink
                to="/settings"
                title={t("nav.settings")}
                aria-label={t("nav.settings")}
                className={({ isActive }) =>
                  `nav-icon-only${isActive ? " active" : ""}`
                }
              >
                <Settings size={18} />
              </NavLink>
            </div>
          </nav>
          <div className="sidebar-bottom">
            {!sidebarCollapsed && (
              <div className="local-status">
                {syncAccount ? <Cloud size={15} /> : <HardDrive size={15} />}
                <span>
                  {syncAccount
                    ? language === "uk"
                      ? "Синхронізацію ввімкнено"
                      : "Синхронизация включена"
                    : language === "uk"
                      ? "Дані зберігаються локально"
                      : "Данные хранятся локально"}
                </span>
                <i />
              </div>
            )}
            <div className="profile-chip-row">
              {profileMenuOpen && (
                <SidebarProfileLayer onClose={() => setProfileMenuOpen(false)} fontFamily={resolveAppFontFamily(fontFamily)}>
                  <button
                    type="button"
                    className="profile-menu-backdrop"
                    aria-label={
                      language === "ru"
                        ? "Закрыть меню профиля"
                        : "Закрити меню профілю"
                    }
                    onClick={() => setProfileMenuOpen(false)}
                  />
                  <div
                    className="app-profile-popover"
                    role="dialog"
                    aria-label={
                      language === "ru" ? "Меню профиля" : "Меню профілю"
                    }
                  >
                    <div className="profile-popover-banner" style={{ backgroundColor: user?.profileBannerColor || user?.accent, backgroundImage: user?.profileBannerImage ? `url(${user.profileBannerImage})` : undefined }} />
                    <button
                      type="button"
                      className="profile-popover-identity"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        navigate(activeCloudUid ? "/community?profile=me" : "/community?profile=guest");
                      }}
                      title={
                        language === "ru"
                          ? activeCloudUid ? "Открыть публичный профиль" : "Открыть гостевой профиль"
                          : activeCloudUid ? "Відкрити публічний профіль" : "Відкрити гостьовий профіль"
                      }
                    >
                      <UserAvatar user={user} className="avatar" />
                      <div>
                        <strong>{user?.name}</strong>
                        {activeCloudUid && user?.username && <span>@{user.username}</span>}
                        <small>
                          {user?.grade
                            ? `${user.grade} ${language === "ru" ? "класс" : "клас"}`
                            : t("profile.local")}
                        </small>
                      </div>
                    </button>
                    <div className="profile-popover-stats">
                      <span>
                        <strong>{settings?.currentStreak ?? 0}</strong>
                        <small>
                          {language === "ru" ? "дней серии" : "днів серії"}
                        </small>
                      </span>
                      <span>
                        <strong>
                          {
                            Object.keys(settings?.unlockedAchievements ?? {})
                              .length
                          }
                        </strong>
                        <small>
                          {language === "ru" ? "достижений" : "досягнень"}
                        </small>
                      </span>
                    </div>
                    {user?.publicBio && (
                      <p className="profile-popover-bio">{user.publicBio}</p>
                    )}
                    {!activeCloudUid && (
                      <button className="profile-popover-guest" type="button" onClick={() => { setProfileMenuOpen(false); navigate("/settings"); }}>
                        <Cloud size={17} />
                        <span><strong>{language === "ru" ? "Гостевой профиль" : "Гостьовий профіль"}</strong><small>{language === "ru" ? "Подключите аккаунт для друзей и репутации" : "Підключіть акаунт для друзів і репутації"}</small></span>
                      </button>
                    )}
                    <button
                      className="profile-popover-switch"
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        showProfileChooser();
                      }}
                    >
                      <UsersRound size={17} />
                      <span>
                        <strong>
                          {language === "ru" ? "Сменить" : "Змінити"}
                        </strong>
                        <small>
                          {language === "ru"
                            ? "Выбрать другой локальный профиль"
                            : "Обрати інший локальний профіль"}
                        </small>
                      </span>
                    </button>
                  </div>
                </SidebarProfileLayer>
              )}
              <button
                type="button"
                onClick={() => setProfileMenuOpen((value) => !value)}
                className="profile-chip"
                id="sidebar-profile-toggle"
                title={
                  language === "ru"
                    ? "Открыть меню профиля"
                    : "Відкрити меню профілю"
                }
                aria-label={
                  language === "ru"
                    ? "Открыть меню профиля"
                    : "Відкрити меню профілю"
                }
                aria-expanded={profileMenuOpen}
              >
                <UserAvatar user={user} className="avatar" />
                {!sidebarCollapsed && (
                  <span>
                    <strong>{user?.name}</strong>
                    <small>{t("profile.local")}</small>
                  </span>
                )}
              </button>
            </div>
          </div>
        </aside>
        <CompactSidebarHint enabled={sidebarCollapsed && !profileMenuOpen}/>
        <UndoDeleteToast />
        <div className="app-main">
          <OfflineBanner />
          <header className="topbar">
            <button className="top-search" aria-keyshortcuts={androidApp ? undefined : describeShortcut(shortcuts.search, true)} onClick={() => setCommandOpen(true)}>
              <Search size={18} />
              <span>{t("home.searchPlaceholder")}</span>
              {!androidApp && shortcuts.search && <kbd>{describeShortcut(shortcuts.search)}</kbd>}
            </button>
            <div className="top-actions">
              {!androidApp && <LensLauncher state={desktopState} language={language} shortcut={shortcuts.lens}/>}
              <NotificationCenter userId={userId} language={language} />
              <button
                className="icon-button"
                onClick={(event) =>
                  changeThemeWithCircle(
                    document.documentElement.dataset.theme === "dark" ? "light" : "dark",
                    setTheme,
                    event,
                  )
                }
                aria-label={t("settings.theme")}
              >
                <ThemeMorphIcon dark={visibleTheme === "dark" || (visibleTheme === "system" && matchMedia("(prefers-color-scheme: dark)").matches)} reduced={reduceMotion}/>
              </button>
              <button
                type="button"
                onClick={showProfileChooser}
                className="mobile-avatar-button"
                aria-label={
                  language === "ru"
                    ? "Переключить профиль"
                    : "Перемкнути профіль"
                }
              >
                <UserAvatar user={user} className="mobile-avatar" />
              </button>
            </div>
          </header>
          <AnimatePresence key={userId} mode="wait" initial={false}>
            <PageFrame key={location.pathname} effect={pageTransition} settings={location.pathname === '/settings'} onEnter={setSettingsShell}>
              <PageErrorBoundary key={location.pathname} language={language}>
                <TestProfileBanner user={user} language={language}/>
                {location.pathname==='/' && settings?.userId===userId && <HomeAudioPlayer key={'music-'+userId} userId={userId} value={settings.homeAudio} language={language} paused={desktopState?.paused || desktopState?.hidden}/>}
                {/^\/(?:community|news)(?:\/|$)/.test(location.pathname) ? <ParentalGate userId={userId} feature="community" ru={language === 'ru'}>{outlet}</ParentalGate> : outlet}
              </PageErrorBoundary>
            </PageFrame>
          </AnimatePresence>
        </div>
        {moreOpen && (
          <button
            className="mobile-more-backdrop"
            aria-label={t("common.close")}
            onClick={() => setMoreOpen(false)}
          />
        )}
        <aside
          id="mobile-more-menu"
          className={`mobile-more-panel ${moreOpen ? "open" : ""}`}
          aria-hidden={!moreOpen}
        >
          <header>
            <div>
              <strong>
                {language === "uk" ? "Інші розділи" : "Другие разделы"}
              </strong>
              <span>
                {language === "uk"
                  ? "Навчання та налаштування"
                  : "Учёба и настройки"}
              </span>
            </div>
            <button
              className="icon-button"
              onClick={() => setMoreOpen(false)}
              aria-label={t("common.close")}
            >
              <X size={18} />
            </button>
          </header>
          <nav>
            {mobileSecondary.filter((item) => !navigationHiddenPaths.has(item.to)).map(({ to, key, icon: Icon }) => (
              <NavLink to={to} key={to}>
                <Icon size={19} />
                <span>{navigationLabel(to, key)}</span>
              </NavLink>
            ))}
            <NavLink to="/settings">
              <Settings size={19} />
              <span>{t("nav.settings")}</span>
            </NavLink>
          </nav>
        </aside>
        <nav
          className="mobile-nav"
          aria-label={
            language === "uk" ? "Мобільна навігація" : "Мобильная навигация"
          }
        >
          {mobilePrimary.filter((item) => !navigationHiddenPaths.has(item.to)).map(({ to, key, icon: Icon, end }) => (
            <NavLink
              to={to}
              end={end}
              key={to}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              <Icon size={20} />
              <span>
                {to === "/homework"
                  ? language === "ru"
                    ? "ДЗ"
                    : "ДЗ"
                  : to === "/schedule"
                    ? language === "ru"
                      ? "Уроки"
                      : "Розклад"
                    : to === "/"
                      ? language === "ru"
                        ? "Главная"
                        : "Головна"
                      : navigationLabel(to, key)}
              </span>
            </NavLink>
          ))}
          <button
            className={
              moreOpen ||
              mobileSecondary.some((item) =>
                location.pathname.startsWith(item.to),
              ) ||
              location.pathname.startsWith("/settings")
                ? "active"
                : ""
            }
            onClick={() => setMoreOpen((value) => !value)}
            aria-expanded={moreOpen}
            aria-controls="mobile-more-menu"
          >
            <ControlMorphIcon kind="more" active={moreOpen} size={21} reduced={reduceMotion} />
            <span>{language === "uk" ? "Ще" : "Ещё"}</span>
          </button>
        </nav>
        <CommandSearch />
        <InterfaceSoundController
          userId={userId}
          soundSet={settings?.interfaceSoundSet}
          enabled={settings?.interfaceSounds ?? true}
          volume={settings?.interfaceSoundVolume ?? 28}
        />
        {user?.id === userId && settings?.userId === userId && (!hasAppLock(user) || unlockedUserId === userId) &&
          <ProfileWelcome key={'welcome-'+userId} user={user} settings={settings}
            background={Boolean(desktopState?.hidden || desktopState?.paused)} />}
        <AutoUpdateChecker
          userId={userId}
          language={language}
          settings={settings}
        />
        <AchievementTracker userId={userId} />
        <FocusSessionController key={'focus-'+userId} userId={userId} />
        <LessonBellController key={'lesson-bell-'+userId} userId={userId} />
        <NotificationToast
          privateContent={user?.ghostMode?.enabled && user.ghostMode.hideNotificationText}
          entry={desktopState?.customNotificationsSupported ? undefined : toast}
          sound={!desktopState?.paused && !desktopState?.hidden && (settings?.notificationSound ?? true)}
          onClose={closeToast}
          onOpen={() => {
            if(toast)void markNotificationHistoryRead(toast.id);
            if (toast?.actionPath) navigate(toast.actionPath);
            closeToast();
          }}
        />
        <ParentalAgeObserver userId={userId} />
        <BirthdayCelebration user={user} />
        <VacationCelebration userId={userId} user={user} language={language} />
        <AcademicYearExperience key={userId} userId={userId} language={language} />
      </div>
    </MotionConfig>
  );
}
import {watchLessonCallPhone} from '../components/LessonCallPhone';
import {LessonAutoOpen} from '../components/LessonAutoOpen';
import { useDaypartNotifications } from '../services/daypartNotifications';
