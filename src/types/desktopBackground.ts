import type { Language } from './index'

export type DesktopSyncPhase = 'idle' | 'syncing' | 'success' | 'error' | 'offline' | 'unavailable'
export interface DesktopNotificationOptions {
 enabled:boolean
 style:'custom'|'system'
 corner:'top-left'|'top-right'|'bottom-left'|'bottom-right'
 display:string
 maxCount:number
 duration:number
 gameMode:'defer'|'silent'|'important'
 manualGameMode:boolean
 respectSystem:boolean
}
export interface DesktopBackgroundState {
  notifications?:DesktopNotificationOptions
  customNotificationsSupported?:boolean
  lensSupported?:boolean
  globalLensSupported?:boolean
  globalLensBlocked?:boolean
  lensVisualProvider?:'bing'|'tineye'|'google'
  lensSearchProvider?:'google'|'bing'|'duckduckgo'|'brave'|'ecosia'|'qwant'|'startpage'|'yahoo'|'wikipedia'
  notificationDisplays?:Array<{id:string;label:string;primary:boolean}>
  lesson?: {phase:'lesson'|'next';title:string;start:number;end:number;updatedAt:number}|null
  runInBackground: boolean
  checkUpdates: boolean
  language: Language
  pausedUntil: number
  paused: boolean
  startAtLogin: boolean
  startupSupported: boolean
  startupPath?: string
  startupName?: string
  updatesSupported: boolean
  trayAvailable: boolean
  trayError: string
  hidden: boolean
  profileReady: boolean
  canSync: boolean
  syncStatus: { phase: DesktopSyncPhase; message: string; at: number }
  lastTickAt: number
  lastUpdateCheckAt: number
  lastUpdateError: string
}
export interface DesktopBackgroundBridge {
  setLesson(value:{phase:'lesson'|'next';title:string;start:number;end:number}|null):Promise<void>
  showTray(): Promise<void>
  openOverlay?(): Promise<boolean>
  setOverlayData?(value:{profileId:string;style?:import('./index').OverlayStyle; homework:Array<{name:string;count:number;late:number}>; notices:string[]; breakStart?:number; joinUrl?:string;lessonStart?:number}):Promise<void>
  openLens?(): Promise<boolean>
  setTrayTheme(theme: Record<string, string>): Promise<void>
  getState(): Promise<DesktopBackgroundState>
  update(options: Partial<Pick<DesktopBackgroundState, 'runInBackground' | 'checkUpdates' | 'startAtLogin' | 'language' | 'lensSearchProvider' | 'lensVisualProvider'>> & {notifications?:Partial<DesktopNotificationOptions>}): Promise<DesktopBackgroundState>
  action(id: string): Promise<DesktopBackgroundState>
  setContext(context: { ready: boolean; canSync: boolean; profileId?:string; globalLensShortcut?:string|null }): Promise<DesktopBackgroundState>
  setSyncStatus(status: { phase: DesktopSyncPhase; message?: string }): Promise<DesktopBackgroundState>
  notify(input: { title: string; body: string; key?: string; path?: string; sound?: boolean; iconData?: string }): Promise<{ shown: boolean; reason?: string; delivery?: 'shown'|'failed'|'unconfirmed'|'custom'; error?:string }>
  onNoticeSound?(callback:(value:{profileId:string})=>void):()=>void
  onState(callback: (state: DesktopBackgroundState) => void): () => void
  onAction(callback: (action: { type: 'navigate' | 'sync'; path?: string }) => void): () => void
  onTick(callback: (tick: { at: number }) => void): () => void
}
