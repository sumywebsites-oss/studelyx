import type { User } from '../types'

export const defaultGhostMode = { enabled: false, hideStatus: true, hideStatistics: true, hideProfile: false, blockRequests: true, hideNotificationText: true }
export function effectiveSocialPrivacy(user: User) {
  const ghost = { ...defaultGhostMode, ...user.ghostMode }
  return {
    profileVisibility: ghost.enabled && ghost.hideProfile ? 'nobody' as const : user.profileVisibility ?? 'everyone',
    statisticsVisibility: ghost.enabled && ghost.hideStatistics ? 'nobody' as const : user.statisticsVisibility ?? 'everyone',
    lastSeenVisibility: ghost.enabled && ghost.hideStatus ? 'nobody' as const : user.lastSeenVisibility ?? 'friends',
    friendRequestVisibility: ghost.enabled && ghost.blockRequests ? 'nobody' as const : user.friendRequestVisibility ?? 'everyone',
    presenceStatus: ghost.enabled && ghost.hideStatus ? 'invisible' as const : user.presenceStatus ?? 'online',
  }
}

export function socialUserId(uid: string) { return 'ST-' + uid }
