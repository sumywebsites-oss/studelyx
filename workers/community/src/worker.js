import { createHmac } from 'node:crypto'
import { createAuth } from './auth.js'
import { createFirestore } from './firestore.js'
import { createSocialApi } from './api.js'
import { handleSocialTrash, handleSpaceJoin, purgeExpiredSocialTrash } from './trash.js'
import { handleModeration } from './moderation.js'
import { handleSocialContent } from './content.js'
import { SocialError, fail } from './errors.js'
import { handleScheduleShare, purgeScheduleShares } from './scheduleShares.js'

const units = {
  schedulePublish: 0, scheduleRead: 0, scheduleRevoke: 0, scheduleShares: 0,
  friends: 850, search: 125, friendAction: 100, reserveUsername: 70,
  releaseUsername: 45, friendRequests: 210, ownModeration: 110, profile: 10,
  checkUsername: 5, blockedUsers: 5, spaceJoin: 90, trashList: 220,
  trashMove: 180, trashRestore: 230, trashPurge: 180,
  reportCreate: 45, adminReports: 220, reportResolve: 45, adminCase: 230, moderate: 280,
  profilePostCreate: 120, profileCommentCreate: 150, contentCommentCreate: 150,
}
const headers = origin => ({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", 'Vary': 'Origin', ...(origin ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Max-Age': '600' } : {}) })
const reply = (data, status, origin) => new Response(JSON.stringify(data), { status, headers: headers(origin) })
const errorReply = (error, origin) => reply({ error: { code: error instanceof SocialError ? error.code : 'unavailable', message: error instanceof SocialError ? error.message : 'Спільнота тимчасово недоступна. Спробуйте пізніше.', ...(error instanceof SocialError && error.diagnostic ? { diagnostic: error.diagnostic } : {}) } }, error instanceof SocialError ? error.status : 503, origin)
const loopbackOrigin = origin => {
  try { const url = new URL(origin); return url.origin === origin && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname) && Boolean(url.port) }
  catch { return false }
}
const allowedOrigin = (env, origin) => ((env.ALLOWED_ORIGINS || '').split(',').includes(origin) && /^https?:\/\//.test(origin || '')) || (env.ALLOW_LOOPBACK_ORIGINS === 'true' && loopbackOrigin(origin))
export class Community {
  constructor(state, env) {
    this.state = state; this.env = env
    state.storage.sql.exec('CREATE TABLE IF NOT EXISTS limits (id TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL)')
    this.auth = createAuth(env)
    this.db = createFirestore({ project: env.FIREBASE_PROJECT_ID, token: () => this.auth.service() })
    this.api = createSocialApi(this.db)
  }
  async limit(id, max, duration, increment = 1) {
    const now = Date.now(), expires = (Math.floor(now / duration) + 1) * duration
    this.state.storage.transactionSync(() => {
      const previous = [...this.state.storage.sql.exec('SELECT count, expires FROM limits WHERE id = ?', id)][0]
      const count = (previous?.expires === expires ? previous.count : 0) + increment
      if (count > max) fail('resource-exhausted', 'Досягнуто ліміт запитів. Спробуйте пізніше.', 429)
      this.state.storage.sql.exec('INSERT OR REPLACE INTO limits VALUES (?, ?, ?)', id, count, expires)
    })
    if (await this.state.storage.getAlarm() === null) await this.state.storage.setAlarm(now + 15 * 60000)
  }
  async fetch(request) {
    const origin = request.headers.get('Origin')
    try {
      const ip = request.headers.get('CF-Connecting-IP')
      if (!ip || !this.env.SOCIAL_SERVICE_CREDENTIAL) fail('unavailable', 'Сервіс ще налаштовується.', 503)
      const hash = value => createHmac('sha256', this.env.SOCIAL_SERVICE_CREDENTIAL).update(value).digest('hex')
      await this.limit('ip:' + hash(ip), 60, 60000)
      await this.limit('requests', 1000, 86400000)
      if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json') fail('invalid-argument', 'Потрібен JSON.', 415)
      const reader = request.body?.getReader(); let length = 0; const chunks = []
      if (!reader) fail('invalid-argument', 'Порожній запит.')
      for (;;) { const { done, value } = await reader.read(); if (done) break; length += value.length; if (length > 263168) { await reader.cancel(); fail('invalid-argument', 'Завеликий запит.', 413) } chunks.push(value) }
      let input
      try { const bytes = new Uint8Array(length); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length } input = JSON.parse(new TextDecoder().decode(bytes)) } catch { fail('invalid-argument', 'Невірний JSON.') }
      if (!input || Array.isArray(input) || typeof input !== 'object' || !Object.hasOwn(units, input.operation)) fail('unimplemented', 'Ця частина соціального сервісу ще готується.', 501)
      if (length > 8192 && input.operation !== 'schedulePublish') fail('invalid-argument', 'Завеликий запит.', 413)
      const authorization = request.headers.get('Authorization') || ''
      if (!authorization.startsWith('Bearer ')) fail('unauthenticated', 'Потрібен вхід.', 401)
      const auth = await this.auth.verify(authorization.slice(7))
      await this.limit('uid:' + hash(auth.uid), 30, 60000)
      if (input.operation === 'reportCreate') await this.limit('reports:' + hash(auth.uid), 5, 86400000)
      if (input.operation === 'schedulePublish') await this.limit('schedule-publish:' + hash(auth.uid), 10, 86400000)
      if (input.operation === 'schedulePublish') await this.limit('schedule-publish-global', 50, 86400000)
      if (input.operation === 'scheduleRead') await this.limit('schedule-read:' + hash(auth.uid), 100, 86400000)
      // Invalid or unauthenticated traffic must not consume the shared daily
      // Firestore-read budget and make the community unavailable to users.
      await this.limit('read-budget', 25000, 86400000, units[input.operation])
      const result = input.operation.startsWith('schedule')
        ? await handleScheduleShare(this.state.storage, auth, input)
        : input.operation === 'spaceJoin'
        ? await handleSpaceJoin(this.db, auth, input)
        : ['profilePostCreate', 'profileCommentCreate', 'contentCommentCreate'].includes(input.operation)
          ? await handleSocialContent(this.db, auth, input)
        : input.operation.startsWith('trash')
          ? await handleSocialTrash(this.db, auth, input)
          : ['reportCreate', 'adminReports', 'reportResolve', 'adminCase', 'moderate'].includes(input.operation)
            ? await handleModeration(this.db, auth, input)
          : await this.api(auth, input)
      return reply({ result }, 200, origin)
    } catch (error) { return errorReply(error, origin) }
  }
  async alarm() {
    const now = Date.now()
    this.state.storage.sql.exec('DELETE FROM limits WHERE expires <= ?', now)
    let cleanupAt = await this.state.storage.get('trashCleanupAt') || 0
    if (cleanupAt <= now) {
      try {
        await purgeExpiredSocialTrash(this.db)
        await purgeScheduleShares(this.state.storage)
        cleanupAt = now + 24 * 60 * 60 * 1000
      } catch {
        cleanupAt = now + 60 * 60 * 1000
      }
      await this.state.storage.put('trashCleanupAt', cleanupAt)
    }
    const next = [...this.state.storage.sql.exec('SELECT MIN(expires) AS value FROM limits')][0]?.value
    await this.state.storage.setAlarm(Math.max(now + 1000, next ? Math.min(next, cleanupAt) : cleanupAt))
  }
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin'), url = new URL(request.url)
    const allowed = allowedOrigin(env, origin)
    try {
      if (request.method === 'GET' && url.pathname === '/health') return reply({ service: 'studelyx-community', configured: env.SOCIAL_ENABLED === 'true' && !!env.SOCIAL_SERVICE_CREDENTIAL, version: 4, model: 'server-audit-trash-schedule-v4', capabilities: ['schedule-codes-v3'] }, 200)
      if (!allowed) fail('permission-denied', 'Адресу застосунку не дозволено.', 403)
      if (url.pathname !== '/' || url.search) fail('not-found', 'Невідомий шлях.', 404)
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: headers(origin) })
      if (request.method !== 'POST') fail('invalid-argument', 'Потрібен POST.', 405)
      if (env.SOCIAL_ENABLED !== 'true' || !env.SOCIAL_SERVICE_CREDENTIAL) fail('unavailable', 'Спільнота ще налаштовується.', 503)
      return await env.COMMUNITY.get(env.COMMUNITY.idFromName('community-v1')).fetch(request)
    } catch (error) { return errorReply(error, allowed ? origin : null) }
  },
}
