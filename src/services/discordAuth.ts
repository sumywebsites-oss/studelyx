import { Capacitor } from '@capacitor/core'
import { signInWithCustomToken } from 'firebase/auth'
import { firebaseAuth } from './firebase'
import { friendlyFirebaseError, readyLoginForFirebaseUser } from './sync'

const hex = (bytes: Uint8Array) => [...bytes].map(value => value.toString(16).padStart(2, '0')).join('')
export async function signInWithDiscord() {
  const configured = String(import.meta.env.VITE_DISCORD_AUTH_URL || '').trim()
  if (!configured) throw new Error('Вход Discord ещё не настроен. Пока используйте Google или email. / Вхід Discord ще не налаштовано.')
  const endpoint = new URL(configured)
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) throw new Error('Неверный адрес сервиса входа Discord.')
  if (Capacitor.isNativePlatform()) throw new Error('Discord пока доступен в браузере и Windows. Для Android нужен отдельный проверенный вход. / Для Android вхід ще готується.')
  // Open synchronously to preserve the browser user gesture. No credentials are passed to this popup.
  const popup = window.open('about:blank', 'studelyx-discord-' + crypto.randomUUID(), 'width=520,height=720')
  if (!popup) throw new Error('Разрешите всплывающее окно для входа Discord. / Дозвольте спливне вікно для входу Discord.')
  const verifier = hex(crypto.getRandomValues(new Uint8Array(32)))
  const call = async (action: string, body: object) => {
    const url = new URL(endpoint); url.searchParams.set('action', action)
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(20000) })
    const result = await response.json()
    if (!response.ok) {
      if (result.error === 'login-cancelled') throw new Error('Вход Discord отменён. / Вхід Discord скасовано.')
      if (result.error === 'account-disabled') throw new Error('Этот аккаунт заблокирован. / Цей акаунт заблоковано.')
      if (response.status === 429) throw new Error('Слишком много попыток входа Discord. Попробуйте позже или используйте другой способ входа. / Забагато спроб входу Discord.')
      if (response.status === 410) throw new Error('Время входа Discord истекло. Начните заново. / Час входу Discord вичерпано.')
      throw new Error('Не удалось завершить вход Discord. Повторите попытку; если ошибка повторяется, проверьте настройку сервиса. / Не вдалося завершити вхід Discord.')
    }
    return result
  }
  try {
    const challenge = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))))
    const session = await call('start', { challenge })
    const authorization = new URL(session.authorizeUrl)
    if (session.browserBinding !== true || !/^[a-f0-9]{64}$/.test(session.state) || authorization.origin !== endpoint.origin || authorization.pathname !== endpoint.pathname || authorization.search !== '?action=authorize' || authorization.hash || authorization.username || authorization.password) throw new Error('Неверный ответ сервиса Discord. Нужен обновлённый защищённый обработчик входа.')
    // First-party popup navigation sets a Secure/HttpOnly cookie before Discord. Posting the
    // proof (not using a query string) also prevents login-by-forwarded-link/session swapping.
    const form = document.createElement('form')
    form.method = 'POST'; form.action = authorization.href; form.target = popup.name
    for (const [name, value] of Object.entries({ state: session.state, verifier })) {
      const input = document.createElement('input'); input.type = 'hidden'; input.name = name; input.value = value
      form.append(input)
    }
    document.body.append(form)
    try { form.submit() } finally { form.remove() }
    const deadline = Date.now() + 5 * 60_000
    while (Date.now() < deadline) {
      const result = await call('exchange', { state: session.state, verifier })
      if (typeof result.token === 'string' && result.token) {
        try { return await readyLoginForFirebaseUser((await signInWithCustomToken(firebaseAuth, result.token)).user) }
        catch (error) { throw new Error(friendlyFirebaseError(error)) }
      }
      if (popup.closed) throw new Error('Окно Discord закрыто. Вход отменён. / Вікно Discord закрито.')
      await new Promise(resolve => window.setTimeout(resolve, 1500))
    }
    throw new Error('Время входа истекло. Повторите попытку. / Час входу вичерпано.')
  } finally { if (!popup.closed) popup.close() }
}
