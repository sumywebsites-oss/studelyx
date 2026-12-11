import { createHmac, randomBytes } from 'node:crypto'
import { LoginError, proofHash } from '../../../functions/discord-flow.js'

const safetyHeaders = {
  'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'Cross-Origin-Resource-Policy': 'same-origin',
}
const cookieName = state => '__Host-studelyx-discord-' + state
const validState = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const page = ok => `<!doctype html><html lang="uk"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Studelyx · Discord</title><style>html{color-scheme:dark}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0c1119;color:#edf2fa;font:16px/1.6 system-ui,sans-serif}main{box-sizing:border-box;width:min(420px,calc(100% - 32px));padding:32px;background:#161e2a;border:1px solid #2b384d;border-radius:24px}small{color:#9eb3d5}h1{font-size:24px;margin:12px 0}p{color:#b6c3d7;margin-bottom:0}.mark{display:grid;place-items:center;width:48px;height:48px;border-radius:16px;background:#233249;color:#9ebfff;font-size:24px}</style><main><small>STUDELYX / DISCORD</small><h1>${ok ? 'Вхід підтверджено' : 'Вхід не завершено'}</h1><div class="mark" aria-hidden="true">${ok ? '✓' : '!'}</div><p>${ok ? 'Поверніться до застосунку — він завершить вхід. Це вікно можна закрити.' : 'Поверніться до застосунку та повторіть спробу. Вхід потрібно починати саме в Studelyx, а не за чужим посиланням.'}</p></main></html>`

export function configuration(env) {
  try {
    const base = new URL(env.PUBLIC_BASE_URL)
    const origins = env.ALLOWED_ORIGINS.split(',').map(value => value.trim()).filter(Boolean)
    const validOrigin = value => {
      const url = new URL(value)
      return url.origin === value && !url.username && !url.password && (url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))
    }
    if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash || base.pathname !== '/' || !origins.length || !origins.every(validOrigin)
      || !/^\d{10,30}$/.test(env.DISCORD_CLIENT_ID || '') || !env.DISCORD_CLIENT_SECRET || !env.FIREBASE_SERVICE_ACCOUNT) throw new Error()
    const callback = new URL(base); callback.searchParams.set('action', 'callback')
    const allowOrigin = value => {
      if (origins.includes(value)) return true
      if (env.ALLOW_LOOPBACK_ORIGINS !== 'true') return false
      try { const url = new URL(value); return url.origin === value && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname) && Boolean(url.port) }
      catch { return false }
    }
    return { base, origins, allowOrigin, flow: { clientId: env.DISCORD_CLIENT_ID, clientSecret: env.DISCORD_CLIENT_SECRET, redirectUri: callback.href, requireBrowserBinding: true } }
  } catch { throw new LoginError('provider-not-configured', 503) }
}

async function body(request, form = false) {
  const type = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
  if (type !== (form ? 'application/x-www-form-urlencoded' : 'application/json')) throw new LoginError('invalid-request', 415)
  if (Number(request.headers.get('Content-Length')) > 4096 || !request.body) throw new LoginError('invalid-request', 413)
  const reader = request.body.getReader(), decoder = new TextDecoder()
  let size = 0, text = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 4096) { await reader.cancel(); throw new LoginError('invalid-request', 413) }
      text += decoder.decode(value, { stream: true })
    }
    text += decoder.decode()
  } finally { reader.releaseLock() }
  try {
    if (form) {
      const values = new URLSearchParams(text)
      if ([...values.keys()].some(key => values.getAll(key).length !== 1)) throw new Error()
      return Object.fromEntries(values)
    }
    const parsed = JSON.parse(text)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error()
    return parsed
  } catch { throw new LoginError('invalid-request') }
}

export function createHttpHandler({ env, flow, store }) {
  const config = configuration(env)
  return async request => {
    const url = new URL(request.url), action = url.searchParams.get('action'), callback = action === 'callback', authorize = action === 'authorize'
    const headers = new Headers(safetyHeaders)
    const json = (value, status = 200) => Response.json(value, { status, headers })
    const html = (ok, status = 200) => { headers.set('Content-Type', 'text/html; charset=utf-8'); return new Response(page(ok), { status, headers }) }
    try {
      if (env.AUTH_ENABLED !== 'true') throw new LoginError('login-unavailable', 503)
      if (url.origin !== config.base.origin || url.pathname !== '/' || url.searchParams.getAll('action').length !== 1) throw new LoginError('invalid-request')
      if (!['start', 'authorize', 'callback', 'exchange'].includes(action)) throw new LoginError('invalid-request')
      if (!callback) {
        const origin = request.headers.get('Origin')
        if (!config.allowOrigin(origin)) throw new LoginError('origin-not-allowed', 403)
        headers.set('Access-Control-Allow-Origin', origin); headers.set('Vary', 'Origin')
        headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS'); headers.set('Access-Control-Allow-Headers', 'Content-Type')
        headers.set('Access-Control-Max-Age', '600')
        if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
        if (request.method !== 'POST') throw new LoginError('invalid-request', 405)
      } else if (request.method !== 'GET') throw new LoginError('invalid-request', 405)
      // Cloudflare supplies this header at the edge. No client IP address is persisted.
      const address = request.headers.get('CF-Connecting-IP')
      if (!address) throw new LoginError('login-unavailable', 503)
      const ip = createHmac('sha256', env.DISCORD_CLIENT_SECRET).update(address).digest('hex')
      await store.limit('requests:day', 20000, 86400_000)
      await store.limit('ip:' + ip, 240, 60_000)
      if (callback) {
        const state = url.searchParams.get('state')
        if (!validState(state) || url.searchParams.getAll('state').length !== 1 || url.searchParams.getAll('code').length > 1) throw new LoginError('invalid-state')
        const prefix = cookieName(state) + '='
        const cookie = (request.headers.get('Cookie') || '').split(';').map(value => value.trim()).find(value => value.startsWith(prefix))?.slice(prefix.length)
        await flow.callback(state, url.searchParams.get('code'), url.searchParams.has('error'), cookie)
        headers.append('Set-Cookie', prefix + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0')
        return html(!url.searchParams.has('error'))
      }
      const input = await body(request, authorize)
      if (action === 'start') {
        await store.limit('start:day', 100, 86400_000)
        await store.limit('start:' + ip, 10, 600_000)
        const result = await flow.start(input.challenge)
        const target = new URL(config.base); target.searchParams.set('action', 'authorize')
        // Browser navigation must POST the proof. Never put it in a URL or storage.
        return json({ state: result.state, authorizeUrl: target.href, browserBinding: true })
      }
      if (authorize) {
        const browserVerifier = randomBytes(32).toString('hex')
        const result = await flow.authorize(input.state, input.verifier, proofHash(browserVerifier))
        headers.set('Location', result.authorizeUrl)
        headers.append('Set-Cookie', cookieName(input.state) + '=' + browserVerifier + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600')
        return new Response(null, { status: 303, headers })
      }
      const result = await flow.exchange(input.state, input.verifier)
      return json(result, result.pending ? 202 : 200)
    } catch (error) {
      const status = error instanceof LoginError ? error.status : 503
      if (status === 429) headers.set('Retry-After', '60')
      if (callback || authorize) return html(false, status)
      return json({ error: error instanceof LoginError ? error.message : 'login-unavailable' }, status)
    }
  }
}

export function unavailable() { return Response.json({ error: 'login-unavailable' }, { status: 503, headers: safetyHeaders }) }
