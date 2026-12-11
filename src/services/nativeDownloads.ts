import { Capacitor, registerPlugin } from '@capacitor/core'
import { listWebDownloads, openWebDownload, readWebDownload, removeWebDownload, startWebDownload } from './webDownloads'
import { recoveryStore } from './recoveryStore'
import { db } from '../database/db'
import { useAppStore } from '../store/useAppStore'
import { offerUndoDelete } from './undoDelete'
import { trashRetention } from './trash'

export type NativeDownloadStatus = 'pending' | 'running' | 'paused' | 'successful' | 'failed'

export interface NativeDownload {
  id: number
  title: string
  description: string
  mimeType: string
  localUri: string
  totalBytes: number
  receivedBytes: number
  progress: number
  status: NativeDownloadStatus
  reason: number
}

interface StudelyxDownloadsPlugin {
  download(options: { url: string; userAgent?: string; mimeType?: string }): Promise<{ id: number }>
  list(): Promise<{ downloads: NativeDownload[] }>
  open(options: { id: number }): Promise<void>
  remove(options: { id: number }): Promise<void>
}

const StudelyxDownloads = registerPlugin<StudelyxDownloadsPlugin>('StudyFlowDownloads')

const desktopDownloads = () => window.studyFlowDesktop?.downloads

export const nativeDownloadsAvailable = () => true
export const downloadsCanBeRead = () => !Capacitor.isNativePlatform() || Boolean(desktopDownloads())
export const downloadFromUrl = (url: string) => {
  const downloads = desktopDownloads()
  if (downloads) return downloads.start({ url, userAgent: navigator.userAgent })
  if (Capacitor.isNativePlatform()) return StudelyxDownloads.download({ url, userAgent: navigator.userAgent })
  return startWebDownload(url)
}
const listRawDownloads = () => {
  const downloads = desktopDownloads()
  if (downloads) return downloads.list()
  if (Capacitor.isNativePlatform()) return StudelyxDownloads.list()
  return listWebDownloads()
}
export const openNativeDownload = (id: number) => {
  const downloads = desktopDownloads()
  if (downloads) return downloads.open({ id })
  if (Capacitor.isNativePlatform()) return StudelyxDownloads.open({ id })
  return openWebDownload(id)
}
export const readDesktopDownload = (id: number) => {
  const downloads = desktopDownloads()
  if (downloads) return downloads.read({ id })
  if (!Capacitor.isNativePlatform()) return readWebDownload(id)
  throw new Error('Import from the download manager is not available on this platform')
}
const eraseNativeDownload = (id: number) => {
  const downloads = desktopDownloads()
  if (downloads) return downloads.remove({ id })
  if (Capacitor.isNativePlatform()) return StudelyxDownloads.remove({ id })
  return removeWebDownload(id)
}

const platform = () => desktopDownloads() ? 'windows' : Capacitor.isNativePlatform() ? 'android' : 'web'
const downloadKey = (id: number) => `${platform()}:${id}`
function currentUser(userId: string) {
  if (!userId || useAppStore.getState().userId !== userId) throw new Error('Сначала откройте нужный профиль. / Спочатку відкрийте потрібний профіль.')
}
export async function listNativeDownloads() {
  await purgeDownloadRecovery()
  const [raw, removed] = await Promise.all([listRawDownloads(), recoveryStore.downloads.where('platform').equals(platform()).toArray()])
  const hidden = new Set(removed.map(item => item.download.id))
  return { downloads: raw.downloads.filter(item => !hidden.has(item.id)) }
}
export async function removeNativeDownload(id: number) {
  const userId = useAppStore.getState().userId!
  currentUser(userId)
  const item = (await listRawDownloads()).downloads.find(row => row.id === id)
  if (!item) throw new Error('Загрузка не найдена. / Завантаження не знайдено.')
  if (!['successful', 'failed'].includes(item.status)) throw new Error('Дождитесь завершения загрузки. / Дочекайтеся завершення завантаження.')
  const settings = await db.settings.where('userId').equals(userId).first()
  currentUser(userId)
  const key = downloadKey(id)
  await recoveryStore.downloads.add({ id: key, userId, platform: platform(), download: item, deletedAt: new Date().toISOString(), days: trashRetention(settings?.trashRetentionDays) })
  offerUndoDelete({ userId, message: 'Загрузка в корзине / Завантаження в кошику', undo: () => restoreDownloadRecovery(key, userId) })
}
export async function restoreDownloadRecovery(id: string, userId: string) {
  currentUser(userId)
  const item = await recoveryStore.downloads.get(id)
  if (!item || item.userId !== userId || item.platform !== platform()) throw new Error('Недоступная запись / Недоступний запис')
  if (item.days && Date.parse(item.deletedAt) + item.days * 86400000 <= Date.now()) throw new Error('Срок хранения истёк / Строк зберігання минув')
  const source = (await listRawDownloads()).downloads.find(row => row.id === item.download.id)
  if (!source || source.localUri !== item.download.localUri) throw new Error('Исходный файл удалён вне приложения. / Початковий файл видалено поза застосунком.')
  currentUser(userId)
  await recoveryStore.transaction('rw', recoveryStore.downloads, async () => {
    const current = await recoveryStore.downloads.get(id)
    if (!current || current.userId !== userId || current.purgingAt || current.deletedAt !== item.deletedAt) throw new Error('Состояние корзины изменилось / Стан кошика змінився')
    await recoveryStore.downloads.delete(id)
  })
}
export async function purgeDownloadRecovery(id?: string, userId?: string) {
  if (id) currentUser(userId!)
  const rows = await recoveryStore.downloads.where('platform').equals(platform()).toArray()
  for (const row of rows) {
    if (id ? row.id !== id || row.userId !== userId : !row.days || Date.parse(row.deletedAt) + row.days * 86400000 > Date.now()) continue
    const claimed = await recoveryStore.transaction('rw', recoveryStore.downloads, async () => {
      const current = await recoveryStore.downloads.get(row.id)
      if (!current || current.deletedAt !== row.deletedAt || (current.purgingAt && current.purgingAt > Date.now() - 300000)) return false
      await recoveryStore.downloads.update(row.id, { purgingAt: Date.now() })
      return true
    })
    if (!claimed) continue
    try { await eraseNativeDownload(row.download.id); await recoveryStore.downloads.delete(row.id) }
    catch (error) { await recoveryStore.downloads.update(row.id, { purgingAt: undefined }); throw error }
  }
}
