import { db } from '../database/db'
import { publishImportedNews } from './news'

export interface TelegramNewsState {
  configured: boolean
  chatId: string
  teacherUsername: string
  botUsername: string
  sharedSpaceId: string
}

export interface TelegramChat { id: string; title: string; type: string }
export interface TelegramMessage {
  updateId: number
  messageId: number
  chatId: string
  chatTitle: string
  chatType: string
  authorName: string
  authorUsername: string
  text: string
  createdAt: string
}
export interface TelegramDiagnostics {
  ok: boolean
  botUsername: string
  webhookActive: boolean
  pendingUpdates: number
  totalUpdates: number
  chatMatches: number
  matchingMessages: number
  chatTitle?: string
  botStatus?: string
  message: string
}

const bridge = () => window.studyFlowDesktop?.telegram
const SHARED_SPACE_KEY = 'studelyx-telegram-shared-space'

export function telegramNewsAvailable() { return Boolean(bridge()) }
export async function getTelegramNewsState(): Promise<TelegramNewsState> {
  const desktopState = await bridge()?.getState()
  return {
    configured: desktopState?.configured ?? false,
    chatId: desktopState?.chatId ?? '',
    teacherUsername: desktopState?.teacherUsername ?? '',
    botUsername: desktopState?.botUsername ?? '',
    sharedSpaceId: localStorage.getItem(SHARED_SPACE_KEY) ?? '',
  }
}
export async function saveTelegramNewsConfig(input: { token?: string; chatId: string; teacherUsername: string; sharedSpaceId: string }) {
  const api = bridge(); if (!api) throw new Error('Telegram news is available in Studelyx for Windows')
  await api.saveConfig({ token: input.token, chatId: input.chatId, teacherUsername: input.teacherUsername })
  localStorage.setItem(SHARED_SPACE_KEY, input.sharedSpaceId)
  return getTelegramNewsState()
}
export async function listTelegramChats() {
  const api = bridge(); if (!api) return []
  return (await api.listChats()).chats
}
export async function diagnoseTelegramNews() {
  const api = bridge(); if (!api) throw new Error('Telegram news is available in Studelyx for Windows')
  return api.diagnose()
}
export async function disconnectTelegramNews() {
  const api = bridge(); if (api) await api.disconnect()
  localStorage.removeItem(SHARED_SPACE_KEY)
}

export async function refreshTelegramNews(userId: string) {
  const api = bridge()
  if (!api) return 0
  const state = await api.getState()
  if (!state.configured) return 0
  const spaceId = `telegram-${userId}`
  const existingSpace = await db.spaces.get(spaceId)
  if (!existingSpace) await db.spaces.put({ id: spaceId, userId, name: 'Telegram', type: 'class', role: 'student', memberCount: 1, createdAt: new Date().toISOString() })
  const { messages } = await api.fetchNews()
  for (const message of messages) {
    if (!message.text.trim()) continue
    const id = `telegram-${message.chatId}-${message.messageId}`
    const existing = await db.news.get(id)
    const firstLine = message.text.split(/\r?\n/).find(Boolean) ?? message.text
    await db.news.put({
      id, userId, spaceId, type: 'announcement', title: firstLine.slice(0, 90), body: message.text,
      authorName: message.authorName, payload: {}, createdAt: message.createdAt, read: existing?.read ?? false,
    })
    const sharedSpaceId = localStorage.getItem(SHARED_SPACE_KEY) ?? ''
    if (sharedSpaceId) {
      await publishImportedNews(userId, sharedSpaceId, {
        id,
        title: firstLine.slice(0, 90),
        body: message.text,
        authorName: message.authorName,
        createdAt: message.createdAt,
      })
    }
    if (message.chatTitle && message.chatTitle !== existingSpace?.name) await db.spaces.update(spaceId, { name: message.chatTitle })
  }
  return messages.length
}
