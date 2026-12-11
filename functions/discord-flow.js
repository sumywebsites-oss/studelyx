import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

const validToken = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
export const proofHash = value => createHash('sha256').update(value).digest('hex')
const sameHash = (a, b) => validToken(a) && validToken(b) && timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'))
export class LoginError extends Error { constructor(code, status = 400) { super(code); this.status = status } }

/** Only provider identity is retained. No email matching, credentials, Discord messages or guild access. */
export function createDiscordFlow({ config, store, auth, fetchFn = fetch, now = Date.now }) {
  const check = data => { if (!data || data.expiresAt <= now()) throw new LoginError('login-expired', 410) }
  const validState = state => { if (!validToken(state)) throw new LoginError('invalid-state') }
  const redirect = new URL(config.redirectUri)
  if (redirect.protocol !== 'https:' || redirect.username || redirect.password || redirect.hash || !/^\d{10,30}$/.test(config.clientId) || !config.clientSecret) throw new LoginError('provider-not-configured', 503)
  // Workers supports manual/follow, not redirect:error. Never forward secrets to redirects.
  const postForm = (url, params) => fetchFn(url, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params), signal: AbortSignal.timeout(15000) })
  const authorizeUrl = state => {
    const url = new URL('https://discord.com/oauth2/authorize')
    url.search = new URLSearchParams({ client_id: config.clientId, redirect_uri: config.redirectUri, response_type: 'code', scope: 'identify', state, prompt: 'consent' }).toString()
    return url.href
  }
  return {
    async start(challenge) {
      if (!validToken(challenge)) throw new LoginError('invalid-proof')
      const state = randomBytes(32).toString('hex')
      await store.create(state, { proof: challenge, phase: 'pending', expiresAt: now() + 10 * 60_000 })
      return { state, authorizeUrl: authorizeUrl(state) }
    },
    async authorize(state, verifier, browserProof) {
      validState(state)
      if (!validToken(verifier) || !validToken(browserProof)) throw new LoginError('invalid-proof', 403)
      await store.change(state, data => {
        check(data)
        if (!sameHash(data.proof, proofHash(verifier))) throw new LoginError('invalid-proof', 403)
        if (data.phase !== 'pending' || data.browserProof) throw new LoginError('login-already-used', 409)
        return { ...data, browserProof }
      })
      return { authorizeUrl: authorizeUrl(state) }
    },
    async callback(state, code, denied = false, browserVerifier) {
      validState(state)
      await store.change(state, data => {
        check(data)
        if (config.requireBrowserBinding && (!validToken(browserVerifier) || !sameHash(data.browserProof, proofHash(browserVerifier)))) throw new LoginError('invalid-browser', 403)
        if (data.phase !== 'pending') throw new LoginError('login-already-used', 409)
        return { ...data, phase: denied ? 'declined' : 'processing' }
      })
      if (denied) return
      let accessToken
      try {
        if (typeof code !== 'string' || !code || code.length > 2048) throw new LoginError('invalid-code')
        const response = await postForm('https://discord.com/api/oauth2/token', { client_id: config.clientId, client_secret: config.clientSecret, grant_type: 'authorization_code', code, redirect_uri: config.redirectUri })
        if (!response.ok) throw new LoginError('provider-exchange-failed', 502)
        const token = await response.json()
        if (typeof token.access_token !== 'string' || token.token_type?.toLowerCase() !== 'bearer' || !String(token.scope).split(' ').includes('identify')) throw new LoginError('provider-response-invalid', 502)
        accessToken = token.access_token
        const profileResponse = await fetchFn('https://discord.com/api/v10/users/@me', { redirect: 'manual', headers: { Authorization: 'Bearer ' + accessToken }, signal: AbortSignal.timeout(15000) })
        if (!profileResponse.ok) throw new LoginError('provider-profile-failed', 502)
        const profile = await profileResponse.json()
        if (typeof profile.id !== 'string' || !/^\d{10,30}$/.test(profile.id) || typeof profile.username !== 'string') throw new LoginError('provider-profile-invalid', 502)
        const identity = { uid: 'discord_' + profile.id, displayName: String(profile.global_name || profile.username).slice(0, 128) }
        if (typeof profile.avatar === 'string' && /^(?:a_)?[a-f0-9]{32}$/.test(profile.avatar)) identity.photoURL = 'https://cdn.discordapp.com/avatars/' + profile.id + '/' + profile.avatar + '.png'
        await store.change(state, data => { check(data); if (data.phase !== 'processing') throw new LoginError('login-already-used', 409); return { ...data, phase: 'ready', identity } })
      } catch (error) {
        await store.change(state, data => { check(data); return data.phase === 'processing' ? { ...data, phase: 'failed' } : data }).catch(() => undefined)
        throw error instanceof LoginError ? error : new LoginError('provider-unavailable', 502)
      } finally {
        // Token never reaches the client or Firestore, even if best-effort revocation fails.
        if (accessToken) await postForm('https://discord.com/api/oauth2/token/revoke', { client_id: config.clientId, client_secret: config.clientSecret, token: accessToken, token_type_hint: 'access_token' }).catch(() => undefined)
      }
    },
    async exchange(state, verifier) {
      validState(state)
      if (!validToken(verifier)) throw new LoginError('invalid-proof', 403)
      let identity
      const data = await store.change(state, current => {
        check(current)
        if (!sameHash(current.proof, proofHash(verifier))) throw new LoginError('invalid-proof', 403)
        if (current.phase === 'used') throw new LoginError('login-already-used', 409)
        if (current.phase === 'declined') throw new LoginError('login-cancelled', 403)
        if (current.phase === 'failed') throw new LoginError('login-failed', 502)
        if (current.phase !== 'ready') return current
        identity = current.identity
        // Delete identity immediately after claiming; no token is stored in this collection.
        const { identity: _identity, ...rest } = current
        return { ...rest, phase: 'used' }
      })
      if (data.phase !== 'used' || !identity) return { pending: true }
      let user
      try { user = await auth.getUser(identity.uid) } catch (error) {
        if (error.code !== 'auth/user-not-found') throw new LoginError('login-failed', 502)
        try { user = await auth.createUser(identity) } catch (creation) {
          if (creation.code !== 'auth/uid-already-exists') throw new LoginError('login-failed', 502)
          user = await auth.getUser(identity.uid)
        }
      }
      if (user.disabled) throw new LoginError('account-disabled', 403)
      return { token: await auth.createCustomToken(user.uid) }
    },
  }
}
