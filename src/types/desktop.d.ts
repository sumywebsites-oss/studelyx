interface StudelyxDesktopDownloads {
  getLocation?(): Promise<{directory:string;custom:boolean;available:boolean}>
  chooseLocation?(): Promise<{directory:string;custom:boolean;available:boolean}>
  resetLocation?(): Promise<{directory:string;custom:boolean;available:boolean}>
  start(options: { url: string; userAgent?: string; mimeType?: string }): Promise<{ id: number }>
  list(): Promise<{ downloads: import('../services/nativeDownloads').NativeDownload[] }>
  open(options: { id: number }): Promise<void>
  read(options: { id: number }): Promise<{ name: string; mimeType: string; data: ArrayBuffer }>
  remove(options: { id: number }): Promise<void>
}

type AppUpdateStatus =
  | { status: "checking"; currentVersion?: string; }
  | { status: "available"; currentVersion?: string; version: string; releaseName?: string | null; releaseNotes?: unknown; }
  | { status: "not-available"; currentVersion: string; latestVersion?: string; }
  | { status: "downloading"; version?: string; percent: number; bytesPerSecond?: number; transferred?: number; total?: number; }
  | { status: "downloaded"; currentVersion?: string; version: string; }
  | { status: "dev-mode"; currentVersion: string; message: string; }
  | { status: "error"; message: string; };

type AppUpdateActionResult = {
  ok: boolean;
  status?: string;
  currentVersion?: string;
  message?: string;
};

interface StudelyxDesktopBridge {
  isDesktop: true
  lessonAutomation?: import('./lessonAutomation').LessonAutomationBridge
  background?: import('./desktopBackground').DesktopBackgroundBridge
  calculator?: {
    status(): Promise<{ available: boolean; engine: string; protocol: number; reason?: string }>
    evaluate(options: { expression: string; mode: "standard" | "scientific" | "programmer" }): Promise<{
      ok: boolean
      available: boolean
      engine: string
      result?: string
      expression?: string
      error?: string
    }>
  }
  downloads: StudelyxDesktopDownloads
  teams: {
    getState(): Promise<import('../services/teams').TeamsConnectionState>
    saveConfig(options: { clientId: string; tenantId: string }): Promise<import('../services/teams').TeamsConnectionState>
    startLogin(): Promise<import('../services/teams').TeamsDeviceCode>
    loginStatus(options: { id: string }): Promise<import('../services/teams').TeamsLoginStatus>
    disconnect(): Promise<{ ok: true }>
    listAssignments(): Promise<import('../services/teams').TeamsAssignmentResponse>
    submitAssignment(options: import('../services/teams').TeamsSubmissionRequest): Promise<import('../services/teams').TeamsSubmissionResult>
  }
  telegram: {
    getState(): Promise<import('../services/telegramNews').TelegramNewsState>
    saveConfig(options: { token?: string; chatId: string; teacherUsername: string }): Promise<import('../services/telegramNews').TelegramNewsState>
    listChats(): Promise<{ chats: import('../services/telegramNews').TelegramChat[] }>
    fetchNews(): Promise<{ messages: import('../services/telegramNews').TelegramMessage[] }>
    diagnose(): Promise<import('../services/telegramNews').TelegramDiagnostics>
    disconnect(): Promise<{ ok: true }>
  }
  appUpdate?: {
    check: () => Promise<AppUpdateActionResult>;
    download: () => Promise<{ ok: boolean; message?: string; }>;
    install: () => Promise<{ ok: boolean; message?: string; }>;
    getVersion: () => Promise<{ version: string; packaged: boolean; updatesSupported?: boolean; message?: string }>;
    onStatus: (callback: (status: AppUpdateStatus) => void) => () => void;
  }
  developer?: {
    openTestAccount(): Promise<{ ok: true; partition: string }>
  }
  discordPresence?: {
    status(): Promise<{ supported: boolean; enabled: boolean; connected: boolean; reason: string }>
    update(options: { enabled: boolean; details?: string; state?: string }): Promise<{ supported: boolean; enabled: boolean; connected: boolean; reason: string }>
  }
}

interface Window {
  studyFlowDesktop?: StudelyxDesktopBridge
}
