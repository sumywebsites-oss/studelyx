export interface AppUpdateCheckResult {
  hasUpdate: boolean
  latestVersion: string
  currentVersion: string
  releaseDate?: string
  notes?: string
  downloadUrl?: string
  channelUrl?: string
}

const DEFAULT_UPDATE_CHANNEL = 'StudyFlowe'

export async function checkAppUpdateFromTelegram(
  currentVersion: string = '0.7.2',
  channelUsername: string = DEFAULT_UPDATE_CHANNEL
): Promise<AppUpdateCheckResult> {
  const channelUrl = `https://t.me/s/${channelUsername.replace(/^@/, '')}`
  try {
    const response = await fetch(channelUrl, { mode: 'cors' }).catch(() => null)
    if (response && response.ok) {
      const html = await response.text()
      // Extract version numbers matching vX.Y.Z or release_vX.Y.Z
      const matches = [...html.matchAll(/(?:#release_|#update_|v)(\d+\.\d+\.\d+)/gi)]
      if (matches.length > 0) {
        const versions = matches.map((m) => m[1])
        const latest = versions[versions.length - 1]
        if (compareVersions(latest, currentVersion) > 0) {
          return {
            hasUpdate: true,
            latestVersion: latest,
            currentVersion,
            channelUrl,
            downloadUrl: channelUrl,
          }
        }
      }
    }
  } catch {
    // If CORS or offline, fallback to graceful response
  }

  return {
    hasUpdate: false,
    latestVersion: currentVersion,
    currentVersion,
    channelUrl,
  }
}

function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const na = pa[i] || 0
    const nb = pb[i] || 0
    if (na > nb) return 1
    if (na < nb) return -1
  }
  return 0
}
