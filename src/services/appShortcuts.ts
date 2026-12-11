import policy from '../../electron/shortcut-policy.json'

export type ShortcutAction = 'search' | 'lens'
export interface ShortcutPreferences {
  search: string | null
  lens: string | null
  globalLens: boolean
}

export const defaultShortcuts: ShortcutPreferences = { search: 'Ctrl+K', lens: 'Ctrl+Shift+L', globalLens: false }
const pattern = new RegExp(policy.pattern)
const reserved = new Set(policy.reserved)

export function validShortcut(value: unknown): value is string {
  return typeof value === 'string' && pattern.test(value) && !reserved.has(value)
}

export function profileShortcuts(saved?: Partial<ShortcutPreferences>): ShortcutPreferences {
  const read = (action: ShortcutAction) => {
    const value = saved?.[action]
    return value === null || validShortcut(value) ? value : defaultShortcuts[action]
  }
  const search = read('search')
  const lens = read('lens')
  return { search, lens: lens === search ? null : lens, globalLens: !!lens && lens !== search && saved?.globalLens === true }
}

const mac = () => /Mac|iPhone|iPad/.test(navigator.platform)
export function describeShortcut(keys: string | null, aria = false) {
  if (!keys) return undefined
  return keys.replace('Ctrl', mac() ? (aria ? 'Meta' : '⌘') : (aria ? 'Control' : 'Ctrl'))
}

export function shortcutFromEvent(event: KeyboardEvent) {
  const primary = mac() ? event.metaKey : event.ctrlKey
  if ((mac() ? event.ctrlKey : event.metaKey) || primary === event.altKey || event.getModifierState('AltGraph')) return ''
  const match = /^(?:Key([A-Z])|Digit([0-9]))$/.exec(event.code)
  if (!match) return ''
  return (primary ? 'Ctrl+' : 'Alt+') + (event.shiftKey ? 'Shift+' : '') + (match[1] || match[2])
}

export function matchesShortcut(event: KeyboardEvent, keys: string | null) {
  if (!keys || event.defaultPrevented || event.repeat || event.isComposing) return false
  if (shortcutFromEvent(event) !== keys) return false
  if (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[data-recording-shortcut]')) return false
  return !Array.from(document.querySelectorAll('[aria-modal="true"], [role="dialog"]')).some(dialog => dialog.getClientRects().length && getComputedStyle(dialog).visibility === 'visible')
}
