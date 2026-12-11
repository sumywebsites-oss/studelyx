/** Bounded, abortable loading. No model code or arbitrary external URLs execute. */
export async function loadAnatomyAsset(url: string, expected: { bytes: number; sha256: string }, signal: AbortSignal, progress: (value: number) => void): Promise<ArrayBuffer> {
  if (expected.bytes < 20 || expected.bytes > 32 * 1024 * 1024 || !/^[a-f0-9]{64}$/.test(expected.sha256)) throw Error('Invalid anatomy asset manifest')
  const response = await fetch(url, { signal, cache: 'no-cache' })
  if (!response.ok) throw Error('Model download failed')
  const output = new Uint8Array(expected.bytes)
  let count = 0
  if (response.body) {
    const reader = response.body.getReader()
    try {
      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        if (count + value.length > output.length) { await reader.cancel(); throw Error('Unexpected model size') }
        output.set(value, count); count += value.length; progress(Math.round(count / output.length * 95))
      }
    } finally { reader.releaseLock() }
  } else {
    const buffer = new Uint8Array(await response.arrayBuffer())
    if (buffer.length !== output.length) throw Error('Unexpected model size')
    output.set(buffer); count = buffer.length
  }
  if (count !== expected.bytes) throw Error('Incomplete model download')
  signal.throwIfAborted()
  if (!crypto.subtle) throw Error('Secure model verification unavailable')
  const checksum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', output))].map(value => value.toString(16).padStart(2, '0')).join('')
  if (checksum !== expected.sha256) throw Error('Model checksum mismatch')
  signal.throwIfAborted()
  progress(100)
  return output.buffer
}
