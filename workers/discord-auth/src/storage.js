import { LoginError } from '../../../functions/discord-flow.js'

/** All read/modify/write sequences are synchronous SQLite transactions, including across requests. */
export function createLoginStore(storage, now = Date.now) {
  const sql = storage.sql
  sql.exec('CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, data TEXT NOT NULL, expires INTEGER NOT NULL)')
  sql.exec('CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires)')
  sql.exec('CREATE TABLE IF NOT EXISTS limits (id TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL)')
  sql.exec('CREATE INDEX IF NOT EXISTS limit_expiry ON limits(expires)')
  async function schedule(at) {
    const existing = await storage.getAlarm()
    if (existing === null || existing > at) await storage.setAlarm(at)
  }
  return {
    async create(id, data) {
      storage.transactionSync(() => {
        if ([...sql.exec('SELECT id FROM sessions WHERE id = ?', id)].length) throw new LoginError('login-already-used', 409)
        sql.exec('INSERT INTO sessions VALUES (?, ?, ?)', id, JSON.stringify(data), data.expiresAt)
      })
      await schedule(data.expiresAt)
    },
    async change(id, transform) {
      return storage.transactionSync(() => {
        const row = [...sql.exec('SELECT data FROM sessions WHERE id = ?', id)][0]
        const current = row ? JSON.parse(row.data) : undefined
        const next = transform(current)
        if (next !== current) sql.exec('UPDATE sessions SET data = ?, expires = ? WHERE id = ?', JSON.stringify(next), next.expiresAt, id)
        return next
      })
    },
    async limit(key, maximum, windowMs) {
      storage.transactionSync(() => {
        const windowEnd = (Math.floor(now() / windowMs) + 1) * windowMs
        const row = [...sql.exec('SELECT count, expires FROM limits WHERE id = ?', key)][0]
        const count = row?.expires === windowEnd ? row.count + 1 : 1
        if (count > maximum) throw new LoginError('too-many-attempts', 429)
        sql.exec('INSERT OR REPLACE INTO limits VALUES (?, ?, ?)', key, count, windowEnd)
      })
      // Do not keep pushing an existing alarm forward during continuous traffic.
      await schedule(now() + 15 * 60_000)
    },
    async cleanup() {
      sql.exec('DELETE FROM sessions WHERE expires <= ?', now())
      sql.exec('DELETE FROM limits WHERE expires <= ?', now())
      const remaining = [...sql.exec('SELECT MIN(expires) AS expires FROM (SELECT expires FROM sessions UNION ALL SELECT expires FROM limits)')][0]?.expires
      if (remaining) await storage.setAlarm(Math.max(now() + 1000, remaining))
      else await storage.deleteAlarm()
    },
  }
}
