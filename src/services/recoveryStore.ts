import Dexie, { type EntityTable } from 'dexie'
import type { NativeDownload } from './nativeDownloads'

export interface DownloadRecovery {
  id: string; userId: string; platform: string; download: NativeDownload; deletedAt: string; days: number; purgingAt?: number
}
export interface RecoveryPoint {
  id: string; userId: string; title: string; createdAt: string; days: number; payload: Record<string, unknown[]>; sourceName: string
}
class RecoveryDatabase extends Dexie {
  downloads!: EntityTable<DownloadRecovery, 'id'>
  points!: EntityTable<RecoveryPoint, 'id'>
  constructor() {
    super('StudelyxRecovery')
    this.version(1).stores({ downloads: 'id,userId,platform,deletedAt', points: 'id,userId,createdAt' })
  }
}
// Separate from the learning database: a database replacement must not erase its safety copy.
export const recoveryStore = new RecoveryDatabase()
