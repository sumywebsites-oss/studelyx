import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const children = []
let stopping = false

function start(label, script, args = []) {
  const child = spawn(process.execPath, [script, ...args], {
    cwd: root,
    env: process.env,
    stdio: 'inherit',
  })
  children.push(child)
  child.once('exit', (code) => {
    if (stopping) return
    console.error(`${label} stopped${code === null ? '' : ` with code ${code}`}`)
    shutdown(code ?? 1)
  })
}

function shutdown(code = 0) {
  if (stopping) return
  stopping = true
  for (const child of children) if (!child.killed) child.kill()
  process.exitCode = code
}

start('Studelyx API', join(root, 'server', 'index.mjs'))
start('Vite', join(root, 'node_modules', 'vite', 'bin', 'vite.js'), ['--host', '127.0.0.1', '--port', '5173'])

process.once('SIGINT', () => shutdown())
process.once('SIGTERM', () => shutdown())
