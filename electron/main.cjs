const {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  safeStorage,
  session,
  shell,
  dialog,
  powerMonitor,
} = require("electron");
const { autoUpdater } = require("electron-updater");
const { PublicClientApplication } = require("@azure/msal-node");
const { registerCalculatorEngineIpc } = require("./calculator-engine.cjs");
const { createDesktopBackground } = require("./background.cjs");
const { createDiscordPresence } = require("./discord-presence.cjs");
const { updateAvailability } = require('./update-availability.cjs');
const { createDownloadLocation } = require('./download-location.cjs');
const { createLessonAutomation } = require('./lesson-automation.cjs');
const {taskbarRoute,installTaskbarActions}=require('./taskbar-actions.cjs');
let lessonAutomation;
let downloadLocation;
const fs = require("fs");
const http = require("http");
const path = require("path");

let appVariant = "stable";
let appDisplayVersion = "";
try {
  const packageMetadata = require("../package.json");
  appVariant = packageMetadata.studelyxVariant || "stable";
  appDisplayVersion = packageMetadata.studelyxDisplayVersion || packageMetadata.version || "";
  if (packageMetadata.studelyxPrivateBuild) appDisplayVersion += ` · local ${packageMetadata.studelyxPrivateBuild}`;
} catch {
  /* Stable development builds do not need variant metadata. */
}
const isLegacyVariant = appVariant === "legacy";
const isPreviewVariant = appVariant === "preview";
const visibleAppVersion = () => appDisplayVersion || app.getVersion();
if (isLegacyVariant) {
  app.setName("Studelyx Legacy");
  app.setPath("userData", path.join(app.getPath("appData"), "Studelyx Legacy"));
}
if (isPreviewVariant) {
  app.setName("Studelyx Preview");
  const previewUserDataOverride = process.env.STUDELYX_PREVIEW_USER_DATA;
  const previewUserData =
    previewUserDataOverride && path.isAbsolute(previewUserDataOverride)
      ? previewUserDataOverride
      : path.join(app.getPath("appData"), "Studelyx Preview");
  app.setPath("userData", previewUserData);
}

const distDirectory = path.join(__dirname, "..", "dist");
const preloadFile = path.join(__dirname, "preload.cjs");
let localServer;
let mainWindow;
let testAccountWindow;
let desktopBackground;
const discordPresence = createDiscordPresence({ clientId: "1544021272894111784" });
let downloadsFile = "";
let teamsConfigFile = "";
let teamsTokenCacheFile = "";
let telegramConfigFile = "";
let teamsConfig = { clientId: "", tenantId: "organizations" };
let telegramConfig = {
  encryptedToken: "",
  chatId: "",
  teacherUsername: "",
  offset: 0,
  botUsername: "",
};
let teamsPublicClient;
let teamsPublicClientKey = "";
let nextDownloadId = Date.now();
const downloads = new Map();
const activeDownloadItems = new Map();
const pendingDownloadIds = new Map();
const teamsLoginFlows = new Map();
const teamsLoginScopes = ["User.Read"];
const teamsScopes = [
  "User.Read",
  "EduRoster.ReadBasic",
  "EduAssignments.ReadWrite",
  "Files.ReadWrite",
];
const defaultStoragePort = isPreviewVariant ? 43189 : 43187;
const hasSingleInstanceLock = app.requestSingleInstanceLock();
let pendingTaskbarRoute=taskbarRoute(process.argv);

registerCalculatorEngineIpc({ app, ipcMain });

if (!hasSingleInstanceLock) app.quit();

app.on("second-instance", (_event,argv) => {
  const route=taskbarRoute(argv);
  if(route)pendingTaskbarRoute=route;
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  if(pendingTaskbarRoute && desktopBackground){desktopBackground.show(pendingTaskbarRoute);pendingTaskbarRoute=undefined;}
});

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".wasm": "application/wasm",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".mp3": "audio/mpeg",
};

function createStaticServer() {
  return http.createServer((request, response) => {
    const rawPath = decodeURIComponent((request.url || "/").split("?")[0]);
    const safePath = path.normalize(rawPath).replace(/^([/\\])+/, "");
    const candidate = path.resolve(distDirectory, safePath || "index.html");
    const target =
      candidate.startsWith(distDirectory) &&
      fs.existsSync(candidate) &&
      fs.statSync(candidate).isFile()
        ? candidate
        : path.join(distDirectory, "index.html");
    response.writeHead(200, {
      "Content-Type":
        mimeTypes[path.extname(target).toLowerCase()] ||
        "application/octet-stream",
      "Cache-Control": target.endsWith("index.html")
        ? "no-cache"
        : "public, max-age=31536000, immutable",
    });
    fs.createReadStream(target).pipe(response);
  });
}

function writeStartupLog(title, detail = "") {
  try {
    const logFile = path.join(app.getPath("userData"), "startup-errors.log");
    const line = `[${new Date().toISOString()}] ${title}${detail ? `: ${detail}` : ""}\n`;
    fs.appendFileSync(logFile, line, "utf8");
  } catch {
    /* Logging must never stop the app from opening. */
  }
}

async function clearLegacyDesktopServiceWorkers() {
  const markerFile = path.join(
    app.getPath("userData"),
    "desktop-runtime-version.json",
  );
  const currentVersion = app.getVersion();
  try {
    const marker = JSON.parse(fs.readFileSync(markerFile, "utf8"));
    if (marker.version === currentVersion) return;
  } catch {
    /* The marker is absent on the first fixed desktop launch. */
  }

  try {
    await Promise.all([
      session.defaultSession.clearStorageData({ storages: ["serviceworkers"] }),
      session
        .fromPartition("persist:studyflow-catalog")
        .clearStorageData({ storages: ["serviceworkers"] }),
    ]);
    fs.writeFileSync(
      markerFile,
      JSON.stringify({ version: currentVersion }, null, 2),
      "utf8",
    );
    writeStartupLog("Застарілий Service Worker очищено", currentVersion);
  } catch (error) {
    writeStartupLog(
      "Не вдалося очистити Service Worker",
      error?.message || String(error),
    );
  }
}

function fallbackHtml(title, detail) {
  const safeTitle = String(title).replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ],
  );
  const safeDetail = String(detail).replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ],
  );
  return `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><html lang="uk"><meta charset="utf-8"><title>Studelyx</title><style>body{margin:0;display:grid;min-height:100vh;place-items:center;background:#080c13;color:#f4f7fb;font-family:Segoe UI,Arial,sans-serif}.card{max-width:540px;padding:32px;border:1px solid #364861;border-radius:20px;background:#151d29;box-shadow:0 20px 80px #0008}h1{margin:0 0 12px;font-size:24px}p{color:#b8c3d2;line-height:1.6}code{display:block;overflow:auto;padding:12px;border-radius:10px;background:#0e141e;color:#9dbcf0}button{margin-top:8px;padding:10px 14px;border:0;border-radius:10px;background:#6f98dc;color:white;font-weight:700;cursor:pointer}</style><main class="card"><h1>${safeTitle}</h1><p>Studelyx не зміг відкрити інтерфейс. Дані не видалено.</p><code>${safeDetail || "Невідома помилка"}</code><button onclick="location.reload()">Спробувати ще раз</button></main></html>`)} `;
}

function directorySize(directory) {
  let total = 0;
  try {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const target = path.join(directory, entry.name);
      if (entry.isDirectory()) total += directorySize(target);
      else if (entry.isFile()) total += fs.statSync(target).size;
    }
  } catch {
    /* A partially locked legacy store can simply be skipped. */
  }
  return total;
}

function validStoragePort(value) {
  const port = Number(value);
  return Number.isInteger(port) && port >= 1024 && port <= 65535 ? port : 0;
}

function resolveStoragePort() {
  const userData = app.getPath("userData");
  const markerFile = path.join(userData, "storage-origin.json");
  try {
    const saved = JSON.parse(fs.readFileSync(markerFile, "utf8"));
    const port = validStoragePort(saved.port);
    if (port) return port;
  } catch {
    /* First stable-origin launch. */
  }

  const indexedDbDirectory = path.join(userData, "IndexedDB");
  let selected = { port: 0, bytes: -1, modified: 0 };
  try {
    for (const entry of fs.readdirSync(indexedDbDirectory, {
      withFileTypes: true,
    })) {
      if (!entry.isDirectory()) continue;
      const match = /^http_localhost_(\d+)\.indexeddb\.leveldb$/.exec(
        entry.name,
      );
      if (!match) continue;
      const port = validStoragePort(match[1]);
      if (!port) continue;
      const levelDbPath = path.join(indexedDbDirectory, entry.name);
      const blobPath = path.join(
        indexedDbDirectory,
        entry.name.replace(/\.leveldb$/, ".blob"),
      );
      const bytes =
        directorySize(levelDbPath) +
        (fs.existsSync(blobPath) ? directorySize(blobPath) : 0);
      const modified = fs.statSync(levelDbPath).mtimeMs;
      if (
        bytes > selected.bytes ||
        (bytes === selected.bytes && modified > selected.modified)
      )
        selected = { port, bytes, modified };
    }
  } catch {
    /* A clean installation has no legacy IndexedDB directory. */
  }

  const port = selected.port || defaultStoragePort;
  try {
    fs.writeFileSync(
      markerFile,
      JSON.stringify(
        { port, recoveredLegacyOrigin: Boolean(selected.port) },
        null,
        2,
      ),
      "utf8",
    );
  } catch {
    /* The stable default still works without the marker. */
  }
  return port;
}

function safeHttpUrl(value) {
  const parsed = new URL(String(value || ""));
  if (!["http:", "https:"].includes(parsed.protocol))
    throw new Error("Only HTTP(S) downloads are supported");
  return parsed.href;
}

function cleanFileName(value) {
  const printable = [...String(value || "download")]
    .filter((character) => character.charCodeAt(0) >= 32)
    .join("");
  const cleaned = printable
    .replace(/[<>:"/\\|?*]/g, "_")
    .trim()
    .slice(0, 180);
  return cleaned || "download";
}

function availableDownloadPath(fileName) {
  return downloadLocation.reserve(fileName);
}

function saveDownloadRecords() {
  if (!downloadsFile) return;
  const records = [...downloads.values()].map((record) => ({ ...record }));
  try {
    fs.writeFileSync(downloadsFile, JSON.stringify(records, null, 2), "utf8");
  } catch {
    /* Downloads still work if history cannot be persisted. */
  }
}

function loadDownloadRecords() {
  downloadsFile = path.join(app.getPath("userData"), "downloads.json");
  try {
    const records = JSON.parse(fs.readFileSync(downloadsFile, "utf8"));
    for (const record of Array.isArray(records) ? records : []) {
      const exists = record.localUri && fs.existsSync(record.localUri);
      downloads.set(Number(record.id), {
        ...record,
        status: exists ? record.status : "failed",
      });
      nextDownloadId = Math.max(nextDownloadId, Number(record.id) + 1);
    }
  } catch {
    /* A missing download history is normal on first launch. */
  }
}

function broadcastDownloadUpdate() {
  saveDownloadRecords();
  if (mainWindow && !mainWindow.isDestroyed())
    mainWindow.webContents.send("studyflow:downloads-updated");
}

function allocateDownload(url, title = "") {
  const id = nextDownloadId++;
  downloads.set(id, {
    id,
    title:
      title ||
      decodeURIComponent(new URL(url).pathname.split("/").pop() || "download"),
    description: url,
    mimeType: "",
    localUri: "",
    totalBytes: 0,
    receivedBytes: 0,
    progress: 0,
    status: "pending",
    reason: 0,
    createdAt: new Date().toISOString(),
  });
  const waiting = pendingDownloadIds.get(url) || [];
  waiting.push(id);
  pendingDownloadIds.set(url, waiting);
  broadcastDownloadUpdate();
  return id;
}

function pendingIdForItem(item) {
  const chain = [
    item.getURL(),
    ...(item.getURLChain ? item.getURLChain() : []),
  ];
  for (const url of chain) {
    const waiting = pendingDownloadIds.get(url);
    if (!waiting?.length) continue;
    const id = waiting.shift();
    if (!waiting.length) pendingDownloadIds.delete(url);
    return id;
  }
  return undefined;
}

function configureDownloads(targetSession) {
  targetSession.on("will-download", (_event, item) => {
    const url = item.getURL();
    const id =
      pendingIdForItem(item) ?? allocateDownload(url, item.getFilename());
    const record = downloads.get(id);
    let savePath;
    try { savePath = availableDownloadPath(item.getFilename()); }
    catch (error) {
      item.cancel(); record.status = 'failed'; record.reason = 1;
      broadcastDownloadUpdate();
      dialog.showErrorBox('Studelyx · Не удалось сохранить файл', 'Выберите доступную папку в Настройки → Данные и импорт → Папка сохранения.\n'+String(error.message || error));
      return;
    }
    record.title = item.getFilename();
    record.mimeType = item.getMimeType();
    record.localUri = savePath;
    record.totalBytes = item.getTotalBytes();
    record.status = "running";
    item.setSavePath(savePath);
    activeDownloadItems.set(id, item);
    broadcastDownloadUpdate();

    item.on("updated", (_updatedEvent, state) => {
      const current = downloads.get(id);
      if (!current) return;
      current.receivedBytes = item.getReceivedBytes();
      current.totalBytes = item.getTotalBytes();
      current.progress =
        current.totalBytes > 0
          ? Math.min(
              99,
              Math.round((current.receivedBytes / current.totalBytes) * 100),
            )
          : 0;
      current.status = item.isPaused()
        ? "paused"
        : state === "interrupted"
          ? "failed"
          : "running";
      broadcastDownloadUpdate();
    });

    item.once("done", (_doneEvent, state) => {
      downloadLocation.release(savePath);
      const current = downloads.get(id);
      activeDownloadItems.delete(id);
      if (!current) return;
      current.receivedBytes = item.getReceivedBytes();
      current.totalBytes = item.getTotalBytes();
      current.progress = state === "completed" ? 100 : current.progress;
      current.status = state === "completed" ? "successful" : "failed";
      current.reason = state === "completed" ? 0 : 1;
      broadcastDownloadUpdate();
    });
  });
}

function looksLikePdfUrl(value) {
  try {
    return new URL(value).pathname.toLowerCase().endsWith(".pdf");
  } catch {
    return /\.pdf(?:$|[?#])/i.test(String(value || ""));
  }
}

function isTrustedAccountAuthPopup(value) {
  if (value === "about:blank") return true;
  try {
    const { hostname, pathname } = new URL(value);
    return (
      hostname === "accounts.google.com" ||
      hostname === "study8-503812.firebaseapp.com" ||
      (hostname.endsWith(".googleusercontent.com") && pathname.startsWith("/"))
    );
  } catch {
    return false;
  }
}

function validMicrosoftClientId(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(value || "").trim(),
  );
}

function normalizeMicrosoftTenant(value) {
  const tenant = String(value || "organizations")
    .trim()
    .toLowerCase();
  if (["organizations", "common", "consumers"].includes(tenant)) return tenant;
  if (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      tenant,
    )
  )
    return tenant;
  if (/^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?\.[a-z]{2,63}$/i.test(tenant))
    return tenant;
  throw new Error(
    "Укажите organizations, common, consumers, идентификатор или домен каталога Microsoft Entra",
  );
}

function loadTeamsConfig() {
  teamsConfigFile = path.join(app.getPath("userData"), "microsoft-teams.json");
  teamsTokenCacheFile = path.join(
    app.getPath("userData"),
    "microsoft-token-cache.bin",
  );
  try {
    const saved = JSON.parse(fs.readFileSync(teamsConfigFile, "utf8"));
    teamsConfig = {
      clientId: String(saved.clientId || "").trim(),
      tenantId: normalizeMicrosoftTenant(saved.tenantId || "organizations"),
    };
  } catch {
    /* Microsoft Teams is optional and starts unconfigured. */
  }
  const environmentClientId = String(
    process.env.STUDYFLOW_MICROSOFT_CLIENT_ID || "",
  ).trim();
  if (validMicrosoftClientId(environmentClientId))
    teamsConfig.clientId = environmentClientId;
  if (process.env.STUDYFLOW_MICROSOFT_TENANT_ID)
    teamsConfig.tenantId = normalizeMicrosoftTenant(
      process.env.STUDYFLOW_MICROSOFT_TENANT_ID,
    );
}

function saveTeamsConfig(input) {
  const clientId = String(input?.clientId || "").trim();
  if (clientId && !validMicrosoftClientId(clientId))
    throw new Error("Некорректный идентификатор приложения Microsoft");
  teamsConfig = {
    clientId,
    tenantId: normalizeMicrosoftTenant(input?.tenantId || "organizations"),
  };
  fs.writeFileSync(teamsConfigFile, JSON.stringify(teamsConfig, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });
  teamsPublicClient = undefined;
  teamsPublicClientKey = "";
  return teamsConfig;
}

function readTeamsTokenCache() {
  if (!teamsTokenCacheFile || !fs.existsSync(teamsTokenCacheFile)) return "";
  const bytes = fs.readFileSync(teamsTokenCacheFile);
  if (bytes.subarray(0, 4).toString("ascii") === "SFE1") {
    if (!safeStorage.isEncryptionAvailable())
      throw new Error("Защищённое хранилище Windows сейчас недоступно");
    return safeStorage.decryptString(bytes.subarray(4));
  }
  return bytes.toString("utf8");
}

function writeTeamsTokenCache(value) {
  if (!teamsTokenCacheFile) return;
  const content = safeStorage.isEncryptionAvailable()
    ? Buffer.concat([Buffer.from("SFE1"), safeStorage.encryptString(value)])
    : Buffer.from(value, "utf8");
  fs.writeFileSync(teamsTokenCacheFile, content, { mode: 0o600 });
}

function loadTelegramConfig() {
  telegramConfigFile = path.join(app.getPath("userData"), "telegram-news.json");
  try {
    const saved = JSON.parse(fs.readFileSync(telegramConfigFile, "utf8"));
    telegramConfig = {
      encryptedToken: String(saved.encryptedToken || ""),
      chatId: String(saved.chatId || ""),
      teacherUsername: String(saved.teacherUsername || "")
        .replace(/^@/, "")
        .toLowerCase(),
      offset: Number(saved.offset || 0),
      botUsername: String(saved.botUsername || ""),
    };
  } catch {
    /* Telegram news is optional. */
  }
}

function saveTelegramConfig() {
  fs.writeFileSync(
    telegramConfigFile,
    JSON.stringify(telegramConfig, null, 2),
    { encoding: "utf8", mode: 0o600 },
  );
}

function encryptTelegramToken(token) {
  if (!safeStorage.isEncryptionAvailable())
    throw new Error("Protected Windows storage is unavailable");
  return safeStorage.encryptString(token).toString("base64");
}

function telegramToken() {
  if (!telegramConfig.encryptedToken) return "";
  if (!safeStorage.isEncryptionAvailable())
    throw new Error("Protected Windows storage is unavailable");
  return safeStorage.decryptString(
    Buffer.from(telegramConfig.encryptedToken, "base64"),
  );
}

async function telegramCall(method, input = {}, token = telegramToken()) {
  if (!token) throw new Error("Telegram bot token is not configured");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(
      `https://api.telegram.org/bot${token}/${method}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: controller.signal,
      },
    );
    const result = await response.json();
    if (!response.ok || !result.ok)
      throw new Error(
        String(result.description || `Telegram HTTP ${response.status}`),
      );
    return result.result;
  } finally {
    clearTimeout(timeout);
  }
}

function telegramPublicState() {
  return {
    configured: Boolean(telegramConfig.encryptedToken),
    chatId: telegramConfig.chatId,
    teacherUsername: telegramConfig.teacherUsername,
    botUsername: telegramConfig.botUsername,
  };
}

function telegramMessageFromUpdate(update) {
  const message = update.channel_post || update.message;
  if (!message) return undefined;
  const chat = message.chat || {};
  const sender = message.from || message.sender_chat || {};
  return {
    updateId: Number(update.update_id),
    messageId: Number(message.message_id),
    chatId: String(chat.id || ""),
    chatTitle: String(chat.title || chat.username || "Telegram"),
    chatType: String(chat.type || ""),
    authorName:
      [sender.first_name, sender.last_name].filter(Boolean).join(" ") ||
      sender.title ||
      sender.username ||
      "Telegram",
    authorUsername: String(sender.username || "").toLowerCase(),
    text: String(message.text || message.caption || "").trim(),
    createdAt: new Date(
      Number(message.date || Date.now() / 1000) * 1000,
    ).toISOString(),
  };
}

function filterTelegramUpdates(updates) {
  const parsed = updates
    .map(telegramMessageFromUpdate)
    .filter(Boolean)
    .filter((item) => item.text);
  const chatMatches = parsed.filter(
    (item) => !telegramConfig.chatId || item.chatId === telegramConfig.chatId,
  );
  const messages = chatMatches.filter(
    (item) =>
      !telegramConfig.teacherUsername ||
      item.authorUsername === telegramConfig.teacherUsername,
  );
  return { parsed, chatMatches, messages };
}

async function diagnoseTelegram() {
  const bot = await telegramCall("getMe");
  const webhook = await telegramCall("getWebhookInfo");
  if (webhook?.url)
    return {
      ok: false,
      botUsername: String(bot.username || ""),
      webhookActive: true,
      pendingUpdates: Number(webhook.pending_update_count || 0),
      totalUpdates: 0,
      chatMatches: 0,
      matchingMessages: 0,
      message:
        "У бота включён webhook. Удалите webhook или используйте отдельного бота для Studelyx.",
    };
  const updates = await telegramCall("getUpdates", {
    offset: telegramConfig.offset || undefined,
    limit: 100,
    timeout: 0,
    allowed_updates: ["message", "channel_post"],
  });
  const filtered = filterTelegramUpdates(updates);
  let chatTitle = "";
  let botStatus = "";
  if (telegramConfig.chatId) {
    try {
      const chat = await telegramCall("getChat", {
        chat_id: telegramConfig.chatId,
      });
      chatTitle = String(chat.title || chat.username || telegramConfig.chatId);
      const membership = await telegramCall("getChatMember", {
        chat_id: telegramConfig.chatId,
        user_id: bot.id,
      });
      botStatus = String(membership.status || "");
    } catch (error) {
      return {
        ok: false,
        botUsername: String(bot.username || ""),
        webhookActive: false,
        pendingUpdates: Number(webhook.pending_update_count || 0),
        totalUpdates: updates.length,
        chatMatches: filtered.chatMatches.length,
        matchingMessages: filtered.messages.length,
        message: String(error?.message || error),
      };
    }
  }
  const message = filtered.messages.length
    ? `Найдено сообщений: ${filtered.messages.length}`
    : filtered.parsed.length && !filtered.chatMatches.length
      ? "Бот получает сообщения, но они относятся к другой выбранной группе."
      : filtered.chatMatches.length && telegramConfig.teacherUsername
        ? "Группа найдена, но username учителя не совпал. Очистите фильтр или проверьте @username."
        : "Подключение исправно. Теперь отправьте новое обычное сообщение в группе и нажмите «Обновить новости».";
  return {
    ok: true,
    botUsername: String(bot.username || ""),
    webhookActive: false,
    pendingUpdates: Number(webhook.pending_update_count || 0),
    totalUpdates: updates.length,
    chatMatches: filtered.chatMatches.length,
    matchingMessages: filtered.messages.length,
    chatTitle,
    botStatus,
    message,
  };
}

const teamsCachePlugin = {
  beforeCacheAccess: async (context) => {
    const serialized = readTeamsTokenCache();
    if (serialized) context.tokenCache.deserialize(serialized);
  },
  afterCacheAccess: async (context) => {
    if (context.cacheHasChanged)
      writeTeamsTokenCache(context.tokenCache.serialize());
  },
};

function microsoftClient() {
  if (!validMicrosoftClientId(teamsConfig.clientId))
    throw new Error("Сначала укажите идентификатор приложения Microsoft Entra");
  const key = `${teamsConfig.clientId}:${teamsConfig.tenantId}`;
  if (teamsPublicClient && teamsPublicClientKey === key)
    return teamsPublicClient;
  teamsPublicClient = new PublicClientApplication({
    auth: {
      clientId: teamsConfig.clientId,
      authority: `https://login.microsoftonline.com/${teamsConfig.tenantId}`,
    },
    cache: { cachePlugin: teamsCachePlugin },
  });
  teamsPublicClientKey = key;
  return teamsPublicClient;
}

function publicMicrosoftAccount(account) {
  if (!account) return undefined;
  return {
    id: account.homeAccountId,
    name: account.name || account.username || "Microsoft Teams",
    username: account.username || "",
    tenantId: account.tenantId || "",
  };
}

async function teamsAccount() {
  if (!validMicrosoftClientId(teamsConfig.clientId)) return undefined;
  const accounts = await microsoftClient().getTokenCache().getAllAccounts();
  return accounts[0];
}

function friendlyMicrosoftError(error) {
  const message = String(
    error?.message || error || "Не удалось подключиться к Microsoft Teams",
  );
  if (/authorization_pending/i.test(message)) return "Вход ещё не завершён";
  if (/expired_token|device code.*expired/i.test(message))
    return "Код входа истёк. Запустите подключение ещё раз.";
  if (/AADSTS65001|consent/i.test(message))
    return "Школа ещё не разрешила Studelyx читать задания Teams. Нужна помощь администратора Microsoft 365.";
  if (/AADSTS50020|does not exist in tenant/i.test(message))
    return "Этот аккаунт не относится к выбранной школе. Войдите школьной учётной записью или укажите правильный каталог.";
  if (
    /interaction_required|no_tokens_found|no_account_in_silent_request/i.test(
      message,
    )
  )
    return "Сеанс Microsoft истёк. Подключите школьный аккаунт заново.";
  return message.slice(0, 600);
}

async function startTeamsLogin() {
  const client = microsoftClient();
  for (const [id, flow] of teamsLoginFlows)
    if (flow.expiresAt && new Date(flow.expiresAt).getTime() < Date.now())
      teamsLoginFlows.delete(id);
  const id = `teams-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let revealCode;
  const codeReady = new Promise((resolve) => {
    revealCode = resolve;
  });
  const flow = { id, status: "starting", createdAt: new Date().toISOString() };
  teamsLoginFlows.set(id, flow);
  const authentication = client.acquireTokenByDeviceCode({
    scopes: teamsLoginScopes,
    deviceCodeCallback: (code) => {
      flow.status = "pending";
      flow.userCode = code.userCode || code.user_code;
      flow.verificationUri =
        code.verificationUri ||
        code.verification_uri ||
        code.verificationUriComplete ||
        code.verification_uri_complete ||
        "https://microsoft.com/devicelogin";
      flow.message = code.message;
      flow.expiresAt = new Date(
        Date.now() + Number(code.expiresIn || code.expires_in || 900) * 1000,
      ).toISOString();
      revealCode();
    },
  });
  authentication
    .then((result) => {
      if (!result?.account)
        throw new Error("Microsoft не вернул данные аккаунта");
      flow.status = "connected";
      flow.account = publicMicrosoftAccount(result.account);
    })
    .catch((error) => {
      flow.status = "error";
      flow.error = friendlyMicrosoftError(error);
      revealCode();
    });
  await Promise.race([
    codeReady,
    new Promise((resolve) => setTimeout(resolve, 35_000)),
  ]);
  if (flow.status === "error") throw new Error(flow.error);
  if (!flow.userCode)
    throw new Error("Microsoft не выдал код входа. Попробуйте ещё раз.");
  return {
    id,
    status: flow.status,
    userCode: flow.userCode,
    verificationUri: flow.verificationUri,
    message: flow.message,
    expiresAt: flow.expiresAt,
  };
}

async function acquireTeamsToken() {
  const client = microsoftClient();
  const account = await teamsAccount();
  if (!account)
    throw new Error("Сначала подключите школьный аккаунт Microsoft Teams");
  if (account.tenantId === "9188040d-6c67-4c5b-b112-36a304b66dad")
    throw new Error(
      "Личный Microsoft-аккаунт подключён для проверки входа, но школьные классы и задания доступны только рабочим или учебным аккаунтам.",
    );
  try {
    const result = await client.acquireTokenSilent({
      account,
      scopes: teamsScopes,
    });
    if (!result?.accessToken)
      throw new Error("Microsoft не вернул токен доступа");
    return result.accessToken;
  } catch (error) {
    throw new Error(friendlyMicrosoftError(error));
  }
}

async function graphCollection(pathname, token) {
  let next = pathname.startsWith("http")
    ? pathname
    : `https://graph.microsoft.com/v1.0${pathname}`;
  const items = [];
  for (let page = 0; next && page < 30; page += 1) {
    const response = await fetch(next, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const details =
        payload?.error?.message ||
        `Microsoft Graph вернул HTTP ${response.status}`;
      throw new Error(friendlyMicrosoftError(details));
    }
    if (Array.isArray(payload.value)) items.push(...payload.value);
    next =
      typeof payload["@odata.nextLink"] === "string"
        ? payload["@odata.nextLink"]
        : "";
  }
  return items;
}

async function graphRequest(pathname, token, options = {}) {
  const url = pathname.startsWith("http")
    ? pathname
    : `https://graph.microsoft.com/v1.0${pathname}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};
  if (!response.ok) {
    const details =
      payload?.error?.message ||
      `Microsoft Graph returned HTTP ${response.status}`;
    throw new Error(friendlyMicrosoftError(details));
  }
  return payload;
}

async function mapWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, run),
  );
  return results;
}

function plainGraphText(instructions) {
  const value = String(instructions?.content || "");
  if (!value) return "";
  return value
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\r/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 8_000);
}

async function listTeamsAssignments() {
  const token = await acquireTeamsToken();
  const classes = await graphCollection(
    "/education/me/classes?$select=id,displayName,classCode,description",
    token,
  );
  const classAssignments = await mapWithConcurrency(
    classes,
    4,
    async (schoolClass) => {
      const query =
        "?$select=id,displayName,instructions,assignedDateTime,dueDateTime,status,moduleUrl,createdDateTime,lastModifiedDateTime&$expand=submissions($select=id,status,submittedDateTime,returnedDateTime,reassignedDateTime)";
      const assignments = await graphCollection(
        `/education/classes/${encodeURIComponent(schoolClass.id)}/assignments${query}`,
        token,
      );
      return assignments.map((assignment) => {
        const submissions = Array.isArray(assignment.submissions)
          ? assignment.submissions
          : [];
        const submission = submissions[0];
        return {
          id: assignment.id,
          classId: schoolClass.id,
          className:
            schoolClass.displayName ||
            schoolClass.classCode ||
            "Microsoft Teams",
          title: assignment.displayName || "Задание Microsoft Teams",
          instructions: plainGraphText(assignment.instructions),
          assignedDateTime:
            assignment.assignedDateTime || assignment.createdDateTime || "",
          dueDateTime: assignment.dueDateTime || "",
          updatedDateTime: assignment.lastModifiedDateTime || "",
          assignmentStatus: assignment.status || "",
          submissionStatus: submission?.status || "",
          submissionId: submission?.id || "",
          submittedDateTime:
            submission?.submittedDateTime || submission?.returnedDateTime || "",
          webUrl:
            typeof assignment.moduleUrl === "string" &&
            assignment.moduleUrl.startsWith("https://")
              ? assignment.moduleUrl
              : "https://teams.microsoft.com/v2/",
        };
      });
    },
  );
  return {
    account: publicMicrosoftAccount(await teamsAccount()),
    classes: classes.length,
    assignments: classAssignments.flat(),
  };
}

function ipcBytes(value) {
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof ArrayBuffer) return Buffer.from(value);
  if (ArrayBuffer.isView(value))
    return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
  throw new Error("Unsupported attachment data");
}

async function submitTeamsAssignment(input) {
  const classId = String(input?.classId || "");
  const assignmentId = String(input?.assignmentId || "");
  const submissionId = String(input?.submissionId || "");
  const files = Array.isArray(input?.files) ? input.files.slice(0, 6) : [];
  if (!classId || !assignmentId || !submissionId)
    throw new Error(
      "Teams submission identifiers are missing. Refresh assignments and try again.",
    );
  const token = await acquireTeamsToken();
  const base = `/education/classes/${encodeURIComponent(classId)}/assignments/${encodeURIComponent(assignmentId)}/submissions/${encodeURIComponent(submissionId)}`;
  let submission = await graphRequest(
    `${base}?$select=id,status,resourcesFolderUrl`,
    token,
  );
  if (!submission.resourcesFolderUrl && files.length) {
    submission = await graphRequest(`${base}/setUpResourcesFolder`, token, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
  }
  for (const file of files) {
    const bytes = ipcBytes(file.data);
    if (!bytes.length || bytes.length > 25 * 1024 * 1024)
      throw new Error(
        "Each Teams attachment must be between 1 byte and 25 MB.",
      );
    const fileName = cleanFileName(file.name);
    const uploaded = await graphRequest(
      `${submission.resourcesFolderUrl}:/${encodeURIComponent(fileName)}:/content`,
      token,
      {
        method: "PUT",
        headers: {
          "Content-Type": String(file.mimeType || "application/octet-stream"),
        },
        body: bytes,
      },
    );
    const driveId = uploaded?.parentReference?.driveId;
    if (!driveId || !uploaded?.id)
      throw new Error(
        `Microsoft did not return the uploaded file identifier for ${fileName}.`,
      );
    const fileUrl = `https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(uploaded.id)}`;
    await graphRequest(`${base}/resources`, token, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        resource: {
          displayName: fileName,
          fileUrl,
          "@odata.type": "#microsoft.graph.educationFileResource",
        },
      }),
    });
  }
  const submitted = await graphRequest(`${base}/submit`, token, {
    method: "POST",
  });
  return {
    ok: true,
    status: submitted.status || "submitted",
    submittedDateTime: submitted.submittedDateTime || new Date().toISOString(),
    uploaded: files.length,
  };
}

ipcMain.handle("studyflow:teams:get-state", async () => ({
  configured: validMicrosoftClientId(teamsConfig.clientId),
  clientId: teamsConfig.clientId,
  tenantId: teamsConfig.tenantId,
  account: publicMicrosoftAccount(await teamsAccount()),
}));

ipcMain.handle("studyflow:teams:save-config", async (_event, input) => {
  const previous = `${teamsConfig.clientId}:${teamsConfig.tenantId}`;
  const saved = saveTeamsConfig(input);
  if (
    `${saved.clientId}:${saved.tenantId}` !== previous &&
    teamsTokenCacheFile &&
    fs.existsSync(teamsTokenCacheFile)
  )
    fs.unlinkSync(teamsTokenCacheFile);
  return { configured: validMicrosoftClientId(saved.clientId), ...saved };
});

ipcMain.handle("studyflow:teams:start-login", () => startTeamsLogin());

ipcMain.handle("studyflow:teams:login-status", async (_event, input) => {
  const flow = teamsLoginFlows.get(String(input?.id || ""));
  if (!flow)
    return {
      status: "error",
      error: "Запрос входа не найден. Запустите подключение заново.",
    };
  return {
    status: flow.status,
    account: flow.account,
    error: flow.error,
    expiresAt: flow.expiresAt,
  };
});

ipcMain.handle("studyflow:teams:disconnect", async () => {
  if (validMicrosoftClientId(teamsConfig.clientId))
    await microsoftClient().getTokenCache().clear();
  if (teamsTokenCacheFile && fs.existsSync(teamsTokenCacheFile))
    fs.unlinkSync(teamsTokenCacheFile);
  return { ok: true };
});

ipcMain.handle("studyflow:teams:list-assignments", () =>
  listTeamsAssignments(),
);
ipcMain.handle("studyflow:teams:submit-assignment", (_event, input) =>
  submitTeamsAssignment(input),
);

ipcMain.handle("studyflow:telegram:get-state", () => telegramPublicState());

ipcMain.handle("studyflow:telegram:save-config", async (_event, input) => {
  const suppliedToken = String(input?.token || "").trim();
  const token = suppliedToken || telegramToken();
  const bot = await telegramCall("getMe", {}, token);
  const nextChatId = String(input?.chatId || "").trim();
  const nextTeacher = String(input?.teacherUsername || "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase();
  if (nextChatId) await telegramCall("getChat", { chat_id: nextChatId }, token);
  const filterChanged =
    nextChatId !== telegramConfig.chatId ||
    nextTeacher !== telegramConfig.teacherUsername;
  telegramConfig = {
    ...telegramConfig,
    encryptedToken: suppliedToken
      ? encryptTelegramToken(suppliedToken)
      : telegramConfig.encryptedToken,
    chatId: nextChatId,
    teacherUsername: nextTeacher,
    offset: filterChanged ? 0 : telegramConfig.offset,
    botUsername: String(bot.username || ""),
  };
  saveTelegramConfig();
  return telegramPublicState();
});

ipcMain.handle("studyflow:telegram:list-chats", async () => {
  const updates = await telegramCall("getUpdates", {
    limit: 100,
    timeout: 0,
    allowed_updates: ["message", "channel_post"],
  });
  const chats = new Map();
  for (const update of updates) {
    const item = telegramMessageFromUpdate(update);
    if (item && ["group", "supergroup", "channel"].includes(item.chatType))
      chats.set(item.chatId, {
        id: item.chatId,
        title: item.chatTitle,
        type: item.chatType,
      });
  }
  return { chats: [...chats.values()] };
});

ipcMain.handle("studyflow:telegram:fetch-news", async () => {
  const updates = await telegramCall("getUpdates", {
    offset: telegramConfig.offset || undefined,
    limit: 100,
    timeout: 0,
    allowed_updates: ["message", "channel_post"],
  });
  const filtered = filterTelegramUpdates(updates);
  if (filtered.messages.length) {
    telegramConfig.offset =
      Math.max(...updates.map((item) => Number(item.update_id))) + 1;
    saveTelegramConfig();
  }
  return {
    messages: filtered.messages,
    totalUpdates: updates.length,
    chatMatches: filtered.chatMatches.length,
  };
});

ipcMain.handle("studyflow:telegram:diagnose", () => diagnoseTelegram());

ipcMain.handle("studyflow:telegram:disconnect", () => {
  telegramConfig = {
    encryptedToken: "",
    chatId: "",
    teacherUsername: "",
    offset: 0,
    botUsername: "",
  };
  saveTelegramConfig();
  return { ok: true };
});

ipcMain.handle("studyflow:downloads:start", (event, options) => {
  const url = safeHttpUrl(options?.url);
  const id = allocateDownload(url);
  event.sender.downloadURL(
    url,
    options?.userAgent
      ? { headers: { "User-Agent": String(options.userAgent) } }
      : undefined,
  );
  return { id };
});

ipcMain.handle("studyflow:downloads:list", () => ({
  downloads: [...downloads.values()].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt)),
  ),
}));

ipcMain.handle("studyflow:downloads:open", async (_event, options) => {
  const record = downloads.get(Number(options?.id));
  if (!record?.localUri || !fs.existsSync(record.localUri))
    throw new Error("Downloaded file was not found");
  const result = await shell.openPath(record.localUri);
  if (result) throw new Error(result);
});

ipcMain.handle("studyflow:downloads:read", async (_event, options) => {
  const record = downloads.get(Number(options?.id));
  if (!record?.localUri || !fs.existsSync(record.localUri))
    throw new Error("Downloaded file was not found");
  const stat = await fs.promises.stat(record.localUri);
  if (!stat.isFile()) throw new Error("Downloaded item is not a file");
  if (stat.size > 650 * 1024 * 1024)
    throw new Error("Downloaded file is too large to import");
  const data = await fs.promises.readFile(record.localUri);
  return {
    name: path.basename(record.localUri),
    mimeType:
      record.mimeType ||
      mimeTypes[path.extname(record.localUri).toLowerCase()] ||
      "application/octet-stream",
    data: data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
  };
});

ipcMain.handle("studyflow:downloads:remove", (_event, options) => {
  const id = Number(options?.id);
  const record = downloads.get(id);
  activeDownloadItems.get(id)?.cancel();
  activeDownloadItems.delete(id);
  if (record?.localUri && fs.existsSync(record.localUri))
    fs.unlinkSync(record.localUri);
  downloads.delete(id);
  broadcastDownloadUpdate();
});

let updateDownloaded = false;
const UPDATE_STATUS_CHANNEL = "app-update:status";

function getErrorMessage(error) {
  if (error instanceof Error) return error.message;
  return String(error);
}

function sendUpdateStatus(payload) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send(UPDATE_STATUS_CHANNEL, payload);
}

function setupAutoUpdater() {
  const capability = desktopUpdateCapability();
  if (!capability.available) {
    const legacyResult = {
      ok: false,
      status: "dev-mode",
      currentVersion: visibleAppVersion(),
      message: capability.message,
    };
    ipcMain.handle("app-update:check", async () => {
      sendUpdateStatus(legacyResult);
      return legacyResult;
    });
    ipcMain.handle("app-update:download", async () => legacyResult);
    ipcMain.handle("app-update:install", async () => legacyResult);
    ipcMain.handle("app-update:get-version", () => ({
      version: visibleAppVersion(),
      packaged: app.isPackaged,
      variant: appVariant,
      updatesSupported: false,
      message: capability.message,
    }));
    return;
  }

  autoUpdater.autoDownload = false;
  // Download and install only after explicit user actions in the update dialog.
  autoUpdater.autoInstallOnAppQuit = false;

  autoUpdater.on("checking-for-update", () => {
    sendUpdateStatus({ status: "checking", currentVersion: visibleAppVersion() });
  });

  autoUpdater.on("update-available", (info) => {
    sendUpdateStatus({
      status: "available",
      currentVersion: visibleAppVersion(),
      version: info.version,
      releaseName: info.releaseName ?? null,
      releaseNotes: info.releaseNotes ?? null,
    });
  });

  autoUpdater.on("update-not-available", (info) => {
    sendUpdateStatus({
      status: "not-available",
      currentVersion: visibleAppVersion(),
      latestVersion: info.version,
    });
  });

  autoUpdater.on("download-progress", (progress) => {
    sendUpdateStatus({
      status: "downloading",
      percent: Math.round(progress.percent),
      bytesPerSecond: progress.bytesPerSecond,
      transferred: progress.transferred,
      total: progress.total,
    });
  });

  autoUpdater.on("update-downloaded", (info) => {
    updateDownloaded = true;
    sendUpdateStatus({
      status: "downloaded",
      currentVersion: visibleAppVersion(),
      version: info.version,
    });
  });

  autoUpdater.on("error", (error) => {
    sendUpdateStatus({ status: "error", message: getErrorMessage(error) });
  });

  ipcMain.handle("app-update:check", checkDesktopUpdates);

  ipcMain.handle("app-update:install", async () => {
    if (!updateDownloaded)
      return { ok: false, message: "Обновление ещё не загружено." };
    setTimeout(() => {
      desktopBackground?.prepareQuit();
      autoUpdater.quitAndInstall(false, true);
    }, 250);
    return { ok: true };
  });

  ipcMain.handle("app-update:download", async () => {
    try {
      sendUpdateStatus({ status: "downloading", percent: 0 });
      await autoUpdater.downloadUpdate();
      return { ok: true };
    } catch (error) {
      const message = getErrorMessage(error);
      sendUpdateStatus({ status: "error", message });
      return { ok: false, message };
    }
  });

  ipcMain.handle("app-update:get-version", () => {
    return { version: visibleAppVersion(), packaged: app.isPackaged, updatesSupported: desktopUpdateCapability().available };
  });
}

function desktopUpdateCapability() {
  return updateAvailability({packaged: app.isPackaged, variant: appVariant, configExists: app.isPackaged && fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'))});
}

async function checkDesktopUpdates() {
  const capability = desktopUpdateCapability();
  if (!capability.available) {
    const result = { ok: false, status: "dev-mode", currentVersion: visibleAppVersion(),
      message: capability.message };
    sendUpdateStatus(result);
    return result;
  }
  try {
    await autoUpdater.checkForUpdates();
    return { ok: true, status: "checking", currentVersion: visibleAppVersion() };
  } catch (error) {
    const message = getErrorMessage(error);
    sendUpdateStatus({ status: "error", message });
    return { ok: false, status: "error", message };
  }
}

function createTestAccountWindow(port) {
  if (testAccountWindow && !testAccountWindow.isDestroyed()) {
    if (testAccountWindow.isMinimized()) testAccountWindow.restore();
    testAccountWindow.show();
    testAccountWindow.focus();
    return testAccountWindow;
  }
  const partition = "persist:studelyx-test-account-2";
  const win = new BrowserWindow({
    width: 1120,
    height: 760,
    minWidth: 820,
    minHeight: 600,
    title: "Studelyx · второй тестовый аккаунт",
    icon: path.join(distDirectory, "studelyx-logo.png"),
    backgroundColor: "#080c13",
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      partition,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  testAccountWindow = win;
  win.once("ready-to-show", () => {
    if (!win.isDestroyed()) {
      win.show();
      win.focus();
    }
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isTrustedAccountAuthPopup(url)) {
      return { action: "allow", overrideBrowserWindowOptions: { width: 520, height: 720, minWidth: 420, minHeight: 560, title: "Вход · тестовый аккаунт Studelyx", autoHideMenuBar: true, parent: win, webPreferences: { partition, contextIsolation: true, nodeIntegration: false, sandbox: true } } };
    }
    if (looksLikePdfUrl(url)) void shell.openExternal(url);
    else {
      try { void shell.openExternal(safeHttpUrl(url)); } catch { /* Reject non-web schemes. */ }
    }
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    try {
      const parsed = new URL(url);
      const local = ["localhost", "127.0.0.1"].includes(parsed.hostname) && parsed.port === String(port);
      if (local) return;
    } catch { /* Invalid navigation is denied below. */ }
    event.preventDefault();
  });
  win.on("closed", () => { if (testAccountWindow === win) testAccountWindow = undefined; });
  void win.loadURL(`http://localhost:${port}/#/community`);
  return win;
}

ipcMain.handle("studyflow:developer:open-test-account", (event) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents || !localServer) throw new Error("Тестовое окно недоступно");
  const address = localServer.address();
  if (!address || typeof address === "string") throw new Error("Локальный интерфейс ещё не запущен");
  createTestAccountWindow(address.port);
  return { ok: true, partition: "studelyx-test-account-2" };
});

ipcMain.handle("studyflow:discord-presence:status", (event) => {
  if (!mainWindow || event.sender !== mainWindow.webContents) throw new Error("Недоступно");
  return discordPresence.status();
});
ipcMain.handle("studyflow:discord-presence:update", (event, input) => {
  if (!mainWindow || event.sender !== mainWindow.webContents) throw new Error("Недоступно");
  return discordPresence.update(input);
});

function createWindow(port) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
    return mainWindow;
  }
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 650,
    title: isPreviewVariant ? "Studelyx Preview · тестовая сборка" : "Studelyx",
    icon: path.join(distDirectory, "studelyx-logo.png"),
    backgroundColor: "#080c13",
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: preloadFile,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
    },
  });
  mainWindow = win;
  desktopBackground?.attachWindow(win);
  win.once("ready-to-show", () => {
    if (win.isDestroyed()) return;
    if (desktopBackground?.shouldStartHidden() && !pendingTaskbarRoute) return;
    win.show();
    win.focus();
    win.webContents.focus();
  });
  win.on("focus", () => {
    if (!win.isDestroyed()) win.webContents.focus();
  });
  win.loadURL(`http://localhost:${port}`);
  const showRendererError = (title, detail) => {
    writeStartupLog(title, detail);
    if (!win.isDestroyed()) void win.loadURL(fallbackHtml(title, detail));
  };
  win.webContents.on(
    "did-fail-load",
    (_event, errorCode, errorDescription, validatedUrl, isMainFrame) => {
      if (
        !isMainFrame ||
        errorCode === -3 ||
        String(validatedUrl).startsWith("data:")
      )
        return;
      showRendererError(
        "Не вдалося завантажити інтерфейс",
        `${errorDescription} (${errorCode})`,
      );
    },
  );
  win.webContents.on("render-process-gone", (_event, details) => {
    showRendererError(
      "Процес інтерфейсу завершився",
      `${details.reason}${details.exitCode ? ` (${details.exitCode})` : ""}`,
    );
  });
  win.webContents.on("unresponsive", () => {
    writeStartupLog("Інтерфейс не відповідає");
  });
  win.webContents.on("preload-error", (_event, preloadPath, error) => {
    writeStartupLog(
      "Помилка preload",
      `${preloadPath}: ${error?.message || String(error)}`,
    );
  });
  win.webContents.on("console-message", (_event, details) => {
    if (Number(details.level) >= 2)
      writeStartupLog(
        "Помилка інтерфейсу",
        `${details.message} (${details.sourceId || "renderer"}:${details.lineNumber || 0})`,
      );
  });
  win.webContents.on("did-finish-load", () => {
    win.webContents.focus();
    if(pendingTaskbarRoute && desktopBackground && !win.webContents.getURL().startsWith('data:')){desktopBackground.show(pendingTaskbarRoute);pendingTaskbarRoute=undefined;}
    setTimeout(async () => {
      if (win.isDestroyed() || win.webContents.getURL().startsWith("data:"))
        return;
      try {
        const hasInterface = await win.webContents.executeJavaScript(
          'Boolean(document.getElementById("root")?.childElementCount)',
          true,
        );
        if (!hasInterface)
          showRendererError(
            "Інтерфейс не запустився",
            "Сторінку завантажено, але застосунок не зміг відобразити вміст.",
          );
      } catch (error) {
        showRendererError(
          "Інтерфейс не запустився",
          error?.message || String(error),
        );
      }
    }, 6000);
  });
  win.webContents.on("will-attach-webview", (event, webPreferences, params) => {
    try {
      safeHttpUrl(params.src);
    } catch {
      event.preventDefault();
      return;
    }
    delete webPreferences.preload;
    webPreferences.nodeIntegration = false;
    webPreferences.contextIsolation = true;
    webPreferences.sandbox = true;
    webPreferences.webSecurity = true;
    webPreferences.allowRunningInsecureContent = false;
  });
  win.webContents.on("did-attach-webview", (_event, guest) => {
    guest.setWindowOpenHandler(({ url }) => {
      if (url.startsWith("blob:")) {
        guest.downloadURL(url);
        return { action: "deny" };
      }
      try {
        const safeUrl = safeHttpUrl(url);
        if (looksLikePdfUrl(safeUrl)) void shell.openExternal(safeUrl);
        else void shell.openExternal(safeUrl);
      } catch {
        void shell.openExternal(url);
      }
      return { action: "deny" };
    });
    guest.on("will-navigate", (event, url) => {
      if (url.startsWith("blob:")) {
        event.preventDefault();
        guest.downloadURL(url);
        return;
      }
      if (!looksLikePdfUrl(url)) return;
      event.preventDefault();
      void shell.openExternal(url);
    });
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isTrustedAccountAuthPopup(url)) {
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          width: 520,
          height: 720,
          minWidth: 420,
          minHeight: 560,
          title: "Вход · Studelyx",
          autoHideMenuBar: true,
          parent: win,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    if (url.startsWith("blob:")) {
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          width: 1100,
          height: 820,
          minWidth: 720,
          minHeight: 560,
          title: "PDF · Studelyx",
          autoHideMenuBar: true,
          parent: win,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    if (looksLikePdfUrl(url)) {
      void shell.openExternal(url);
      return { action: "deny" };
    }
    void shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (url.startsWith("blob:")) {
      event.preventDefault();
      win.webContents.downloadURL(url);
      return;
    }
    if (looksLikePdfUrl(url)) {
      event.preventDefault();
      void shell.openExternal(url);
      return;
    }

    // Prevent navigating away from localhost
    try {
      const address = localServer?.address();
      const port = address ? address.port : 0;
      const parsedUrl = new URL(url);
      const isLocalHost =
        (parsedUrl.hostname === "localhost" ||
          parsedUrl.hostname === "127.0.0.1") &&
        parsedUrl.port === String(port);

      if (!isLocalHost) {
        event.preventDefault();
        void shell.openExternal(url);
      }
    } catch {
      event.preventDefault();
      void shell.openExternal(url);
    }
  });
  win.on("closed", () => {
    if (mainWindow === win) mainWindow = undefined;
  });
  return win;
}

if (hasSingleInstanceLock)
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    if (process.platform === "win32") app.setAppUserModelId(isPreviewVariant ? "ua.studyflow.preview" : isLegacyVariant ? "ua.studyflow.legacy" : "ua.studyflow.app");
    // Do not replace the generic Electron taskbar menu during browser/dev testing.
    if(process.platform==='win32' && app.isPackaged)installTaskbarActions(app,process.execPath,writeStartupLog);
    await clearLegacyDesktopServiceWorkers();
    loadDownloadRecords();
    downloadLocation = createDownloadLocation({app, dialog, ipcMain, getWindow: () => mainWindow});
    lessonAutomation = createLessonAutomation({app, ipcMain, dialog, shell, powerMonitor, getWindow: () => mainWindow, getOrigin: () => localServer?.address()?.port ? `http://localhost:${localServer.address().port}` : undefined});
    loadTeamsConfig();
    loadTelegramConfig();
    configureDownloads(session.defaultSession);
    configureDownloads(session.fromPartition("persist:studyflow-catalog"));
    setupAutoUpdater();
    if (process.platform === "win32") desktopBackground = createDesktopBackground({
      electron: require("electron"), getWindow: () => mainWindow,
      startupName: isPreviewVariant ? 'ua.studyflow.preview' : isLegacyVariant ? 'ua.studyflow.legacy' : 'ua.studyflow.app',
      iconPath: path.join(distDirectory, "studelyx-logo.png"),
      updatesSupported: desktopUpdateCapability().available,
      checkForUpdates: checkDesktopUpdates, log: writeStartupLog,
    });
    localServer = createStaticServer();
    const storagePort = resolveStoragePort();
    localServer.once("error", (error) => {
      writeStartupLog("Не вдалося запустити локальний сервер", error.message);
      const win = new BrowserWindow({
        width: 720,
        height: 440,
        title: "Studelyx",
        backgroundColor: "#080c13",
        autoHideMenuBar: true,
      });
      mainWindow = win;
      void win.loadURL(
        fallbackHtml(
          "Studelyx не запустився",
          `Локальний порт ${storagePort} зайнятий або недоступний. ${error.message}`,
        ),
      );
    });
    localServer.listen(storagePort, "127.0.0.1", () => {
      const address = localServer.address();
      createWindow(address.port);
    });
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0 && localServer)
        createWindow(localServer.address().port);
    });
  });

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  desktopBackground?.prepareQuit();
  if (localServer) {
    try {
      localServer.closeAllConnections?.();
    } catch {}
    try {
      localServer.close();
    } catch {}
  }
});

app.on("will-quit", () => { lessonAutomation?.dispose(); desktopBackground?.dispose(); discordPresence.dispose(); });
