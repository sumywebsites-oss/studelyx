export const OWNER_EMAIL = 'sumywebsites@gmail.com'
export const restrictionKinds = ['posting', 'social', 'profile']
export function username(value) {
  const name = String(value ?? '').trim().toLowerCase().replace(/^@/, '')
  if (!/^[a-z0-9][a-z0-9_.-]{1,28}[a-z0-9]$/.test(name) || /[._-]{2}/.test(name)) throw new Error('Имя: 3–30 символов, латиница, цифры, . _ - без повторяющихся разделителей.')
  return name
}
export const isOwner = auth => auth?.token?.email_verified === true && auth.token.email?.toLowerCase() === OWNER_EMAIL
export const friendIds = profile => Array.isArray(profile?.confirmedFriendIds) ? profile.confirmedFriendIds : []
export const audience = (setting, profile, uid, fallback = 'everyone') => profile.uid === uid || (setting ?? fallback) === 'everyone' || (setting === 'friends' && friendIds(profile).includes(uid))
export function activeRestrictions(state, now = Date.now()) {
  return restrictionKinds.flatMap(kind => state?.[kind]?.until?.toMillis?.() > now ? [{ kind, reason: state[kind].reason, until: state[kind].until.toDate().toISOString() }] : [])
}
export function projectProfile(profile, viewer) {
  // Explicit allowlist: never return internal flags, moderation records, e-mail,
  // the whole friend graph or hidden statistics/presence to a client.
  const out = {}
  for (const key of ['uid', 'username', 'displayName', 'avatar', 'bio', 'bannerColor', 'bannerImage', 'profileColor', 'role', 'publicProfile', 'profileVisibility', 'statisticsVisibility', 'lastSeenVisibility', 'friendRequestVisibility', 'reputationVisibility', 'commentVisibility']) if (profile[key] !== undefined) out[key] = profile[key]
  out.friendIds = friendIds(profile).includes(viewer) ? [viewer] : []
  if (audience(profile.statisticsVisibility, profile, viewer)) for (const key of ['grade', 'averageGrade', 'achievementCount']) if (profile[key] !== undefined) out[key] = profile[key]
  if (audience(profile.lastSeenVisibility, profile, viewer, 'friends')) for (const key of ['lastSeenAt', 'presenceStatus']) if (profile[key] !== undefined) out[key] = profile[key]
  return out
}
