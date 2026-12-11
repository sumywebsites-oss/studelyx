const policy = require('./shortcut-policy.json')
const allowed = new RegExp(policy.pattern)

function createLensShortcut({ electron, enabled, open, notify }) {
  const { app, BrowserWindow, globalShortcut, powerMonitor } = electron
  const supported = Boolean(enabled && globalShortcut && BrowserWindow?.getFocusedWindow)
  let wanted = '', registered = '', blocked = false, locked = false, opening = false
  let pendingFocus
  function release() {
    if (registered) globalShortcut.unregister(registered)
    registered = ''
  }
  function refresh(probe = false) {
    const focused = Boolean(BrowserWindow?.getFocusedWindow?.())
    if (!wanted || locked || focused) release()
    if (!wanted || locked || (focused && !probe) || registered) return
    const key = wanted
    try {
      if (globalShortcut.register(key, async () => {
        if (registered !== key || locked || opening || BrowserWindow.getFocusedWindow()) return
        opening = true
        try { await open() } catch { /* A closing or locked profile cannot open Lens. */ }
        finally { opening = false }
      })) registered = key
    } catch { /* Windows may reserve the accelerator. */ }
    const failed = !registered
    if (focused) release() // Local dispatch respects text fields and open dialogs.
    if (blocked !== failed) { blocked = failed; notify() }
  }
  function set(value) {
    const key = supported && typeof value === 'string' && allowed.test(value) && !policy.reserved.includes(value) ? value : ''
    if (key === wanted) return
    release(); wanted = key; blocked = false
    refresh(true)
  }
  function focus() { release() }
  function blur() {
    clearImmediate(pendingFocus)
    pendingFocus = setImmediate(() => refresh())
  }
  function lock() { locked = true; release() }
  function unlock() { locked = false; refresh() }
  if (supported) {
    app.on('browser-window-focus', focus); app.on('browser-window-blur', blur)
    powerMonitor.on('lock-screen', lock); powerMonitor.on('unlock-screen', unlock)
  }
  return { supported, set, get blocked() { return blocked }, dispose() {
    set(null); clearImmediate(pendingFocus)
    if (!supported) return
    app.removeListener('browser-window-focus', focus); app.removeListener('browser-window-blur', blur)
    powerMonitor.removeListener('lock-screen', lock); powerMonitor.removeListener('unlock-screen', unlock)
  } }
}
module.exports = { createLensShortcut }
