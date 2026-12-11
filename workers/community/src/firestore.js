import { SocialError } from './errors.js'

export class Stamp {
  constructor(value) { this.value = value }
  toMillis() { return Date.parse(this.value) }
  toDate() { return new Date(this.value) }
}
export function encode(value) {
  if (value === null) return { nullValue: null }
  if (value instanceof Stamp) return { timestampValue: value.value }
  if (typeof value === 'string') return { stringValue: value }
  if (typeof value === 'boolean') return { booleanValue: value }
  if (typeof value === 'number' && Number.isFinite(value)) return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } }
  if (value && typeof value === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).map(([k, v]) => [k, encode(v)])) } }
  throw new Error('Unsupported Firestore value')
}
export function decode(value) {
  if ('nullValue' in value) return null
  if ('stringValue' in value) return value.stringValue
  if ('booleanValue' in value) return value.booleanValue
  if ('integerValue' in value) return Number(value.integerValue)
  if ('doubleValue' in value) return value.doubleValue
  if ('timestampValue' in value) return new Stamp(value.timestampValue)
  if ('arrayValue' in value) return (value.arrayValue.values || []).map(decode)
  if ('mapValue' in value) return Object.fromEntries(Object.entries(value.mapValue.fields || {}).map(([k, v]) => [k, decode(v)]))
  throw new Error('Unsupported Firestore value')
}
const roots = new Set([
  'publicProfiles', 'usernames', 'usernameClaims', 'friendRequests',
  'socialBlocks', 'moderationStates', 'moderationEvents', 'socialAudit',
  'socialTrash', 'socialReports', 'spaces', 'spaceInvites', 'appContent',
  'supportReports',
])
const children = {
  publicProfiles: new Set(['posts', 'comments', 'reputation']),
  appContent: new Set(['comments', 'reactions']),
  spaces: new Set(['members', 'news']),
}
export function createFirestore({ project, token, fetchFn = fetch }) {
  const base = `projects/${project}/databases/(default)/documents`
  function path(value, document = true) {
    const parts = value.split('/')
    const valid = parts.every(p => /^[A-Za-z0-9_.-]{1,128}$/.test(p))
    const root = valid && roots.has(parts[0])
    const direct = root && parts.length === (document ? 2 : 1)
    const nested = root && parts.length === (document ? 4 : 3) && children[parts[0]]?.has(parts[2])
    if (!direct && !nested) throw new Error('Non-social path rejected')
    return base + '/' + value
  }
  async function request(suffix, body, missing = false, conditionalCommit = false, method) {
    const response = await fetchFn('https://firestore.googleapis.com/v1/' + base + suffix, {
      method: method || (body === undefined ? 'GET' : 'POST'), redirect: 'manual', headers: { Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(15000),
    })
    if (missing && response.status === 404) return null
    if (!response.ok) {
      const body = await response.json().catch(() => ({}))
      if (body.error?.status === 'ABORTED' || (conditionalCommit && ['FAILED_PRECONDITION', 'ALREADY_EXISTS'].includes(body.error?.status))) throw Object.assign(new Error('Transaction contention'), { aborted: true })
      const error = new SocialError('unavailable', 'Сервіс спільноти тимчасово недоступний. Спробуйте пізніше.', 503)
      // Safe operation/status only: never documents, usernames, tokens or raw errors.
      const operation = suffix.startsWith(':') ? suffix.slice(1) : 'get'
      error.diagnostic = 'firestore-' + operation + '-' + response.status + '-' + String(body.error?.status || 'UNKNOWN').replace(/[^A-Z_]/g, '').slice(0, 40)
      throw error
    }
    return response.json()
  }
  function snapshot(document) {
    if (!document) return null
    return { ...decode({ mapValue: { fields: document.fields || {} } }), id: document.name.slice(document.name.lastIndexOf('/') + 1) }
  }
  function record(reads, name, document) {
    if (!reads) return
    const version = document?.updateTime || null
    if (document && !version) throw new Error('Missing document version')
    if (reads.has(name) && reads.get(name) !== version) throw Object.assign(new Error('Read version changed'), { aborted: true })
    reads.set(name, version)
  }
  const get = async (value, reads) => {
    const name = path(value), document = await request('/' + value, undefined, true)
    record(reads, name, document)
    return snapshot(document)
  }
  const query = async (collection, filters = [], limit = 25, reads) => {
    path(collection, false)
    if (!Number.isInteger(limit) || limit < 1 || limit > 201) throw new Error('Unbounded query rejected')
    const where = filters.map(([fieldPath, op, value]) => ({ fieldFilter: { field: { fieldPath }, op, value: encode(value) } }))
    const result = await request(':runQuery', { structuredQuery: { from: [{ collectionId: collection }], limit,
      ...(where.length ? { where: where.length === 1 ? where[0] : { compositeFilter: { op: 'AND', filters: where } } } : {}) } })
    return result.filter(row => row.document).map(row => { record(reads, row.document.name, row.document); return snapshot(row.document) })
  }
  return {
    get, query,
    async list(value, limit = 200) {
      path(value, false)
      if (!Number.isInteger(limit) || limit < 1 || limit > 500) throw new Error('Invalid list size')
      const result = await request('/' + value + '?pageSize=' + limit, undefined, false, false, 'GET')
      return (result.documents || []).map(snapshot)
    },
    async getMany(values, fields) {
      if (!values.length) return []
      if (values.length > 201 || new Set(values).size !== values.length) throw new Error('Invalid batch size')
      const names = values.map(value => path(value))
      const rows = await request(':batchGet', { documents: names, ...(fields ? { mask: { fieldPaths: fields } } : {}) })
      const byName = new Map(rows.flatMap(row => row.found ? [[row.found.name, snapshot(row.found)]] : row.missing ? [[row.missing, null]] : []))
      if (names.some(name => !byName.has(name))) throw new Error('Incomplete batch read')
      return names.map(name => byName.get(name))
    },
    async transaction(work) {
      for (let attempt = 0; attempt < 4; attempt++) {
        // Firebase ID tokens use optimistic transactions, as the web SDK does:
        // atomic Commit with updateTime/exists preconditions plus read verifies.
        // No IAM-only BeginTransaction and no broader server privileges.
        const reads = new Map(), writes = [], written = new Set()
        const checkReads = () => { if (writes.length) throw new Error('Transaction reads must precede writes') }
        const precondition = name => reads.get(name) === null ? { exists: false } : { updateTime: reads.get(name) }
        const write = (name, data) => {
          if (!reads.has(name) || written.has(name)) throw new Error('Every write requires one prior document read')
          written.add(name); writes.push({ ...data, currentDocument: precondition(name) })
        }
        const tx = {
          get: value => { checkReads(); return get(value, reads) },
          query: (collection, filters, limit) => { checkReads(); return query(collection, filters, limit, reads) },
          set: (value, data, fields) => {
            const name = path(value)
            if (fields && reads.get(name) === null) throw new Error('Cannot update a missing document')
            write(name, { update: { name, fields: encode(data).mapValue.fields }, ...(fields ? { updateMask: { fieldPaths: fields } } : {}) })
          },
          delete: value => { const name = path(value); write(name, { delete: name }) },
        }
        try {
          const result = await work(tx)
          for (const name of reads.keys()) if (!written.has(name)) writes.push({ verify: name, currentDocument: precondition(name) })
          if (writes.length) await request(':commit', { writes }, false, true)
          return result
        } catch (error) {
          if (!error.aborted || attempt === 3) throw error
          await new Promise(resolve => setTimeout(resolve, 40 * (2 ** attempt) + Math.floor(Math.random() * 40)))
        }
      }
    },
    async deleteMany(values) {
      if (!Array.isArray(values) || values.length < 1 || values.length > 500 || new Set(values).size !== values.length) throw new Error('Invalid delete batch')
      const writes = values.map(value => ({ delete: path(value) }))
      await request(':commit', { writes })
    },
  }
}
