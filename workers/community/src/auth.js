import { Buffer } from 'node:buffer'
import { fail } from './errors.js'

export function createAuth(env, { fetchFn = fetch, now = Date.now } = {}) {
  let serviceToken, pending
  const url = action => `https://identitytoolkit.googleapis.com/v1/accounts:${action}?key=${encodeURIComponent(env.FIREBASE_API_KEY)}`
  async function call(action, body) {
    const response = await fetchFn(url(action), { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) })
    if (!response.ok) fail(action === 'lookup' ? 'unauthenticated' : 'unavailable', action === 'lookup' ? 'Увійдіть в акаунт знову.' : 'Сервіс тимчасово недоступний.', action === 'lookup' ? 401 : 503)
    return response.json()
  }
  return {
    async verify(token) {
      if (typeof token !== 'string' || token.length > 12000 || token.split('.').length !== 3) fail('unauthenticated', 'Потрібен вхід.', 401)
      let claims
      try { claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()) } catch { fail('unauthenticated', 'Потрібен вхід.', 401) }
      const seconds = Math.floor(now() / 1000)
      if (claims.aud !== env.FIREBASE_PROJECT_ID || claims.iss !== 'https://securetoken.google.com/' + env.FIREBASE_PROJECT_ID
        || typeof claims.sub !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(claims.sub) || claims.sub === env.SERVICE_UID
        || !Number.isFinite(claims.exp) || claims.exp <= seconds || !Number.isFinite(claims.auth_time) || claims.auth_time > seconds + 30
        || !Number.isFinite(claims.iat) || claims.iat > seconds + 30 || claims.firebase?.sign_in_provider === 'anonymous') fail('unauthenticated', 'Потрібен дійсний особистий акаунт.', 401)
      // Decoding is NOT verification: Firebase validates the signature/project of this
      // exact ID token. Use only the authenticated lookup result to grant owner rights.
      const result = await call('lookup', { idToken: token })
      const user = result.users?.[0]
      if (result.users?.length !== 1 || user.localId !== claims.sub || user.disabled || Number(user.validSince || 0) > claims.auth_time) fail('unauthenticated', 'Увійдіть в акаунт знову.', 401)
      return { uid: user.localId, token: { email: user.email || '', email_verified: user.emailVerified === true, name: user.displayName || '' } }
    },
    async service() {
      if (serviceToken?.until > now() + 60000) return serviceToken.value
      if (pending) return pending
      pending = (async () => {
        let secret
        try { secret = JSON.parse(env.SOCIAL_SERVICE_CREDENTIAL) } catch { fail('unavailable', 'Сервіс ще налаштовується.', 503) }
        if (secret.uid !== env.SERVICE_UID || secret.email !== 'social-service-v1@studelyx.invalid' || typeof secret.password !== 'string' || secret.password.length < 40) fail('unavailable', 'Сервіс ще налаштовується.', 503)
        const result = await call('signInWithPassword', { email: secret.email, password: secret.password, returnSecureToken: true })
        if (result.localId !== env.SERVICE_UID || typeof result.idToken !== 'string' || Number(result.expiresIn) < 120) fail('unavailable', 'Сервіс тимчасово недоступний.', 503)
        // No admin key/Google IAM token. Firestore Rules restrict this identity to
        // social records even if its password is compromised. Refresh token discarded.
        serviceToken = { value: result.idToken, until: now() + Math.min(Number(result.expiresIn), 3600) * 1000 }
        return serviceToken.value
      })()
      try { return await pending } finally { pending = undefined }
    },
  }
}
