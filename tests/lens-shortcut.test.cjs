const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const { createLensShortcut } = require('../electron/lens-shortcut.cjs')

test('opt-in shortcut reserves only outside the app and releases on lock, profile change and disposal', async () => {
  const app = new EventEmitter(), powerMonitor = new EventEmitter(), keys = new Map()
  let focused = true, opens = 0, occupied = false
  const electron = { app, powerMonitor, BrowserWindow: { getFocusedWindow: () => focused }, globalShortcut: {
    register(key, fn) { if (occupied || keys.has(key)) return false; keys.set(key, fn); return true },
    unregister(key) { keys.delete(key) },
  } }
  const shortcut = createLensShortcut({electron, enabled:true, open:()=>++opens, notify(){} })
  shortcut.set('Ctrl+C')
  shortcut.set('Ctrl+Shift+L')
  assert.equal(keys.size,0)
  focused=false; app.emit('browser-window-blur')
  await new Promise(resolve=>setImmediate(resolve))
  await keys.get('Ctrl+Shift+L')()
  assert.equal(opens,1)
  powerMonitor.emit('lock-screen'); assert.equal(keys.size,0)
  powerMonitor.emit('unlock-screen'); assert.equal(keys.size,1)
  shortcut.set(null); assert.equal(keys.size,0)
  occupied=true; shortcut.set('Alt+M'); assert.equal(shortcut.blocked,true)
  occupied=false; app.emit('browser-window-blur'); await new Promise(resolve=>setImmediate(resolve))
  assert.equal(shortcut.blocked,false); assert.ok(keys.has('Alt+M'))
  focused=true; app.emit('browser-window-focus'); assert.equal(keys.size,0)
  shortcut.dispose(); assert.equal(app.listenerCount('browser-window-focus'),0)
})
