import { Capacitor } from '@capacitor/core'

const SERVER_STORAGE_KEY = 'study8-server-url'
const DEVICE_STORAGE_KEY = 'study8-device-id'

export interface Study8Device {
  id: string
  name: string
  platform: string
}

function platformLabel(platform: string) {
  if (platform === 'android') return 'Android-телефон'
  if (platform === 'ios') return 'iPhone или iPad'
  if (typeof navigator !== 'undefined' && /Windows/i.test(navigator.userAgent)) return 'Компьютер Windows'
  if (typeof navigator !== 'undefined' && /Macintosh|Mac OS/i.test(navigator.userAgent)) return 'Компьютер Mac'
  if (typeof navigator !== 'undefined' && /Linux/i.test(navigator.userAgent)) return 'Компьютер Linux'
  return 'Веб-браузер'
}

export function currentDevice(): Study8Device {
  const platform = Capacitor.getPlatform()
  let id = typeof localStorage === 'undefined' ? '' : localStorage.getItem(DEVICE_STORAGE_KEY) ?? ''
  if (!id) {
    id = `device-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`
    if (typeof localStorage !== 'undefined') localStorage.setItem(DEVICE_STORAGE_KEY, id)
  }
  return { id, name: platformLabel(platform), platform }
}

export function normalizeServerUrl(value: string) {
  const trimmed = value.trim().replace(/\/+$/, '')
  if (!trimmed) return ''
  if (typeof window !== 'undefined' && trimmed === window.location.origin && !Capacitor.isNativePlatform()) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return /^(?:localhost|127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/i.test(trimmed) ? `http://${trimmed}` : `https://${trimmed}`
}

export function configuredServerUrl() {
  const saved = typeof localStorage === 'undefined' ? '' : localStorage.getItem(SERVER_STORAGE_KEY) ?? ''
  return normalizeServerUrl(saved || import.meta.env.VITE_STUDY8_SERVER_URL || '')
}

export function resolveServerUrl(explicit = '') {
  const normalized = normalizeServerUrl(explicit)
  if (normalized) return normalized
  return Capacitor.isNativePlatform() ? configuredServerUrl() : ''
}

export function rememberServerUrl(value: string) {
  const normalized = normalizeServerUrl(value)
  if (normalized && typeof localStorage !== 'undefined') localStorage.setItem(SERVER_STORAGE_KEY, normalized)
  return normalized
}

export function apiUrl(path: string, serverUrl = '') {
  return `${resolveServerUrl(serverUrl)}${path.startsWith('/') ? path : `/${path}`}`
}

export function serverUrlPlaceholder() {
  return configuredServerUrl() || (typeof window === 'undefined' ? '' : window.location.origin)
}
