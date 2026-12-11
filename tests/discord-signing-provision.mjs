import assert from 'node:assert/strict'
import { provisionSigningKey, target } from '../tools/provision-discord-signing-key.mjs'

const keyId = 'a'.repeat(40)
const secret = JSON.stringify({ type: 'service_account', project_id: target.project, client_email: target.email,
  private_key_id: keyId, private_key: '-----BEGIN PRIVATE KEY-----\nTEST-ONLY-SECRET\n-----END PRIVATE KEY-----' })
function fixture(options = {}) {
  const calls = [], logs = []
  let uploaded = false
  const settings = { bindings: [
    { name: 'AUTH_ENABLED', type: 'plain_text', text: options.enabled ? 'true' : 'false' },
    { name: 'DISCORD_CLIENT_ID', type: 'plain_text', text: options.wrongClient ? 'other' : target.clientId },
    { name: 'FIREBASE_PROJECT_ID', type: 'plain_text', text: options.wrongProject ? 'other' : target.project },
  ] }
  const google = async (url, method = 'GET', body) => {
    calls.push({ url, method })
    if (url.includes('billingInfo')) return { billingEnabled: !!options.paid }
    if (url.includes(':testIamPermissions')) return { permissions: ['iam.serviceAccountKeys.create', ...(options.noRollbackPermission ? [] : ['iam.serviceAccountKeys.delete']), 'iam.serviceAccountKeys.list'] }
    if (url.includes(':getIamPolicy')) return { bindings: [{ role: target.role, members: [`serviceAccount:${target.email}`] }] }
    if (url.includes('/roles/')) return { name: target.role, stage: 'GA', includedPermissions: ['firebaseauth.users.create', 'firebaseauth.users.get', ...(options.broadRole ? ['firebaseauth.users.delete'] : [])] }
    if (method === 'DELETE') { if (options.revokeFails) throw new Error(secret); return {} }
    if (method === 'POST' && url.endsWith('/keys')) {
      assert.deepEqual(body, { privateKeyType: 'TYPE_GOOGLE_CREDENTIALS_FILE', keyAlgorithm: 'KEY_ALG_RSA_2048' })
      return { name: `projects/${target.project}/serviceAccounts/1234567890/keys/${keyId}`, privateKeyData: Buffer.from(secret).toString('base64') }
    }
    if (url.includes('/keys?')) return { keys: options.existingKey ? [{ name: 'existing', keyType: 'USER_MANAGED' }] : [] }
    return { email: target.email, uniqueId: '1234567890', displayName: 'Studelyx Discord login', disabled: false }
  }
  const cloudflare = async (path, method = 'GET', body) => {
    calls.push({ path, method })
    if (path === 'settings') { if (uploaded && options.finalReadFails) throw new Error(secret); return settings }
    if (method === 'PUT') {
      assert.equal(body.text, secret)
      assert.equal(body.name, target.secret)
      assert.equal(body.type, 'secret_text')
      if (options.uploadFails) throw new Error(secret)
      uploaded = true
      return { name: target.secret, type: 'secret_text' }
    }
    return uploaded || options.existingSecret ? [{ name: target.secret, type: options.wrongSecretType ? 'secret_key' : 'secret_text' }] : []
  }
  return { google, cloudflare, report: message => logs.push(message),
    probe: async value => { assert.equal(value, secret); if (options.probeFails) throw new Error(secret) }, calls, logs }
}

const readonly = fixture()
assert.equal((await provisionSigningKey(readonly)).status, 'ready')
assert(!readonly.calls.some(row => row.url?.endsWith('/keys') && row.method === 'POST'))
for (const options of [{ enabled: true }, { paid: true }, { broadRole: true }, { existingKey: true },
  { wrongProject: true }, { wrongClient: true }, { noRollbackPermission: true }, { existingSecret: true, wrongSecretType: true }]) {
  const f = fixture(options)
  await assert.rejects(provisionSigningKey({ ...f, apply: true }))
  assert(!f.calls.some(row => row.url?.endsWith('/keys') && row.method === 'POST'))
}
const existing = fixture({ existingSecret: true, existingKey: true })
assert.equal((await provisionSigningKey({ ...existing, apply: true })).status, 'already-configured')
assert(!existing.calls.some(row => ['PUT', 'DELETE'].includes(row.method)))
assert(!existing.calls.some(row => row.url?.endsWith('/keys') && row.method === 'POST'))
const success = fixture()
assert.equal((await provisionSigningKey({ ...success, apply: true })).status, 'configured')
assert.equal(success.calls.filter(row => row.method === 'PUT').length, 1)
assert(!success.calls.some(row => row.method === 'DELETE'))
const finalRead = fixture({ finalReadFails: true })
await assert.rejects(provisionSigningKey({ ...finalRead, apply: true }), /Key retained/)
assert(!finalRead.calls.some(row => row.method === 'DELETE'))
for (const options of [{ probeFails: true }, { uploadFails: true }]) {
  const f = fixture(options)
  await assert.rejects(provisionSigningKey({ ...f, apply: true }), /new key revoked/)
  assert.deepEqual(f.calls.filter(row => row.method === 'DELETE'), [{ method: 'DELETE',
    url: `https://iam.googleapis.com/v1/projects/${target.project}/serviceAccounts/${target.email}/keys/${keyId}` }])
  assert(!f.logs.join('\n').includes('TEST-ONLY-SECRET'))
}
const revoke = fixture({ probeFails: true, revokeFails: true })
await assert.rejects(provisionSigningKey({ ...revoke, apply: true }), /revocation unconfirmed/)
assert(!revoke.logs.join('\n').includes('TEST-ONLY-SECRET'))
console.log('Signing-key provisioning: read-only default, pinned target, least privilege, no overwrite/rotation, exact-key rollback and redaction passed. All provider calls mocked.')
