import { useLiveQuery } from "dexie-react-hooks";
import { textReadability } from './services/textReadability';
import { Capacitor } from "@capacitor/core";
import { useEffect, useState, type ComponentType } from "react";
import { HashRouter } from "react-router-dom";
import { db, seedDatabase, resetDatabase } from "./database/db";
import { ProfilePage } from "./pages/ProfilePage";
import { useAppStore } from "./store/useAppStore";
import { hasAppLock } from "./services/appLock";
import { SingleInstanceGuard } from "./components/SingleInstanceGuard";
import { purgeExpiredTrash } from "./services/trash";
import { purgeDownloadRecovery } from './services/nativeDownloads';
import { purgeRecoveryPoints } from './services/recoveryPoints';
import type { User } from "./types";
import { STUDELYX_THEME, usesLegacyBrandPalette } from "./config/brand";
import { StartupScreen, type StartupProgress } from './components/StartupScreen';
import {saveStartupAppearance} from './services/startupAppearance';
import {resolveAppFontFamily} from './services/fonts';
import {useWeatherController} from './services/weatherRuntime';
import {useSolarTheme} from './services/solarTheme';

import { androidApp } from './config/android';
import { syncAndroidWidgets } from './services/androidWidgets';

const routesPromise = androidApp || Capacitor.isNativePlatform()
  ? import("./routes/MobileRoutes")
  : import("./routes/DesktopRoutes");

let seedPromise: Promise<void> | null = null;
function ensureSeeded() {
  seedPromise ??= seedDatabase();
  return seedPromise;
}

export default function App() {
  const [startupError, setStartupError] = useState<Error | null>(null);
  const [ready, setReady] = useState(false);
  const [startupProgress, setStartupProgress] = useState<StartupProgress>({data: false, interface: false, profile: false});
  const [StudelyxRoutes, setStudelyxRoutes] = useState<ComponentType | null>(
    null,
  );
  const userId = useAppStore((state) => state.userId);
  const theme = useAppStore((state) => state.theme);
  const language = useAppStore((state) => state.language);
  const logout = useAppStore((state) => state.logout);
  const lockCurrentUser = useAppStore((state) => state.lockCurrentUser);
  const defaultUserId = useAppStore((state) => state.defaultUserId);
  const lastUserId = useAppStore((state) => state.lastUserId);
  const appearanceUserId = userId ?? lastUserId ?? defaultUserId;
  const settings = useLiveQuery(
    () =>
      appearanceUserId ? db.settings.where("userId").equals(appearanceUserId).first() : undefined,
    [appearanceUserId],
  );
  const activeUser = useLiveQuery(
    () => (userId ? db.users.get(userId) : undefined),
    [userId],
  );
  const unlockedUserId = useAppStore((state) => state.unlockedUserId);
  useWeatherController(Boolean(ready&&activeUser&&(!hasAppLock(activeUser)||unlockedUserId===activeUser.id)),userId);
  const widgetProfile = activeUser?.id === userId && activeUser && (!hasAppLock(activeUser) || unlockedUserId === userId) ? userId : null;
  useEffect(() => {
    if (ready && androidApp) return syncAndroidWidgets(widgetProfile, language);
  }, [ready, widgetProfile, language]);
  const solarTheme=useSolarTheme();
  useEffect(() => {
    if (!ready || !userId) return;
    const clean = () => { void Promise.all([purgeExpiredTrash(userId), purgeDownloadRecovery(), purgeRecoveryPoints()]).catch(console.error); };
    clean();
    const timer = window.setInterval(clean, 3_600_000);
    return () => window.clearInterval(timer);
  }, [ready, userId]);

  useEffect(() => {
    // StrictMode shares the work, but only the current effect resolves the profile.
    // Changing profiles later must not restart the application's boot sequence.
    let active = true;
    const complete = (key: keyof StartupProgress) => {if (active) setStartupProgress(progress => ({...progress, [key]: true}));};
    Promise.all([ensureSeeded().then(() => complete('data')), routesPromise.then(module => {complete('interface');return module;})])
      .then(async ([, routeModule]) => {
        if (!active) return;
        void navigator.storage?.persist?.().catch(() => undefined);
        {
          const {userId, defaultUserId, profileLaunchMode} = useAppStore.getState();
          const allUsers = await db.users.toArray();
          if (!active) return;
          const defaultUser = defaultUserId ? allUsers.find((item) => item.id === defaultUserId) : undefined;
          if (!userId && profileLaunchMode === "default" && defaultUser) {
            await useAppStore.getState().selectUser(defaultUser.id);
          } else if (userId) {
          let user: User | undefined;
          for (let attempt = 0; attempt < 5; attempt++) {
            user = await db.users.get(userId);
            if (!active) return;
            if (user) break;
            await new Promise((r) => setTimeout(r, 300));
          }
          if (!user) {
            if (allUsers.length === 0) {
              logout();
            } else {
              const firstUser = defaultUser ?? allUsers.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))[0];
              if (firstUser) {
                await useAppStore.getState().selectUser(firstUser.id);
              } else {
                logout();
              }
            }
          } else if (!hasAppLock(user) && profileLaunchMode === "ask") {
            logout();
          } else if (!hasAppLock(user) && profileLaunchMode === "default" && defaultUser && defaultUser.id !== user.id) {
            await useAppStore.getState().selectUser(defaultUser.id);
          }
          }
        }
        if (!active) return;
        complete('profile');
        setStudelyxRoutes(() => routeModule.StudelyxRoutes);
        setReady(true);
      })
      .catch((err) => {
        if (!active) return;
        console.error(err);
        try {
          const prev = JSON.parse(localStorage.getItem('startupErrors') || '[]');
          prev.push({ time: new Date().toISOString(), message: String(err), stack: err?.stack });
          localStorage.setItem('startupErrors', JSON.stringify(prev.slice(-50)));
        } catch {}
        setStartupError(err instanceof Error ? err : new Error(String(err)));
        setReady(true);
      });
    return () => {active = false;};
  }, [logout]);
  useEffect(() => {
    if (
      !userId ||
      !activeUser ||
      !hasAppLock(activeUser) ||
      activeUser.lockTimeout === "launch"
    )
      return;
    const inactivityMinutes =
      activeUser.lockTimeout === "custom"
        ? Math.min(240, Math.max(1, activeUser.lockTimeoutMinutes ?? 15))
        : activeUser.lockTimeout === "10m"
          ? 10
          : 5;
    const delay = inactivityMinutes * 60_000;
    let timer = window.setTimeout(lockCurrentUser, delay);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(lockCurrentUser, delay);
    };
    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "wheel",
      "touchstart",
    ];
    events.forEach((event) =>
      window.addEventListener(event, reset, { passive: true }),
    );
    return () => {
      window.clearTimeout(timer);
      events.forEach((event) => window.removeEventListener(event, reset));
    };
  }, [activeUser, lockCurrentUser, userId]);
  useEffect(() => {
    if (!settings || !usesLegacyBrandPalette(settings)) return;

    void db.settings.update(settings.id, {
      theme: STUDELYX_THEME.mode,
      accentColor: STUDELYX_THEME.accent,
      gradientStart: STUDELYX_THEME.gradientStart,
      gradientEnd: STUDELYX_THEME.gradientEnd,
    });
    void useAppStore.getState().setTheme(STUDELYX_THEME.mode);
  }, [settings]);
  useEffect(() => {
    const legacyPalette = usesLegacyBrandPalette(settings);
    if (appearanceUserId && !settings) return;
    const selectedTheme = legacyPalette
      ? STUDELYX_THEME.mode
      : settings?.theme ?? theme;
    const resolvedTheme = solarTheme ?? (
      selectedTheme === "system"
        ? matchMedia("(prefers-color-scheme: light)").matches
          ? "light"
          : "dark"
        : selectedTheme);
    document.documentElement.dataset.solarTheme=solarTheme?'true':'false';
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.dataset.fontSize = settings?.fontSize ?? "normal";
    const fontVariant = settings?.fontVariant ?? "normal";
    const readable = textReadability(settings?.fontRendering, fontVariant === 'bold');
    document.documentElement.style.setProperty(
      "--app-font-weight",
      String(readable.weight),
    );
    document.documentElement.style.setProperty("--app-text-rendering", readable.rendering);
    document.documentElement.style.setProperty("--app-letter-spacing", readable.letterSpacing);
    document.documentElement.dataset.fontRendering = readable.mode;
    document.documentElement.style.setProperty(
      "--app-font-style",
      fontVariant === "italic" ? "italic" : fontVariant === "oblique" ? "oblique 12deg" : "normal",
    );
    const safeUiScale = Math.max(80, Math.min(120, settings?.uiScale ?? 100));
    document.documentElement.style.setProperty("--ui-scale", String(safeUiScale / 100));
    const userRadius = settings?.cornerRadius ?? 18;
    document.documentElement.style.setProperty("--user-radius", `${userRadius}px`);
    document.documentElement.style.setProperty("--radius-card", `${userRadius}px`);
    document.documentElement.style.setProperty("--radius-modal", `${Math.min(36, userRadius + 4)}px`);
    document.documentElement.style.setProperty("--radius-control", `${Math.max(4, Math.round(userRadius * 0.68))}px`);
    document.documentElement.style.setProperty("--radius-sm", `${Math.max(3, Math.round(userRadius * 0.48))}px`);
    document.documentElement.dataset.reduceMotion = String(
      settings?.reducedMotion ?? false,
    );
    const accent = legacyPalette
      ? STUDELYX_THEME.accent
      : settings?.accentColor ?? STUDELYX_THEME.accent;
    const gradientStart = legacyPalette
      ? STUDELYX_THEME.gradientStart
      : settings?.gradientStart ?? accent;
    const gradientEnd = legacyPalette
      ? STUDELYX_THEME.gradientEnd
      : settings?.gradientEnd ?? STUDELYX_THEME.gradientEnd;
    document.documentElement.style.setProperty("--accent", accent);
    document.documentElement.style.setProperty(
      "--accent-2",
      `color-mix(in srgb, ${accent} 72%, white)`,
    );
    document.documentElement.style.setProperty(
      "--accent-soft",
      `color-mix(in srgb, ${accent} 14%, transparent)`,
    );
    document.documentElement.style.setProperty(
      "--accent-gradient",
      settings?.gradientEnabled
        ? `linear-gradient(135deg, ${gradientStart}, ${gradientEnd})`
        : `linear-gradient(145deg, ${accent}, color-mix(in srgb, ${accent} 72%, #24195c))`,
    );
    document.documentElement.dataset.gradient = String(settings?.gradientEnabled ?? false);
    const surface = settings?.surfaceColor?.trim();
    if (surface) {
      const lightTheme = resolvedTheme === "light";
      const base = lightTheme ? "#eef3f9" : "#090d14";
      const panel = lightTheme ? "#ffffff" : "#151d29";
      document.documentElement.style.setProperty("--bg", `color-mix(in srgb, ${surface} ${lightTheme ? 8 : 20}%, ${base})`);
      document.documentElement.style.setProperty("--bg-elevated", `color-mix(in srgb, ${surface} ${lightTheme ? 11 : 24}%, ${base})`);
      document.documentElement.style.setProperty("--surface", `color-mix(in srgb, ${surface} ${lightTheme ? 12 : 30}%, ${panel})`);
      document.documentElement.style.setProperty("--surface-solid", `color-mix(in srgb, ${surface} ${lightTheme ? 12 : 30}%, ${panel})`);
      document.documentElement.style.setProperty("--surface-2", `color-mix(in srgb, ${surface} ${lightTheme ? 16 : 36}%, ${panel})`);
      document.documentElement.style.setProperty("--surface-3", `color-mix(in srgb, ${surface} ${lightTheme ? 21 : 43}%, ${panel})`);
      document.documentElement.style.setProperty("--surface-hover", `color-mix(in srgb, ${surface} ${lightTheme ? 19 : 40}%, ${panel})`);
      document.documentElement.style.setProperty("--text", lightTheme ? "#172033" : "#f5f7fb");
      document.documentElement.style.setProperty("--text-2", lightTheme ? "#46546a" : "#b9c2cf");
      document.documentElement.style.setProperty("--text-3", lightTheme ? "#718096" : "#828d9e");
      document.documentElement.style.setProperty("--line", `color-mix(in srgb, ${surface} ${lightTheme ? 20 : 34}%, ${lightTheme ? "#c4cad4" : "#46505f"})`);
      document.documentElement.style.setProperty("--line-strong", `color-mix(in srgb, ${surface} ${lightTheme ? 27 : 42}%, ${lightTheme ? "#9da7b7" : "#637084"})`);
    } else {
      ["--bg", "--bg-elevated", "--surface", "--surface-solid", "--surface-2", "--surface-3", "--surface-hover", "--text", "--text-2", "--text-3", "--line", "--line-strong"].forEach((name) => document.documentElement.style.removeProperty(name));
    }
    const customFontStyleId = "studyflow-custom-font";
    let customFontStyle = document.getElementById(
      customFontStyleId,
    ) as HTMLStyleElement | null;
    if (settings?.fontFamily === 'Studelyx Custom' && settings?.customFontData) {
      document.getElementById("studyflow-google-font")?.remove();
      customFontStyle ??= Object.assign(document.createElement("style"), {
        id: customFontStyleId,
      });
      customFontStyle.textContent = `@font-face{font-family:"Studelyx Custom";src:url("${settings.customFontData}");font-display:swap;}`;
      if (!customFontStyle.isConnected) document.head.append(customFontStyle);
      document.documentElement.style.setProperty(
        "--app-font",
        '"Studelyx Custom", "Inter Variable", ui-sans-serif, sans-serif',
      );
    } else if (settings?.fontFamily === 'Studelyx Custom' && settings?.customFontName?.startsWith("builtin:")) {
      customFontStyle?.remove();
      const fontName = settings.customFontName.split(":")[1];
      let googleFontLink = document.getElementById("studyflow-google-font") as HTMLLinkElement | null;
      if (!googleFontLink) {
        googleFontLink = Object.assign(document.createElement("link"), {
          id: "studyflow-google-font",
          rel: "stylesheet",
        });
        document.head.append(googleFontLink);
      }
      googleFontLink.href = `https://fonts.googleapis.com/css2?family=${fontName.replace(/ /g, '+')}:wght@400;500;600;700&display=swap&subset=cyrillic,cyrillic-ext,latin`;
      document.documentElement.style.setProperty(
        "--app-font",
        `"${fontName}", "Inter Variable", ui-sans-serif, sans-serif`,
      );
    } else {
      customFontStyle?.remove();
      document.getElementById("studyflow-google-font")?.remove();
      document.documentElement.style.setProperty("--app-font", resolveAppFontFamily(settings?.fontFamily)??'"Inter Variable", ui-sans-serif, sans-serif');
    }
    document.documentElement.lang = language;
    document.documentElement.style.colorScheme = resolvedTheme;
    if (settings) saveStartupAppearance();
  }, [
    solarTheme,
    language,
    settings?.accentColor,
    settings?.customFontData,
    settings?.customFontName,
    settings?.cornerRadius,
    settings?.fontSize,
    settings?.fontVariant,
    settings?.uiScale,
    settings?.gradientEnabled,
    settings?.gradientEnd,
    settings?.gradientStart,
    settings?.surfaceColor,
    settings?.reducedMotion,
    settings?.theme,
    settings,
    theme,
  ]);
  if (startupError || !ready || !StudelyxRoutes)
    return <StartupScreen language={language} completed={startupProgress} reducedMotion={settings?.reducedMotion} error={startupError} onRetry={() => location.reload()} onReset={async () => {await resetDatabase();location.reload();}} onExportLogs={() => {
      const data = localStorage.getItem('startupErrors') || JSON.stringify([{time: new Date().toISOString(), message: startupError?.message}]);
      const url = URL.createObjectURL(new Blob([data], {type: 'application/json'}));
      const a = document.createElement('a');a.href = url;a.download = 'startup-errors.json';a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }}/>;
  const isLocked = activeUser && hasAppLock(activeUser) && unlockedUserId !== activeUser.id;
  if (!userId || isLocked)
    return (
      <SingleInstanceGuard>
        <ProfilePage />
      </SingleInstanceGuard>
    );
  return (
    <SingleInstanceGuard>
      <HashRouter>
        <StudelyxRoutes />
      </HashRouter>
    </SingleInstanceGuard>
  );
}
