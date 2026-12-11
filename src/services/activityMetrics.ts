export const ACTIVE_WINDOW_MS = 120_000
export interface ActivityHeartbeat { id: string; lastSeenAt: string }
export function countRecentActivity(heartbeats: ActivityHeartbeat[], now = Date.now()) {
  const ids = new Set<string>()
  for (const heartbeat of heartbeats) {
    const time = Date.parse(heartbeat.lastSeenAt)
    if (Number.isFinite(time) && time >= now - ACTIVE_WINDOW_MS && time <= now + 30_000) ids.add(heartbeat.id)
  }
  return ids.size
}
