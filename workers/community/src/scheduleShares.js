import { randomBytes } from 'node:crypto'
import { validateSchedulePackage } from '../../../shared/schedulePackage.ts'
import { fail } from './errors.js'

// Private Durable Object storage: not a publicly listable collection and no new Firestore permissions.
export async function handleScheduleShare(storage, auth, input, now = Date.now()) {
  if (!auth?.uid) fail('unauthenticated', 'Потрібен вхід.', 401)
  if (input.operation === 'schedulePublish') {
    let payload
    try { payload = validateSchedulePackage(input.package) } catch { fail('invalid-argument', 'Пошкоджений пакет розкладу.') }
    return storage.transaction(async tx => {
      const ownerKey = 'schedule-owner:' + auth.uid
      const existing = (await tx.get(ownerKey) || []).filter(entry => entry.expires > now)
      if (existing.length >= 10) fail('resource-exhausted', 'Відклич старий код. Дозволено до 10 активних кодів.', 429)
      let code
      for (let attempt = 0; attempt < 5; attempt++) {
        const candidate = randomBytes(8).toString('hex').toUpperCase()
        if (!await tx.get('schedule:' + candidate)) { code = candidate; break }
      }
      if (!code) fail('unavailable', 'Спробуй ще раз.', 503)
      const expires = now + 30 * 86400000
      await tx.put('schedule:' + code, { owner: auth.uid, expires, package: payload })
      await tx.put(ownerKey, [...existing, { code, expires, title: payload.title }])
      return { code, expires }
    })
  }
  if (input.operation === 'scheduleShares') return { shares: (await storage.get('schedule-owner:' + auth.uid) || []).filter(e => e.expires > now) }
  const code = String(input.code || '').replace(/[ -]/g, '').toUpperCase()
  if (!/^[A-F0-9]{16}$/.test(code)) fail('invalid-argument', 'Код має містити 16 символів.')
  return storage.transaction(async tx => {
    const entry = await tx.get('schedule:' + code)
    if (!entry || entry.expires <= now) fail('not-found', 'Код не знайдено або термін дії минув.', 404)
    if (input.operation === 'scheduleRead') return { package: entry.package, expires: entry.expires }
    if (input.operation !== 'scheduleRevoke') fail('invalid-argument', 'Невідома операція.')
    if (entry.owner !== auth.uid) fail('permission-denied', 'Відкликати код може лише автор.', 403)
    await tx.delete('schedule:' + code)
    await tx.put('schedule-owner:' + auth.uid, (await tx.get('schedule-owner:' + auth.uid) || []).filter(e => e.code !== code))
    return { revoked: true }
  })
}
export async function purgeScheduleShares(storage, now = Date.now()) {
  const cursor = await storage.get('schedule-cleanup-cursor')
  const entries = await storage.list({ prefix: 'schedule:', limit: 500, ...(cursor ? { startAfter: cursor } : {}) })
  for (const [key, entry] of entries) if (entry.expires <= now) await storage.transaction(async tx => {
    await tx.delete(key)
    const ownerKey = 'schedule-owner:' + entry.owner
    const active = (await tx.get(ownerKey) || []).filter(e => e.expires > now)
    if (active.length) await tx.put(ownerKey, active); else await tx.delete(ownerKey)
  })
  if (entries.size === 500) await storage.put('schedule-cleanup-cursor', [...entries.keys()].at(-1))
  else await storage.delete('schedule-cleanup-cursor')
}
