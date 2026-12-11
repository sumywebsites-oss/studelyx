import Dexie, { type EntityTable } from 'dexie'
import type { NativeDownload } from './nativeDownloads'

interface WebDownloadRecord extends NativeDownload {
  createdAt: string
  data?: Blob
}

class WebDownloadsDatabase extends Dexie {
  items!: EntityTable<WebDownloadRecord, 'id'>

  constructor() {
    super('StudelyxDownloads')
    this.version(1).stores({ items: 'id, createdAt, status' })
  }
}

const webDownloads = new WebDownloadsDatabase()
let nextId = Date.now()

export async function startWebDownload(url: string) {
  const id = nextId++
  const createdAt = new Date().toISOString()
  const initial: WebDownloadRecord = {
    id,
    title: fileNameFromUrl(url),
    description: url,
    mimeType: '',
    localUri: '',
    totalBytes: 0,
    receivedBytes: 0,
    progress: 0,
    status: 'pending',
    reason: 0,
    createdAt,
  }
  await webDownloads.items.put(initial)
  void runDownload(initial)
  return { id }
}

export async function listWebDownloads() {
  const rows = await webDownloads.items.orderBy('createdAt').reverse().toArray()
  return { downloads: rows.map(({ data: _data, createdAt: _createdAt, ...item }) => item) }
}

export async function readWebDownload(id: number) {
  const item = await webDownloads.items.get(id)
  if (!item?.data || item.status !== 'successful') throw new Error('Downloaded file was not found')
  return { name: item.title, mimeType: item.mimeType || item.data.type || 'application/octet-stream', data: await item.data.arrayBuffer() }
}

export async function openWebDownload(id: number) {
  const item = await webDownloads.items.get(id)
  if (!item?.data || item.status !== 'successful') throw new Error('Downloaded file was not found')
  const objectUrl = URL.createObjectURL(item.data)
  const link = document.createElement('a')
  link.href = objectUrl
  if (item.mimeType.includes('pdf') || item.title.toLocaleLowerCase().endsWith('.pdf')) {
    link.target = '_blank'
    link.rel = 'noreferrer'
  } else link.download = item.title
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
}

export async function removeWebDownload(id: number) {
  await webDownloads.items.delete(id)
}

async function runDownload(record: WebDownloadRecord) {
  try {
    await webDownloads.items.update(record.id, { status: 'running' })
    const response = await fetch(record.description)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const totalBytes = Number(response.headers.get('content-length')) || 0
    const mimeType = response.headers.get('content-type')?.split(';')[0] || 'application/octet-stream'
    const title = fileNameFromHeaders(response, record.description)
    if (!response.body) {
      const data = await response.blob()
      await webDownloads.items.update(record.id, { title, mimeType, totalBytes: data.size, receivedBytes: data.size, progress: 100, status: 'successful', data })
      return
    }
    const reader = response.body.getReader()
    const chunks: BlobPart[] = []
    let receivedBytes = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      receivedBytes += value.byteLength
      await webDownloads.items.update(record.id, { title, mimeType, totalBytes, receivedBytes, progress: totalBytes ? Math.min(99, Math.round((receivedBytes / totalBytes) * 100)) : 0 })
    }
    const data = new Blob(chunks, { type: mimeType })
    await webDownloads.items.update(record.id, { title, mimeType, totalBytes: totalBytes || data.size, receivedBytes: data.size, progress: 100, status: 'successful', data })
  } catch {
    await webDownloads.items.update(record.id, { status: 'failed', reason: 1 })
  }
}

function fileNameFromHeaders(response: Response, url: string) {
  const disposition = response.headers.get('content-disposition') || ''
  const utfName = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
  const plainName = disposition.match(/filename="?([^";]+)"?/i)?.[1]
  return cleanFileName(decodeName(utfName || plainName || fileNameFromUrl(url)))
}

function fileNameFromUrl(value: string) {
  try {
    const url = new URL(value, window.location.href)
    const remote = url.searchParams.get('url')
    if (remote) return fileNameFromUrl(decodeName(remote))
    return cleanFileName(decodeName(url.pathname.split('/').pop() || 'download'))
  } catch { return 'download' }
}

function decodeName(value: string) {
  try { return decodeURIComponent(value) } catch { return value }
}

function cleanFileName(value: string) {
  return value.replace(/[<>:"/\\|?*]/g, '_').trim().slice(0, 180) || 'download'
}
