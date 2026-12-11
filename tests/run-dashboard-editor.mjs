import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

// Own the test server lifecycle; never reuse a user's browser or persistent data.
const root = fileURLToPath(new URL('../', import.meta.url))
// Vite treats port 0 as its default port, not an ephemeral OS-assigned port.
// Pick a separate range and allow Vite to find an unused port without stopping a user's server.
const server = await createServer({ root, cacheDir: 'tests/artifacts/vite-qa-cache', logLevel: 'error', server: { host: '127.0.0.1', port: 5197, strictPort: false, open: false } })
try {
  await server.listen()
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') throw new Error('No local test server address')
  const origin = 'http://127.0.0.1:' + address.port
  const response = await fetch(origin, { signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw new Error('Test server returned HTTP ' + response.status)
  await response.text()
  console.log('Local test server ready at ' + origin)
  const exitCode = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [process.env.STUDY_TEST_SCRIPT || 'tests/dashboard-editor.mjs'], {
      cwd: root,
      env: { ...process.env, STUDY_TEST_URL: origin },
      stdio: 'inherit',
      windowsHide: true,
    })
    child.on('error', reject)
    child.on('exit', code => resolve(code ?? 1))
  })
  process.exitCode = exitCode
} finally {
  await server.close()
}
