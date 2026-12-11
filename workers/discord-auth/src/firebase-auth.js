import { Buffer } from 'node:buffer'
import { LoginError } from '../../../functions/discord-flow.js'

const validUid = uid => typeof uid === 'string' && /^discord_\d{10,30}$/.test(uid)
const encode = value => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url')
const authError = code => Object.assign(new Error(code), { code })

/** A dedicated signing identity; no Firestore, email lookup, account merging or user updates. */
export function createFirebaseAuth(env, { fetchFn = fetch, now = Date.now } = {}) {
  let account
  try { account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT) } catch { throw new LoginError('provider-not-configured', 503) }
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(env.FIREBASE_PROJECT_ID || '') || account.type !== 'service_account'
    || account.project_id !== env.FIREBASE_PROJECT_ID || typeof account.client_email !== 'string'
    || !account.client_email.endsWith('@' + env.FIREBASE_PROJECT_ID + '.iam.gserviceaccount.com')
    || typeof account.private_key !== 'string' || account.private_key.length > 16000
    || !account.private_key.startsWith('-----BEGIN PRIVATE KEY-----')) throw new LoginError('provider-not-configured', 503)
  let key, access, refreshing
  const privateKey = () => key ??= crypto.subtle.importKey('pkcs8', Buffer.from(account.private_key.replace(/-----[^-]+-----|\s/g, ''), 'base64'), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  async function sign(payload) {
    const unsigned = encode({ alg: 'RS256', typ: 'JWT' }) + '.' + encode(payload)
    const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', await privateKey(), new TextEncoder().encode(unsigned))
    return unsigned + '.' + Buffer.from(signature).toString('base64url')
  }
  async function googleAccess() {
    if (access?.until > now() + 60_000) return access.value
    if (refreshing) return refreshing
    refreshing = (async () => {
      const iat = Math.floor(now() / 1000)
      const assertion = await sign({ iss: account.client_email, scope: 'https://www.googleapis.com/auth/identitytoolkit', aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600 })
      const response = await fetchFn('https://oauth2.googleapis.com/token', { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }), signal: AbortSignal.timeout(15000) })
      if (!response.ok) throw new LoginError('login-unavailable', 503)
      const result = await response.json()
      if (typeof result.access_token !== 'string' || !result.access_token || result.token_type?.toLowerCase() !== 'bearer' || !Number.isFinite(result.expires_in) || result.expires_in < 120) throw new LoginError('login-unavailable', 503)
      access = { value: result.access_token, until: now() + Math.min(result.expires_in, 3600) * 1000 }
      return access.value
    })()
    try { return await refreshing } finally { refreshing = undefined }
  }
  async function request(path, body) {
    // A redirect is a failed response, never a destination for the Google bearer credential.
    const response = await fetchFn('https://identitytoolkit.googleapis.com/v1/projects/' + env.FIREBASE_PROJECT_ID + path, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await googleAccess() }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) })
    const result = await response.json()
    if (!response.ok) {
      if (result.error?.message === 'DUPLICATE_LOCAL_ID') throw authError('auth/uid-already-exists')
      if (response.status === 401) access = undefined
      throw new LoginError('login-unavailable', 503)
    }
    return result
  }
  const ensureUid = uid => { if (!validUid(uid)) throw new LoginError('invalid-identity', 403) }
  const getUser = async uid => {
    ensureUid(uid)
    const result = await request('/accounts:lookup', { localId: [uid] })
    if (result.users === undefined || (Array.isArray(result.users) && !result.users.length)) throw authError('auth/user-not-found')
    if (!Array.isArray(result.users) || result.users.length !== 1 || result.users[0].localId !== uid) throw new LoginError('login-unavailable', 503)
    return { uid, disabled: result.users[0].disabled === true }
  }
  return {
    getUser,
    async createUser(identity) {
      ensureUid(identity.uid)
      const body = { localId: identity.uid, displayName: String(identity.displayName || '').slice(0, 128) }
      if (typeof identity.photoURL === 'string' && /^https:\/\/cdn\.discordapp\.com\/avatars\/\d{10,30}\/(?:a_)?[a-f0-9]{32}\.png$/.test(identity.photoURL)) body.photoUrl = identity.photoURL
      const result = await request('/accounts', body)
      if (result.localId !== identity.uid) throw new LoginError('login-unavailable', 503)
      return getUser(identity.uid)
    },
    async createCustomToken(uid) {
      ensureUid(uid)
      const iat = Math.floor(now() / 1000)
      return sign({ iss: account.client_email, sub: account.client_email, aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit', iat, exp: iat + 300, uid })
    },
  }
}
