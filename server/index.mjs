import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { createServer } from 'node:http'
import { OAuth2Client } from 'google-auth-library'
import webpush from 'web-push'

const port = Number(process.env.PORT || process.env.STUDY8_PORT || 4178)
const root = resolve(import.meta.dirname, '..')
const dataDirectory = resolve(root, process.env.STUDY8_DATA_DIR || 'data')
const distDirectory = resolve(root, 'dist')
mkdirSync(dataDirectory, { recursive: true })

const cloudBucketName = String(process.env.STUDY8_GCS_BUCKET || '').trim()
let cloudBucket = null
const cloudFiles = ['study8.sqlite', 'server-secret', 'vapid.json']

if (cloudBucketName) {
  const { Storage } = await import('@google-cloud/storage')
  cloudBucket = new Storage().bucket(cloudBucketName)
  for (const name of cloudFiles) {
    try {
      await cloudBucket.file(`sync/${name}`).download({ destination: join(dataDirectory, name) })
      console.log(`Restored cloud data: ${name}`)
    } catch (error) {
      if (Number(error?.code) !== 404) throw error
    }
  }
}

const secretPath = join(dataDirectory, 'server-secret')
if (!existsSync(secretPath)) writeFileSync(secretPath, randomBytes(48).toString('base64url'), { mode: 0o600 })
const tokenSecret = readFileSync(secretPath, 'utf8').trim()
const googleClientId = String(process.env.STUDY8_GOOGLE_CLIENT_ID || '').trim()
const googleAuthClient = googleClientId ? new OAuth2Client(googleClientId) : null
const vapidPath = join(dataDirectory, 'vapid.json')
if (!existsSync(vapidPath)) writeFileSync(vapidPath, JSON.stringify(webpush.generateVAPIDKeys()), { mode: 0o600 })
const vapid = JSON.parse(readFileSync(vapidPath, 'utf8'))
webpush.setVapidDetails('mailto:study8@localhost.local', vapid.publicKey, vapid.privateKey)
const database = new DatabaseSync(join(dataDirectory, 'study8.sqlite'))
database.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    created_at TEXT NOT NULL,
    google_sub TEXT,
    auth_provider TEXT NOT NULL DEFAULT 'password'
  );
  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    snapshot_json TEXT NOT NULL,
    revision INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS profiles_account_idx ON profiles(account_id);
  CREATE TABLE IF NOT EXISTS profile_files (
    id TEXT NOT NULL,
    profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    size INTEGER NOT NULL,
    bytes BLOB NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (profile_id, id)
  );
  CREATE TABLE IF NOT EXISTS spaces (
    id TEXT PRIMARY KEY,
    owner_account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    invite_code TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS space_members (
    space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    joined_at TEXT NOT NULL,
    PRIMARY KEY (space_id, account_id)
  );
  CREATE INDEX IF NOT EXISTS space_members_account_idx ON space_members(account_id);
  CREATE TABLE IF NOT EXISTS news (
    id TEXT PRIMARY KEY,
    space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
    author_account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS news_space_created_idx ON news(space_id, created_at DESC);
  CREATE TABLE IF NOT EXISTS push_subscriptions (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL UNIQUE,
    subscription_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS push_subscriptions_account_idx ON push_subscriptions(account_id);
  CREATE TABLE IF NOT EXISTS devices (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    platform TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('trusted', 'pending', 'revoked')),
    created_at TEXT NOT NULL,
    approved_at TEXT,
    last_seen_at TEXT NOT NULL,
    revoked_at TEXT
  );
  CREATE INDEX IF NOT EXISTS devices_account_idx ON devices(account_id, status);
  CREATE TABLE IF NOT EXISTS device_pairings (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    code_hash TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('pending', 'approved', 'denied', 'expired')),
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    approved_at TEXT,
    approved_by_device_id TEXT
  );
  CREATE INDEX IF NOT EXISTS device_pairings_account_idx ON device_pairings(account_id, status, expires_at);
  CREATE TABLE IF NOT EXISTS google_nonces (
    nonce_hash TEXT PRIMARY KEY,
    device_id TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
`)

const accountColumns = new Set(database.prepare('PRAGMA table_info(accounts)').all().map((column) => column.name))
if (!accountColumns.has('google_sub')) database.exec('ALTER TABLE accounts ADD COLUMN google_sub TEXT')
if (!accountColumns.has('auth_provider')) database.exec("ALTER TABLE accounts ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'password'")
database.exec('CREATE UNIQUE INDEX IF NOT EXISTS accounts_google_sub_idx ON accounts(google_sub) WHERE google_sub IS NOT NULL')

async function persistCloudData() {
  if (!cloudBucket) return
  database.exec('PRAGMA wal_checkpoint(TRUNCATE)')
  for (const name of cloudFiles) {
    const path = join(dataDirectory, name)
    if (!existsSync(path)) continue
    await cloudBucket.upload(path, {
      destination: `sync/${name}`,
      resumable: false,
      metadata: { cacheControl: 'no-store' },
    })
  }
}

await persistCloudData()

const jsonHeaders = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }

function send(response, status, body, headers = {}) {
  response.writeHead(status, { ...jsonHeaders, ...headers })
  response.end(body === undefined ? '' : JSON.stringify(body))
}

async function readBody(request, limit = 2_000_000) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > limit) throw Object.assign(new Error('Payload too large'), { status: 413 })
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

async function readJson(request) {
  const bytes = await readBody(request)
  try { return JSON.parse(bytes.toString('utf8') || '{}') } catch { throw Object.assign(new Error('Invalid JSON'), { status: 400 }) }
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase()
}

function passwordDigest(password, salt) {
  return scryptSync(password, salt, 64).toString('base64url')
}

function createToken(accountId, deviceId, type = 'access', ttl = 1000 * 60 * 60 * 24 * 30) {
  const payload = Buffer.from(JSON.stringify({ sub: accountId, did: deviceId, typ: type, jti: randomUUID(), exp: Date.now() + ttl })).toString('base64url')
  const signature = createHmac('sha256', tokenSecret).update(payload).digest('base64url')
  return `${payload}.${signature}`
}

function tokenClaims(request, expectedType = 'access') {
  const value = request.headers.authorization
  const token = value?.startsWith('Bearer ') ? value.slice(7) : ''
  const [payload, signature] = token.split('.')
  if (!payload || !signature) throw Object.assign(new Error('Authentication required'), { status: 401 })
  const expected = createHmac('sha256', tokenSecret).update(payload).digest()
  let provided
  try { provided = Buffer.from(signature, 'base64url') } catch { throw Object.assign(new Error('Invalid session'), { status: 401 }) }
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) throw Object.assign(new Error('Invalid session'), { status: 401 })
  let claims
  try { claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) } catch { throw Object.assign(new Error('Invalid session'), { status: 401 }) }
  if (!claims.sub || Number(claims.exp) < Date.now()) throw Object.assign(new Error('Session expired'), { status: 401 })
  if ((claims.typ || 'access') !== expectedType) throw Object.assign(new Error('Invalid session type'), { status: 401 })
  return claims
}

function deviceIdHeader(request) {
  const value = String(request.headers['x-device-id'] || '').trim()
  return /^[a-zA-Z0-9._:-]{8,128}$/.test(value) ? value : ''
}

function deviceFromRequest(body, request) {
  const input = body?.device && typeof body.device === 'object' ? body.device : {}
  const id = String(input.id || deviceIdHeader(request)).trim()
  if (!/^[a-zA-Z0-9._:-]{8,128}$/.test(id)) throw Object.assign(new Error('Не удалось определить это устройство'), { status: 400 })
  return {
    id,
    name: String(input.name || 'Новое устройство').trim().slice(0, 80) || 'Новое устройство',
    platform: String(input.platform || 'unknown').trim().slice(0, 40) || 'unknown',
  }
}

function publicAccount(account) {
  return { id: account.id, email: account.email, name: account.name, createdAt: account.createdAt }
}

function deviceOwner(deviceId) {
  return database.prepare('SELECT account_id AS accountId FROM devices WHERE id = ?').get(deviceId)
}

function upsertDevice(accountId, device, status, now = new Date().toISOString()) {
  const owner = deviceOwner(device.id)
  if (owner && owner.accountId !== accountId) throw Object.assign(new Error('Идентификатор устройства уже используется'), { status: 409 })
  database.prepare(`INSERT INTO devices (id, account_id, name, platform, status, created_at, approved_at, last_seen_at, revoked_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name, platform=excluded.platform, status=excluded.status,
      approved_at=CASE WHEN excluded.status='trusted' THEN excluded.approved_at ELSE devices.approved_at END,
      last_seen_at=excluded.last_seen_at, revoked_at=NULL`).run(device.id, accountId, device.name, device.platform, status, now, status === 'trusted' ? now : null, now)
}

function pairingCodeHash(code) {
  return createHmac('sha256', tokenSecret).update(`pairing:${code}`).digest('base64url')
}

function googleNonceHash(nonce) {
  return createHmac('sha256', tokenSecret).update(`google:${nonce}`).digest('base64url')
}

function expirePairings() {
  database.prepare("UPDATE device_pairings SET status='expired' WHERE status='pending' AND expires_at <= ?").run(new Date().toISOString())
}

function createPairing(account, device) {
  const now = new Date()
  const createdAt = now.toISOString()
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString()
  const pairingId = randomUUID()
  const code = String(randomBytes(4).readUInt32BE(0) % 1_000_000).padStart(6, '0')
  database.exec('BEGIN')
  try {
    upsertDevice(account.id, device, 'pending', createdAt)
    database.prepare("UPDATE device_pairings SET status='expired' WHERE account_id=? AND device_id=? AND status='pending'").run(account.id, device.id)
    database.prepare(`INSERT INTO device_pairings (id, account_id, device_id, code_hash, status, created_at, expires_at)
      VALUES (?, ?, ?, ?, 'pending', ?, ?)`).run(pairingId, account.id, device.id, pairingCodeHash(code), createdAt, expiresAt)
    database.exec('COMMIT')
  } catch (error) { database.exec('ROLLBACK'); throw error }
  return {
    pairingRequired: true,
    pendingToken: createToken(account.id, device.id, 'pairing', 10 * 60 * 1000),
    pairing: { id: pairingId, code, expiresAt, device },
    account: publicAccount(account),
  }
}

function completeSignIn(account, device) {
  const trusted = database.prepare("SELECT id FROM devices WHERE id=? AND account_id=? AND status='trusted'").get(device.id, account.id)
  if (trusted) {
    upsertDevice(account.id, device, 'trusted')
    return { pairingRequired: false, token: createToken(account.id, device.id), account: publicAccount(account) }
  }
  const trustedCount = Number(database.prepare("SELECT COUNT(*) AS count FROM devices WHERE account_id=? AND status='trusted'").get(account.id).count)
  if (trustedCount === 0) {
    upsertDevice(account.id, device, 'trusted')
    return { pairingRequired: false, token: createToken(account.id, device.id), account: publicAccount(account) }
  }
  return createPairing(account, device)
}

function authenticate(request) {
  const claims = tokenClaims(request)
  const account = database.prepare('SELECT id, email, name, created_at AS createdAt FROM accounts WHERE id = ?').get(claims.sub)
  if (!account) throw Object.assign(new Error('Account not found'), { status: 401 })
  const requestedDeviceId = claims.did || deviceIdHeader(request)
  if (!requestedDeviceId) throw Object.assign(new Error('Устройство не указано'), { status: 401 })
  let device = database.prepare("SELECT id, status FROM devices WHERE id=? AND account_id=?").get(requestedDeviceId, account.id)
  if (!device && !claims.did) {
    const trustedCount = Number(database.prepare("SELECT COUNT(*) AS count FROM devices WHERE account_id=? AND status='trusted'").get(account.id).count)
    if (trustedCount === 0) {
      upsertDevice(account.id, { id: requestedDeviceId, name: 'Ранее подключённое устройство', platform: 'legacy' }, 'trusted')
      device = { id: requestedDeviceId, status: 'trusted' }
    }
  }
  if (!device || device.status !== 'trusted') throw Object.assign(new Error('Это устройство ожидает подтверждения или было отключено'), { status: 401, code: 'device-not-trusted' })
  database.prepare('UPDATE devices SET last_seen_at=? WHERE id=?').run(new Date().toISOString(), requestedDeviceId)
  return { ...account, deviceId: requestedDeviceId }
}

function ownedProfile(profileId, accountId) {
  const profile = database.prepare('SELECT id, account_id AS accountId, name, snapshot_json AS snapshotJson, revision, updated_at AS updatedAt FROM profiles WHERE id = ?').get(profileId)
  if (!profile || profile.accountId !== accountId) throw Object.assign(new Error('Profile not found'), { status: 404 })
  return profile
}

function membership(spaceId, accountId) {
  const member = database.prepare(`SELECT m.role, s.name, s.type, s.invite_code AS inviteCode, s.owner_account_id AS ownerAccountId, s.created_at AS createdAt
    FROM space_members m JOIN spaces s ON s.id = m.space_id WHERE m.space_id = ? AND m.account_id = ?`).get(spaceId, accountId)
  if (!member) throw Object.assign(new Error('Группа не найдена'), { status: 404 })
  return member
}

function inviteCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let index = 0; index < 8; index += 1) code += alphabet[randomBytes(1)[0] % alphabet.length]
  return code
}

async function sendSpacePush(spaceId, authorAccountId, payload) {
  const subscriptions = database.prepare(`SELECT p.id, p.subscription_json AS subscriptionJson FROM push_subscriptions p
    JOIN space_members m ON m.account_id = p.account_id WHERE m.space_id = ? AND p.account_id != ?`).all(spaceId, authorAccountId)
  await Promise.allSettled(subscriptions.map(async (row) => {
    try { await webpush.sendNotification(JSON.parse(row.subscriptionJson), JSON.stringify(payload), { TTL: 60 * 60 * 12, urgency: 'high' }) }
    catch (error) {
      if (error?.statusCode === 404 || error?.statusCode === 410) database.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(row.id)
      else console.error('Push delivery failed:', error?.statusCode || error?.message)
    }
  }))
}

function safeHeader(value, fallback) {
  const decoded = value ? decodeURIComponent(String(value)) : fallback
  return decoded.replace(/[\r\n]/g, '').slice(0, 240)
}

const catalogHosts = ['pidruchnyk.com.ua', 'shkola.in.ua', 'znayshov.com', 'publishing.linguist.ua']

function allowedCatalogUrl(value) {
  let target
  try { target = new URL(String(value || '')) } catch { throw Object.assign(new Error('Некорректная ссылка каталога'), { status: 400 }) }
  if (target.protocol !== 'https:' || target.username || target.password || !catalogHosts.some((host) => target.hostname === host || target.hostname.endsWith(`.${host}`))) {
    throw Object.assign(new Error('Этот сайт не добавлен в каталоги Studelyx'), { status: 403 })
  }
  return target
}

async function fetchCatalogResource(value) {
  let target = allowedCatalogUrl(value)
  for (let redirects = 0; redirects < 6; redirects += 1) {
    const upstream = await fetch(target, {
      redirect: 'manual',
      signal: AbortSignal.timeout(20_000),
      headers: { 'user-agent': 'Studelyx Catalog Reader/1.0', accept: 'text/html,application/pdf;q=0.9,*/*;q=0.6', 'accept-language': 'uk,ru;q=0.9,en;q=0.7' },
    })
    if (upstream.status < 300 || upstream.status >= 400 || !upstream.headers.get('location')) return { upstream, target }
    target = allowedCatalogUrl(new URL(upstream.headers.get('location'), target).href)
  }
  throw Object.assign(new Error('Слишком много перенаправлений'), { status: 502 })
}

async function limitedRemoteBody(upstream, limit) {
  const declared = Number(upstream.headers.get('content-length')) || 0
  if (declared > limit) throw Object.assign(new Error('Файл слишком большой'), { status: 413 })
  const chunks = []
  let size = 0
  if (upstream.body) for await (const chunk of upstream.body) {
    size += chunk.byteLength
    if (size > limit) throw Object.assign(new Error('Файл слишком большой'), { status: 413 })
    chunks.push(Buffer.from(chunk))
  }
  return Buffer.concat(chunks)
}

function catalogErrorPage(response, status, title, detail) {
  const safeTitle = String(title).replace(/[<>&]/g, '')
  const safeDetail = String(detail).replace(/[<>&]/g, '')
  response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
  response.end(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f7fa;color:#222;font:16px system-ui}.box{max-width:520px;padding:32px;text-align:center}.icon{display:inline-grid;width:54px;height:54px;place-items:center;border-radius:16px;background:#e7edff;color:#356be8;font-size:24px}h1{font-size:20px}p{color:#667085;line-height:1.6}</style><div class="box"><span class="icon">↻</span><h1>${safeTitle}</h1><p>${safeDetail}</p></div></html>`)
}

function decodeHtmlAttribute(value) {
  return String(value || '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_match, value) => String.fromCodePoint(Number.parseInt(value, 16)))
    .replace(/&#(\d+);/g, (_match, value) => String.fromCodePoint(Number(value)))
}

function absoluteCssUrls(source, stylesheetUrl) {
  return source.replace(/url\(\s*(['"]?)([^)'"\s][^)]*?)\1\s*\)/gi, (match, quote, rawValue) => {
    const value = decodeHtmlAttribute(rawValue.trim())
    if (/^(?:data:|blob:|#)/i.test(value)) return match
    try {
      const absolute = new URL(value, stylesheetUrl).href.replace(/"/g, '%22')
      return `url(${quote || '"'}${absolute}${quote || '"'})`
    } catch { return match }
  })
}

async function inlineCatalogStyles(source, pageUrl) {
  const links = [...source.matchAll(/<link\b[^>]*\brel\s*=\s*(?:["'][^"']*stylesheet[^"']*["']|stylesheet)[^>]*>/gi)]
  let output = source
  for (const match of links) {
    const tag = match[0]
    const hrefMatch = tag.match(/\bhref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i)
    const href = decodeHtmlAttribute(hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? '')
    if (!href) continue
    try {
      const requested = new URL(href, pageUrl)
      const { upstream, target } = await fetchCatalogResource(requested.href)
      if (!upstream.ok || !(upstream.headers.get('content-type') || '').includes('text/css')) continue
      const bytes = await limitedRemoteBody(upstream, 1_500_000)
      const css = absoluteCssUrls(bytes.toString('utf8'), target).replace(/<\/style/gi, '<\\/style')
      output = output.replace(tag, `<style data-studyflow-stylesheet="${target.href.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">${css}</style>`)
    } catch { /* The page still opens with its base styles if a remote stylesheet is unavailable. */ }
  }
  return output
}

async function readerHtml(source, pageUrl) {
  const config = JSON.stringify({ url: pageUrl.href, hosts: catalogHosts }).replace(/</g, '\\u003c')
  const bridge = `<base href="${pageUrl.href.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"><style>
    [id*="advert" i],[class*="advert" i],[id^="ad-" i],[class~="ads" i],[class*="banner-ad" i],[class*="google-auto" i],
    [class*="popup" i],[id*="popup" i],[class*="cookie" i],[id*="cookie" i],iframe,object,embed,ins.adsbygoogle{display:none!important}
    html{scroll-behavior:smooth}body{overflow-x:hidden!important}img{max-width:100%;height:auto}
  </style><script>(()=>{const cfg=${config};const emit=(type,url)=>parent.postMessage({type,url},'*');const allowed=(url)=>cfg.hosts.some(host=>url.hostname===host||url.hostname.endsWith('.'+host));
    document.addEventListener('click',event=>{const anchor=event.target.closest&&event.target.closest('a[href]');if(!anchor)return;let target;try{target=new URL(anchor.href,document.baseURI)}catch{return}if(!/^https?:$/.test(target.protocol))return;event.preventDefault();emit(allowed(target)?'study8:catalog-navigate':'study8:catalog-external',target.href)});
    document.addEventListener('submit',event=>{const form=event.target;if(!(form instanceof HTMLFormElement))return;event.preventDefault();if((form.method||'get').toLowerCase()!=='get')return;const target=new URL(form.action||cfg.url,document.baseURI);for(const [key,value] of new FormData(form))target.searchParams.set(key,String(value));emit(allowed(target)?'study8:catalog-navigate':'study8:catalog-external',target.href)});
    emit('study8:catalog-ready',cfg.url);
  })()</script>`
  let cleaned = (await inlineCatalogStyles(source, pageUrl))
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<script\b[^>]*\/>/gi, '')
    .replace(/<(?:iframe|object)\b[^>]*>[\s\S]*?<\/(?:iframe|object)\s*>/gi, '')
    .replace(/<embed\b[^>]*>/gi, '')
    .replace(/<meta\b[^>]*http-equiv[^>]*>/gi, '')
    .replace(/<base\b[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[\s\S]*?\2/gi, '$1="#"')
  if (/<\/head\s*>/i.test(cleaned)) cleaned = cleaned.replace(/<\/head\s*>/i, `${bridge}</head>`)
  else cleaned = `${bridge}${cleaned}`
  return cleaned
}

async function serveCatalogPage(response, value) {
  try {
    const { upstream, target } = await fetchCatalogResource(value)
    if (!upstream.ok) return catalogErrorPage(response, 502, 'Источник временно недоступен', `Сайт вернул ошибку ${upstream.status}. Попробуйте обновить страницу позже.`)
    const contentType = upstream.headers.get('content-type') || ''
    if (!contentType.includes('text/html')) return catalogErrorPage(response, 415, 'Это не страница каталога', 'Вернитесь назад или используйте кнопку «Использовать эту ссылку» в Studelyx.')
    const bytes = await limitedRemoteBody(upstream, 5_000_000)
    const html = await readerHtml(bytes.toString('utf8'), target)
    response.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'private, max-age=300',
      'content-security-policy': "default-src https: data: blob:; script-src 'unsafe-inline'; style-src 'unsafe-inline' https:; img-src https: data: blob:; font-src https: data:; media-src https: blob:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri https:; frame-ancestors 'self'",
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
    })
    response.end(html)
  } catch (error) {
    console.error('Catalog reader failed:', error)
    const status = Number(error?.status) || 502
    catalogErrorPage(response, status, 'Не удалось открыть каталог', status === 403 ? error.message : 'Проверьте интернет и попробуйте обновить страницу.')
  }
}

async function serveCatalogFile(response, value, download = false) {
  const requested = allowedCatalogUrl(value)
  if (requested.hostname === 'publishing.linguist.ua' || requested.hostname.endsWith('.publishing.linguist.ua')) {
    return send(response, 403, { error: 'Для этого издателя офлайн-загрузка отключена согласно условиям источника' })
  }
  const { upstream, target } = await fetchCatalogResource(requested.href)
  if (!upstream.ok) return send(response, 502, { error: `Источник вернул HTTP ${upstream.status}` })
  const bytes = await limitedRemoteBody(upstream, 120_000_000)
  const contentType = upstream.headers.get('content-type') || ''
  if (!contentType.includes('application/pdf') && bytes.subarray(0, 5).toString() !== '%PDF-') return send(response, 415, { error: 'По этой ссылке нет PDF-файла' })
  const name = decodeURIComponent(target.pathname.split('/').pop() || 'textbook.pdf').replace(/[\r\n"]/g, '').slice(0, 180)
  response.writeHead(200, { 'content-type': 'application/pdf', 'content-length': bytes.length, 'content-disposition': `${download ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(name.endsWith('.pdf') ? name : `${name}.pdf`)}`, 'cache-control': 'private, max-age=3600' })
  response.end(bytes)
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json',
}

async function handleApi(request, response, url) {
  if (request.method === 'GET' && url.pathname === '/api/health') return send(response, 200, { ok: true, service: 'Studelyx Sync', time: new Date().toISOString() })
  if (request.method === 'GET' && url.pathname === '/api/catalog/page') return serveCatalogPage(response, url.searchParams.get('url'))
  if (request.method === 'GET' && url.pathname === '/api/catalog/file') return serveCatalogFile(response, url.searchParams.get('url'), url.searchParams.get('download') === '1')
  if (request.method === 'GET' && url.pathname === '/api/auth/google/config') return send(response, 200, { enabled: Boolean(googleClientId), clientId: googleClientId || undefined })
  if (request.method === 'POST' && url.pathname === '/api/auth/google/nonce') {
    if (!googleAuthClient) return send(response, 503, { error: 'Google-вход ещё не настроен на сервере', code: 'google-not-configured', setupRequired: true })
    const body = await readJson(request)
    const device = deviceFromRequest(body, request)
    const nonce = randomBytes(32).toString('base64url')
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString()
    database.prepare('DELETE FROM google_nonces WHERE expires_at<=? OR device_id=?').run(new Date().toISOString(), device.id)
    database.prepare('INSERT INTO google_nonces (nonce_hash, device_id, expires_at) VALUES (?, ?, ?)').run(googleNonceHash(nonce), device.id, expiresAt)
    return send(response, 201, { nonce, expiresAt })
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/register') {
    const body = await readJson(request)
    const device = deviceFromRequest(body, request)
    const email = normalizeEmail(body.email)
    const name = String(body.name || '').trim().slice(0, 80)
    const password = String(body.password || '')
    if (!/^\S+@\S+\.\S+$/.test(email) || name.length < 2 || password.length < 8) return send(response, 400, { error: 'Введите имя, электронную почту и пароль минимум из 8 символов' })
    if (database.prepare('SELECT id FROM accounts WHERE email = ?').get(email)) return send(response, 409, { error: 'Аккаунт с такой почтой уже существует' })
    const id = randomUUID()
    const salt = randomBytes(18).toString('base64url')
    const createdAt = new Date().toISOString()
    database.exec('BEGIN')
    try {
      database.prepare('INSERT INTO accounts (id, email, name, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, email, name, passwordDigest(password, salt), salt, createdAt)
      upsertDevice(id, device, 'trusted', createdAt)
      database.exec('COMMIT')
    } catch (error) { database.exec('ROLLBACK'); throw error }
    return send(response, 201, { pairingRequired: false, token: createToken(id, device.id), account: { id, email, name, createdAt } })
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/login') {
    const body = await readJson(request)
    const device = deviceFromRequest(body, request)
    const email = normalizeEmail(body.email)
    const password = String(body.password || '')
    const account = database.prepare('SELECT id, email, name, password_hash AS passwordHash, password_salt AS passwordSalt, created_at AS createdAt FROM accounts WHERE email = ?').get(email)
    if (!account) return send(response, 401, { error: 'Неверная почта или пароль' })
    const expected = Buffer.from(account.passwordHash, 'base64url')
    const actual = Buffer.from(passwordDigest(password, account.passwordSalt), 'base64url')
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return send(response, 401, { error: 'Неверная почта или пароль' })
    const result = completeSignIn(account, device)
    return send(response, result.pairingRequired ? 202 : 200, result)
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/google') {
    if (!googleAuthClient) return send(response, 503, { error: 'Google-вход ещё не настроен на сервере', code: 'google-not-configured', setupRequired: true })
    const body = await readJson(request)
    const device = deviceFromRequest(body, request)
    const idToken = String(body.idToken || '')
    if (!idToken) return send(response, 400, { error: 'Google не вернул токен входа' })
    let payload
    try {
      const ticket = await googleAuthClient.verifyIdToken({ idToken, audience: googleClientId })
      payload = ticket.getPayload()
    } catch {
      return send(response, 401, { error: 'Не удалось проверить Google-аккаунт' })
    }
    const email = normalizeEmail(payload?.email)
    const googleSub = String(payload?.sub || '')
    const name = String(payload?.name || email.split('@')[0] || 'Studelyx').trim().slice(0, 80)
    const nonce = String(payload?.nonce || '')
    const validNonce = nonce && database.prepare('SELECT nonce_hash AS nonceHash FROM google_nonces WHERE nonce_hash=? AND device_id=? AND expires_at>?').get(googleNonceHash(nonce), device.id, new Date().toISOString())
    if (!validNonce) return send(response, 401, { error: 'Запрос Google-входа устарел. Попробуйте ещё раз.' })
    database.prepare('DELETE FROM google_nonces WHERE nonce_hash=?').run(validNonce.nonceHash)
    if (!googleSub || !email || payload?.email_verified !== true) return send(response, 401, { error: 'Google-аккаунт не подтвердил электронную почту' })
    let account = database.prepare('SELECT id, email, name, created_at AS createdAt FROM accounts WHERE google_sub=?').get(googleSub)
    if (!account) {
      const emailAccount = database.prepare('SELECT id, email, name, created_at AS createdAt FROM accounts WHERE email=?').get(email)
      const googleIsAuthoritative = email.endsWith('@gmail.com') || Boolean(payload?.hd)
      if (emailAccount && !googleIsAuthoritative) return send(response, 409, { error: 'Для этой почты уже есть аккаунт Studelyx. Сначала войдите по паролю; автоматическое связывание недоступно.' })
      account = emailAccount
    }
    if (!account) {
      const id = randomUUID(); const salt = randomBytes(18).toString('base64url'); const createdAt = new Date().toISOString()
      const unusablePassword = randomBytes(64).toString('base64url')
      database.prepare(`INSERT INTO accounts (id, email, name, password_hash, password_salt, created_at, google_sub, auth_provider)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'google')`).run(id, email, name, passwordDigest(unusablePassword, salt), salt, createdAt, googleSub)
      account = { id, email, name, createdAt }
    } else {
      database.prepare("UPDATE accounts SET google_sub=?, auth_provider=CASE WHEN auth_provider='password' THEN 'password,google' ELSE auth_provider END WHERE id=?").run(googleSub, account.id)
    }
    const result = completeSignIn(account, device)
    return send(response, result.pairingRequired ? 202 : 200, result)
  }

  const pairingStatusMatch = url.pathname.match(/^\/api\/auth\/pairings\/([^/]+)\/status$/)
  if (request.method === 'GET' && pairingStatusMatch) {
    const claims = tokenClaims(request, 'pairing')
    expirePairings()
    const pairing = database.prepare(`SELECT p.id, p.status, p.expires_at AS expiresAt, p.device_id AS deviceId,
      a.id AS accountId, a.email, a.name, a.created_at AS createdAt
      FROM device_pairings p JOIN accounts a ON a.id=p.account_id WHERE p.id=? AND p.account_id=? AND p.device_id=?`).get(decodeURIComponent(pairingStatusMatch[1]), claims.sub, claims.did)
    if (!pairing) return send(response, 404, { error: 'Запрос подключения не найден' })
    if (pairing.status === 'approved') return send(response, 200, {
      status: 'approved', pairingRequired: false, token: createToken(pairing.accountId, pairing.deviceId),
      account: { id: pairing.accountId, email: pairing.email, name: pairing.name, createdAt: pairing.createdAt },
    })
    return send(response, 200, { status: pairing.status, expiresAt: pairing.expiresAt })
  }

  const account = authenticate(request)
  if (request.method === 'GET' && url.pathname === '/api/me') return send(response, 200, { account: publicAccount(account), deviceId: account.deviceId })

  if (request.method === 'GET' && url.pathname === '/api/devices') {
    expirePairings()
    const devices = database.prepare(`SELECT id, name, platform, status, created_at AS createdAt, approved_at AS approvedAt,
      last_seen_at AS lastSeenAt FROM devices WHERE account_id=? ORDER BY CASE status WHEN 'trusted' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END, last_seen_at DESC`).all(account.id)
    const pairings = database.prepare(`SELECT p.id, p.device_id AS deviceId, p.created_at AS createdAt, p.expires_at AS expiresAt,
      d.name AS deviceName, d.platform FROM device_pairings p JOIN devices d ON d.id=p.device_id
      WHERE p.account_id=? AND p.status='pending' ORDER BY p.created_at DESC`).all(account.id)
    return send(response, 200, { devices, pairings, currentDeviceId: account.deviceId })
  }

  if (request.method === 'POST' && url.pathname === '/api/devices/pairings/approve') {
    const body = await readJson(request)
    const code = String(body.code || '').replace(/\D/g, '')
    if (!/^\d{6}$/.test(code)) return send(response, 400, { error: 'Введите шестизначный код с нового устройства' })
    expirePairings()
    const pairing = database.prepare(`SELECT p.id, p.device_id AS deviceId, d.name, d.platform FROM device_pairings p
      JOIN devices d ON d.id=p.device_id WHERE p.account_id=? AND p.code_hash=? AND p.status='pending' AND p.expires_at>?`).get(account.id, pairingCodeHash(code), new Date().toISOString())
    if (!pairing) return send(response, 404, { error: 'Код не найден или уже истёк' })
    const now = new Date().toISOString()
    database.exec('BEGIN')
    try {
      database.prepare("UPDATE device_pairings SET status='approved', approved_at=?, approved_by_device_id=? WHERE id=?").run(now, account.deviceId, pairing.id)
      database.prepare("UPDATE devices SET status='trusted', approved_at=?, last_seen_at=?, revoked_at=NULL WHERE id=? AND account_id=?").run(now, now, pairing.deviceId, account.id)
      database.exec('COMMIT')
    } catch (error) { database.exec('ROLLBACK'); throw error }
    return send(response, 200, { ok: true, device: { id: pairing.deviceId, name: pairing.name, platform: pairing.platform, status: 'trusted' } })
  }

  const pairingActionMatch = url.pathname.match(/^\/api\/devices\/pairings\/([^/]+)\/(deny)$/)
  if (request.method === 'POST' && pairingActionMatch) {
    const id = decodeURIComponent(pairingActionMatch[1])
    const pairing = database.prepare("SELECT device_id AS deviceId FROM device_pairings WHERE id=? AND account_id=? AND status='pending'").get(id, account.id)
    if (!pairing) return send(response, 404, { error: 'Запрос подключения не найден' })
    database.exec('BEGIN')
    try {
      database.prepare("UPDATE device_pairings SET status='denied' WHERE id=?").run(id)
      database.prepare("UPDATE devices SET status='revoked', revoked_at=? WHERE id=? AND account_id=?").run(new Date().toISOString(), pairing.deviceId, account.id)
      database.exec('COMMIT')
    } catch (error) { database.exec('ROLLBACK'); throw error }
    return send(response, 200, { ok: true })
  }

  const deviceMatch = url.pathname.match(/^\/api\/devices\/([^/]+)$/)
  if (request.method === 'DELETE' && deviceMatch) {
    const deviceId = decodeURIComponent(deviceMatch[1])
    if (deviceId === account.deviceId) return send(response, 400, { error: 'Нельзя отключить устройство, которым вы сейчас пользуетесь' })
    const device = database.prepare('SELECT id, status FROM devices WHERE id=? AND account_id=?').get(deviceId, account.id)
    if (!device) return send(response, 404, { error: 'Устройство не найдено' })
    const trustedCount = Number(database.prepare("SELECT COUNT(*) AS count FROM devices WHERE account_id=? AND status='trusted'").get(account.id).count)
    if (device.status === 'trusted' && trustedCount <= 1) return send(response, 400, { error: 'Нельзя отключить последнее доверенное устройство' })
    database.prepare("UPDATE devices SET status='revoked', revoked_at=? WHERE id=? AND account_id=?").run(new Date().toISOString(), deviceId, account.id)
    return send(response, 200, { ok: true })
  }

  if (request.method === 'GET' && url.pathname === '/api/push/public-key') return send(response, 200, { publicKey: vapid.publicKey })
  if (request.method === 'POST' && url.pathname === '/api/push/subscribe') {
    const body = await readJson(request)
    const subscription = body.subscription
    const endpoint = String(subscription?.endpoint || '')
    if (!endpoint.startsWith('https://') || !subscription?.keys?.p256dh || !subscription?.keys?.auth) return send(response, 400, { error: 'Некорректная push-подписка' })
    const id = randomUUID(); const createdAt = new Date().toISOString(); const subscriptionJson = JSON.stringify(subscription)
    database.prepare(`INSERT INTO push_subscriptions (id, account_id, endpoint, subscription_json, created_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(endpoint) DO UPDATE SET account_id=excluded.account_id, subscription_json=excluded.subscription_json, created_at=excluded.created_at`).run(id, account.id, endpoint, subscriptionJson, createdAt)
    return send(response, 200, { ok: true })
  }

  if (request.method === 'GET' && url.pathname === '/api/profiles') {
    const profiles = database.prepare('SELECT id, name, revision, updated_at AS updatedAt FROM profiles WHERE account_id = ? ORDER BY updated_at DESC').all(account.id)
    return send(response, 200, { profiles })
  }

  if (request.method === 'GET' && url.pathname === '/api/spaces') {
    const spaces = database.prepare(`SELECT s.id, s.name, s.type, m.role, s.invite_code AS inviteCode, s.created_at AS createdAt,
      (SELECT COUNT(*) FROM space_members count_members WHERE count_members.space_id = s.id) AS memberCount
      FROM space_members m JOIN spaces s ON s.id = m.space_id WHERE m.account_id = ? ORDER BY s.created_at DESC`).all(account.id)
      .map((space) => ({ ...space, inviteCode: space.role === 'owner' ? space.inviteCode : undefined }))
    return send(response, 200, { spaces })
  }

  if (request.method === 'POST' && url.pathname === '/api/spaces') {
    const body = await readJson(request)
    const name = String(body.name || '').trim().slice(0, 80)
    const type = body.type === 'family' ? 'family' : 'class'
    if (name.length < 2) return send(response, 400, { error: 'Введите название группы' })
    const id = randomUUID(); const code = inviteCode(); const createdAt = new Date().toISOString()
    database.exec('BEGIN')
    try {
      database.prepare('INSERT INTO spaces (id, owner_account_id, name, type, invite_code, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, account.id, name, type, code, createdAt)
      database.prepare('INSERT INTO space_members (space_id, account_id, role, joined_at) VALUES (?, ?, ?, ?)').run(id, account.id, 'owner', createdAt)
      database.exec('COMMIT')
    } catch (error) { database.exec('ROLLBACK'); throw error }
    return send(response, 201, { space: { id, name, type, role: 'owner', inviteCode: code, memberCount: 1, createdAt } })
  }

  if (request.method === 'POST' && url.pathname === '/api/spaces/join') {
    const body = await readJson(request)
    const code = String(body.code || '').trim().toUpperCase()
    const space = database.prepare('SELECT id, name, type, created_at AS createdAt FROM spaces WHERE invite_code = ?').get(code)
    if (!space) return send(response, 404, { error: 'Группа с таким кодом не найдена' })
    database.prepare('INSERT OR IGNORE INTO space_members (space_id, account_id, role, joined_at) VALUES (?, ?, ?, ?)').run(space.id, account.id, 'student', new Date().toISOString())
    const memberCount = database.prepare('SELECT COUNT(*) AS count FROM space_members WHERE space_id = ?').get(space.id).count
    return send(response, 200, { space: { ...space, role: 'student', memberCount } })
  }

  const newsMatch = url.pathname.match(/^\/api\/spaces\/([^/]+)\/news$/)
  if (newsMatch && request.method === 'GET') {
    const spaceId = decodeURIComponent(newsMatch[1]); membership(spaceId, account.id)
    const after = url.searchParams.get('after') || ''
    const items = database.prepare(`SELECT n.id, n.space_id AS spaceId, n.type, n.title, n.body, n.payload_json AS payloadJson, n.created_at AS createdAt,
      a.name AS authorName FROM news n JOIN accounts a ON a.id = n.author_account_id WHERE n.space_id = ? AND n.created_at > ? ORDER BY n.created_at DESC LIMIT 200`).all(spaceId, after)
      .map((item) => ({ ...item, payload: JSON.parse(item.payloadJson), payloadJson: undefined }))
    return send(response, 200, { items })
  }

  if (newsMatch && request.method === 'POST') {
    const spaceId = decodeURIComponent(newsMatch[1]); const member = membership(spaceId, account.id)
    if (!['owner', 'teacher'].includes(member.role)) return send(response, 403, { error: 'Публиковать новости может владелец или учитель' })
    const body = await readJson(request)
    const title = String(body.title || '').trim().slice(0, 160)
    const text = String(body.body || '').trim().slice(0, 6000)
    const type = ['announcement', 'lesson-change', 'bell-change', 'homework'].includes(body.type) ? body.type : 'announcement'
    if (!title || !text) return send(response, 400, { error: 'Заполните заголовок и текст новости' })
    const id = randomUUID(); const createdAt = new Date().toISOString(); const payload = body.payload && typeof body.payload === 'object' ? body.payload : {}
    database.prepare('INSERT INTO news (id, space_id, author_account_id, type, title, body, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(id, spaceId, account.id, type, title, text, JSON.stringify(payload), createdAt)
    await sendSpacePush(spaceId, account.id, { title, body: `${member.name} · ${text.slice(0, 180)}`, tag: `study8-news-${id}`, url: '/#/news', type: 'news' })
    return send(response, 201, { item: { id, spaceId, type, title, body: text, payload, authorName: account.name, createdAt } })
  }

  const membersMatch = url.pathname.match(/^\/api\/spaces\/([^/]+)\/members$/)
  if (membersMatch && request.method === 'GET') {
    const spaceId = decodeURIComponent(membersMatch[1]); membership(spaceId, account.id)
    const members = database.prepare(`SELECT a.id AS accountId, a.name, a.email, m.role, m.joined_at AS joinedAt
      FROM space_members m JOIN accounts a ON a.id = m.account_id WHERE m.space_id = ? ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'teacher' THEN 1 ELSE 2 END, a.name`).all(spaceId)
    return send(response, 200, { members })
  }

  const roleMatch = url.pathname.match(/^\/api\/spaces\/([^/]+)\/members\/([^/]+)$/)
  if (roleMatch && request.method === 'PUT') {
    const spaceId = decodeURIComponent(roleMatch[1]); const targetAccountId = decodeURIComponent(roleMatch[2]); const member = membership(spaceId, account.id)
    if (member.role !== 'owner') return send(response, 403, { error: 'Только владелец может менять роли' })
    const body = await readJson(request); const role = body.role === 'teacher' ? 'teacher' : 'student'
    database.prepare("UPDATE space_members SET role = ? WHERE space_id = ? AND account_id = ? AND role != 'owner'").run(role, spaceId, targetAccountId)
    return send(response, 200, { ok: true })
  }

  const profileMatch = url.pathname.match(/^\/api\/profiles\/([^/]+)$/)
  if (profileMatch && request.method === 'GET') {
    const profile = ownedProfile(decodeURIComponent(profileMatch[1]), account.id)
    return send(response, 200, { profile: { id: profile.id, name: profile.name, revision: profile.revision, updatedAt: profile.updatedAt, snapshot: JSON.parse(profile.snapshotJson) } })
  }
  if (profileMatch && request.method === 'PUT') {
    const profileId = decodeURIComponent(profileMatch[1])
    const body = await readJson(request)
    const current = database.prepare('SELECT account_id AS accountId, revision FROM profiles WHERE id = ?').get(profileId)
    if (current && current.accountId !== account.id) return send(response, 403, { error: 'Этот профиль принадлежит другому аккаунту' })
    if (current && !body.force && Number(body.baseRevision) !== Number(current.revision)) return send(response, 409, { error: 'Профиль был изменён на другом устройстве', revision: current.revision })
    const snapshotJson = JSON.stringify(body.snapshot ?? {})
    if (Buffer.byteLength(snapshotJson) > 1_500_000) return send(response, 413, { error: 'Профиль слишком большой для синхронизации' })
    const revision = current ? Number(current.revision) + 1 : 1
    const updatedAt = new Date().toISOString()
    if (current) database.prepare('UPDATE profiles SET name = ?, snapshot_json = ?, revision = ?, updated_at = ? WHERE id = ?').run(String(body.name || 'Studelyx').slice(0, 80), snapshotJson, revision, updatedAt, profileId)
    else database.prepare('INSERT INTO profiles (id, account_id, name, snapshot_json, revision, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(profileId, account.id, String(body.name || 'Studelyx').slice(0, 80), snapshotJson, revision, updatedAt)
    return send(response, 200, { profile: { id: profileId, revision, updatedAt } })
  }

  const fileMatch = url.pathname.match(/^\/api\/profiles\/([^/]+)\/files\/([^/]+)$/)
  if (fileMatch) {
    const profileId = decodeURIComponent(fileMatch[1])
    const fileId = decodeURIComponent(fileMatch[2])
    ownedProfile(profileId, account.id)
    if (request.method === 'PUT') {
      const bytes = await readBody(request, 16_000_000)
      const name = safeHeader(request.headers['x-file-name'], 'attachment')
      const type = safeHeader(request.headers['content-type'], 'application/octet-stream')
      const updatedAt = new Date().toISOString()
      database.prepare(`INSERT INTO profile_files (id, profile_id, account_id, name, type, size, bytes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(profile_id, id) DO UPDATE SET name=excluded.name, type=excluded.type, size=excluded.size, bytes=excluded.bytes, updated_at=excluded.updated_at`).run(fileId, profileId, account.id, name, type, bytes.length, bytes, updatedAt)
      return send(response, 200, { file: { id: fileId, name, type, size: bytes.length, updatedAt } })
    }
    if (request.method === 'GET') {
      const file = database.prepare('SELECT name, type, size, bytes FROM profile_files WHERE profile_id = ? AND id = ? AND account_id = ?').get(profileId, fileId, account.id)
      if (!file) return send(response, 404, { error: 'Файл не найден' })
      response.writeHead(200, { 'content-type': file.type, 'content-length': file.size, 'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`, 'cache-control': 'private, max-age=3600' })
      return response.end(file.bytes)
    }
    if (request.method === 'DELETE') {
      database.prepare('DELETE FROM profile_files WHERE profile_id = ? AND id = ? AND account_id = ?').run(profileId, fileId, account.id)
      return send(response, 200, { ok: true })
    }
  }

  return send(response, 404, { error: 'API route not found' })
}

function serveStatic(request, response, url) {
  if (!existsSync(distDirectory)) return send(response, 503, { error: 'Сначала соберите приложение командой npm run build' })
  const relative = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '')
  let filePath = resolve(distDirectory, normalize(relative))
  if (!filePath.startsWith(distDirectory) || !existsSync(filePath)) filePath = join(distDirectory, 'index.html')
  const extension = extname(filePath).toLowerCase()
  response.writeHead(200, { 'content-type': mimeTypes[extension] || 'application/octet-stream', 'cache-control': extension === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable' })
  createReadStream(filePath).pipe(response)
}

const server = createServer(async (request, response) => {
  const origin = `http://${request.headers.host || `127.0.0.1:${port}`}`
  const url = new URL(request.url || '/', origin)
  const shouldPersist = Boolean(cloudBucket && url.pathname.startsWith('/api/') && ['POST', 'PUT', 'DELETE'].includes(request.method || ''))
  const originalEnd = response.end.bind(response)
  let delayedEnd
  if (shouldPersist) {
    response.end = (...args) => {
      delayedEnd = args
      return response
    }
  }
  try {
    if (url.pathname.startsWith('/api/')) {
      response.setHeader('access-control-allow-origin', '*')
      response.setHeader('access-control-allow-headers', 'authorization, content-type, x-file-name, x-device-id')
      response.setHeader('access-control-allow-methods', 'GET, POST, PUT, DELETE, OPTIONS')
      if (request.method === 'OPTIONS') { response.writeHead(204); response.end(); return }
      await handleApi(request, response, url)
    }
    else serveStatic(request, response, url)
  } catch (error) {
    const status = Number(error?.status) || 500
    if (!response.headersSent) send(response, status, { error: status === 500 ? 'Внутренняя ошибка сервера' : error.message })
    if (status === 500) console.error(error)
  } finally {
    if (shouldPersist) {
      try { await persistCloudData() }
      catch (error) { console.error('Cloud persistence failed', error) }
      originalEnd(...(delayedEnd ?? []))
    }
  }
})

server.listen(port, '0.0.0.0', () => {
  console.log(`Studelyx Sync: http://localhost:${port}`)
  console.log(`Data: ${dataDirectory}`)
})

export { server }
