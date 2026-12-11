import { Capacitor } from '@capacitor/core'

export type AccountProvider = 'github' | 'microsoft' | 'facebook' | 'discord' | 'x'

// Only publish buttons after the corresponding free connection is configured.
// These flags contain no credentials and do not grant any Firebase permissions.
export function availableAccountProviders(): { id: AccountProvider; name: string }[] {
  if (Capacitor.isNativePlatform()) return []
  return [
    { id: 'github' as const, name: 'GitHub' },
    // Facebook is deferred by the owner; ignore any old enable flag.
    ...(import.meta.env.VITE_DISCORD_AUTH_ENABLED === 'true' && import.meta.env.VITE_DISCORD_AUTH_URL
      ? [{ id: 'discord' as const, name: 'Discord' }] : []),
  ]
}
