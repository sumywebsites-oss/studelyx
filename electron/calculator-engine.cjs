const { spawn } = require('child_process')
const fs = require('fs')
const path = require('path')

// Keep the packaged helper name aligned with native/calculator-engine/bin.
const executableName = 'StudyFlow.CalculatorEngine.exe'

function engineCandidates(app) {
  const candidates = []
  if (app.isPackaged) candidates.push(path.join(process.resourcesPath, 'calculator-engine', executableName))
  candidates.push(
    path.join(app.getAppPath(), 'native', 'calculator-engine', 'bin', executableName),
    path.join(__dirname, 'native', executableName),
  )
  return [...new Set(candidates)]
}

function resolveEngine(app) {
  return engineCandidates(app).find((candidate) => fs.existsSync(candidate)) || ''
}

function publicStatus(app) {
  const executable = resolveEngine(app)
  return {
    available: Boolean(executable),
    engine: 'Microsoft CalculatorEngine',
    protocol: 1,
    reason: executable ? '' : 'native-engine-not-built',
  }
}

function invokeEngine(app, request, timeoutMs = 8000) {
  const executable = resolveEngine(app)
  if (!executable) return Promise.resolve({ ...publicStatus(app), ok: false })

  return new Promise((resolve) => {
    const child = spawn(executable, ['--stdio'], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    let settled = false

    const finish = (result) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try { child.kill() } catch { /* The process may already have exited. */ }
      resolve(result)
    }

    const timer = setTimeout(() => finish({ ok: false, available: true, engine: 'Microsoft CalculatorEngine', error: 'native-engine-timeout' }), timeoutMs)
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk) => { stdout += chunk })
    child.stderr.on('data', (chunk) => { stderr += chunk })
    child.once('error', (error) => finish({ ok: false, available: true, engine: 'Microsoft CalculatorEngine', error: error.message }))
    child.once('close', (code) => {
      const responseLine = stdout.split(/\r?\n/).map((line) => line.trim()).find(Boolean)
      if (!responseLine) {
        finish({ ok: false, available: true, engine: 'Microsoft CalculatorEngine', error: stderr.trim() || `native-engine-exit-${code}` })
        return
      }
      try {
        finish({ available: true, engine: 'Microsoft CalculatorEngine', ...JSON.parse(responseLine) })
      } catch {
        finish({ ok: false, available: true, engine: 'Microsoft CalculatorEngine', error: 'native-engine-invalid-response' })
      }
    })
    child.stdin.end(`${JSON.stringify({ protocol: 1, ...request })}\n`, 'utf8')
  })
}

function registerCalculatorEngineIpc({ app, ipcMain }) {
  ipcMain.handle('studyflow:calculator:status', () => publicStatus(app))
  ipcMain.handle('studyflow:calculator:evaluate', (_event, input) => {
    const expression = String(input?.expression || '').trim().slice(0, 4096)
    const mode = ['standard', 'scientific', 'programmer'].includes(input?.mode) ? input.mode : 'standard'
    if (!expression) return { ok: true, available: Boolean(resolveEngine(app)), engine: 'Microsoft CalculatorEngine', result: '0', expression: '' }
    return invokeEngine(app, { action: 'evaluate', expression, mode })
  })
}

module.exports = { registerCalculatorEngineIpc }
