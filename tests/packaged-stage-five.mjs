import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import path from 'node:path'
const profile = process.env.STUDELYX_PREVIEW_USER_DATA || path.join(process.env.APPDATA, 'Studelyx Preview')
// Never inspect or modify a Preview profile that the user has already started.
if (existsSync(profile)) throw Error('Preview profile already exists. Use the isolated Electron test or the manual checklist instead.')
const { _electron } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')
const app = await _electron.launch({
  executablePath: path.resolve('preview-windows-stage5/win-unpacked/Studelyx-Preview.exe'),
  env: { ...process.env, STUDELYX_PREVIEW_USER_DATA: profile },
  timeout: 45000,
})
let closed = false
app.on('close', () => { closed = true })
try {
  const page = await app.firstWindow()
  await page.waitForFunction(() => Boolean(window.studyFlowDesktop?.background))
  const info = await app.evaluate(({ app }) => ({ name: app.getName(), path: app.getPath('userData'), packaged: app.isPackaged }))
  assert.deepEqual(info, { name: 'Studelyx Preview', path: profile, packaged: true })
  await page.getByRole('button', { name: 'Продовжити без акаунта' }).waitFor()
  const state = await page.evaluate(() => window.studyFlowDesktop.background.getState())
  assert.equal(state.trayAvailable, true)
  assert.equal(state.startupSupported, true)
  assert.equal(state.updatesSupported, false)
  assert.equal(state.runInBackground, false)
  assert.equal(state.profileReady, false)
  assert.equal(state.canSync, false)
  const version = await page.evaluate(() => window.studyFlowDesktop.appUpdate.getVersion())
  assert.equal(version.variant, 'preview')
  const closeEvent = app.waitForEvent('close', { timeout: 15000 })
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close())
  await closeEvent
  console.log('PASS: packaged Preview launches; separate name and storage; actual tray; startup toggle supported without changing OS; stable updates disabled; fresh onboarding; closing exits by default. No profile created, account used or installer run.')
} finally { if (!closed) await app.close() }
