import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { db } from '../database/db'
import type { Language, ThemeMode } from '../types'
import { STUDELYX_THEME } from '../config/brand'

interface AppState {
  userId: string | null
  lastUserId: string | null
  unlockedUserId: string | null
  language: Language
  theme: ThemeMode
  fontFamily: string
  commandOpen: boolean
  sidebarCollapsed: boolean
  profileLaunchMode: 'ask' | 'default'
  defaultUserId: string | null
  setUnlockedUserId: (id: string | null) => void
  forgetUser: (id: string) => void
  selectUser: (userId: string) => Promise<void>
  logout: () => void
  lockCurrentUser: () => void
  setProfileLaunchMode: (mode: 'ask' | 'default') => void
  setDefaultUserId: (id: string | null) => void
  setLanguage: (language: Language) => Promise<void>
  setTheme: (theme: ThemeMode) => Promise<void>
  setFontFamily: (fontFamily: string) => Promise<void>
  setCommandOpen: (open: boolean) => void
  toggleSidebar: () => void
}

export const useAppStore = create<AppState>()(persist((set, get) => ({
  userId: null,
  lastUserId: null,
  unlockedUserId: sessionStorage.getItem('studyflow-unlocked-user') || null,
  language: 'uk',
  theme: STUDELYX_THEME.mode,
  fontFamily: 'System',
  commandOpen: false,
  sidebarCollapsed: false,
  profileLaunchMode: 'ask',
  defaultUserId: null,
  setUnlockedUserId: (id) => set({ unlockedUserId: id }),
  forgetUser: (id) => {
    if (sessionStorage.getItem('studyflow-unlocked-user') === id) sessionStorage.removeItem('studyflow-unlocked-user')
    window.dispatchEvent(new Event('studyflow-unlock'))
    set((state) => ({
      userId: state.userId === id ? null : state.userId,
      lastUserId: state.lastUserId === id ? null : state.lastUserId,
      unlockedUserId: state.unlockedUserId === id ? null : state.unlockedUserId,
      defaultUserId: state.defaultUserId === id ? null : state.defaultUserId,
      profileLaunchMode: state.defaultUserId === id ? 'ask' : state.profileLaunchMode,
      commandOpen: false,
    }))
  },
  selectUser: async (userId) => {
    const settings = await db.settings.where('userId').equals(userId).first()
    set({ userId, lastUserId: userId, language: settings?.language ?? 'uk', theme: settings?.theme ?? STUDELYX_THEME.mode, fontFamily: settings?.fontFamily ?? 'System' })
  },
  logout: () => {
    sessionStorage.removeItem('studyflow-unlocked-user')
    window.dispatchEvent(new Event('studyflow-unlock'))
    set({ userId: null, unlockedUserId: null, commandOpen: false })
  },
  lockCurrentUser: () => {
    sessionStorage.removeItem('studyflow-unlocked-user')
    window.dispatchEvent(new Event('studyflow-unlock'))
    set({ unlockedUserId: null, commandOpen: false })
  },
  setProfileLaunchMode: (profileLaunchMode) => set({ profileLaunchMode }),
  setDefaultUserId: (defaultUserId) => set({ defaultUserId, profileLaunchMode: defaultUserId ? 'default' : 'ask' }),
  setLanguage: async (language) => {
    set({ language })
    const userId = get().userId
    if (userId) await db.settings.update(`settings-${userId}`, { language })
  },
  setTheme: async (theme) => {
    set({ theme })
    const userId = get().userId
    if (userId) await db.settings.update(`settings-${userId}`, { theme })
  },
  setFontFamily: async (fontFamily) => {
    set({ fontFamily })
    const userId = get().userId
    if (userId) await db.settings.update(`settings-${userId}`, { fontFamily })
  },
  setCommandOpen: (commandOpen) => set({ commandOpen }),
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
}), {
  name: 'study8-app',
  version: 2,
  migrate: (persistedState) => ({
    userId: null,
    language: 'uk' as Language,
    fontFamily: 'System',
    sidebarCollapsed: false,
    profileLaunchMode: 'ask' as const,
    defaultUserId: null,
    lastUserId: null,
    ...(persistedState as Partial<Pick<AppState, 'userId' | 'lastUserId' | 'language' | 'fontFamily' | 'sidebarCollapsed' | 'profileLaunchMode' | 'defaultUserId'>>),
    theme: STUDELYX_THEME.mode,
  }),
  partialize: (state) => ({ userId: state.userId, lastUserId: state.lastUserId, language: state.language, theme: state.theme, fontFamily: state.fontFamily, sidebarCollapsed: state.sidebarCollapsed, profileLaunchMode: state.profileLaunchMode, defaultUserId: state.defaultUserId }),
}))
