import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createContext, SourceTextModule, SyntheticModule } from 'node:vm'
import ts from 'typescript'
import * as sdk from 'firebase/auth'

let calls, fault, reloadHook, authTime
const user = { uid: 'owner', email: 'owner@example.test', emailVerified: true, isAnonymous: false, providerData: [{ providerId: 'github.com' }], getIdTokenResult: async () => ({ authTime }) }
const auth = { currentUser: user, authStateReady: async () => {} }
function reset() {
  calls = []; fault = null; reloadHook = null; authTime = new Date().toISOString()
  Object.assign(user, { uid: 'owner', email: 'owner@example.test', emailVerified: true, isAnonymous: false, providerData: [{ providerId: 'github.com' }] })
  auth.currentUser = user
}
const invoke = name => async (...args) => { calls.push({ name, uid: args[0]?.uid }); if (fault) throw fault }
const context = createContext({ Error, Date, Number })
const dependencies = {
  'firebase/auth': { ...sdk,
    reload: async () => { if (reloadHook) reloadHook() },
    updatePassword: async target => { calls.push({ name: 'password', uid: target.uid }); if (fault) throw fault; target.providerData.push({ providerId: 'password' }) },
    sendEmailVerification: invoke('verify'), verifyBeforeUpdateEmail: invoke('changeEmail'),
    reauthenticateWithPopup: invoke('reauth'), reauthenticateWithCredential: invoke('reauthPassword'),
    sendPasswordResetEmail: invoke('reset'),
  },
  './firebase': { firebaseAuth: auth },
  '@capacitor/core': { Capacitor: { isNativePlatform: () => false } },
}
const source = await readFile(new URL('../src/services/accountEmail.ts', import.meta.url), 'utf8')
const module = new SourceTextModule(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 } }).outputText, { context })
await module.link(specifier => {
  const exports = dependencies[specifier]; assert.ok(exports)
  return new SyntheticModule(Object.keys(exports), function () { for (const [name, value] of Object.entries(exports)) this.setExport(name, value) }, { context })
})
await module.evaluate()
const api = module.namespace, password = 'Test-only-password!'
reset()
assert.equal((await api.addAccountEmailPassword('owner', password, password, 'ru')).hasPassword, true)
assert.deepEqual(calls, [{ name: 'password', uid: 'owner' }])
for (const invalidTime of [new Date(Date.now() - 10 * 60_000).toISOString(), new Date(Date.now() + 600_000).toISOString(), 'invalid']) {
  reset(); authTime = invalidTime
  await assert.rejects(api.addAccountEmailPassword('owner', password, password, 'ru'), /подтвердите вход/)
  await assert.rejects(api.requestAccountEmail('owner', 'new@example.test', 'ru'), /подтвердите вход/)
  assert.equal(calls.length, 0)
}
reset(); user.emailVerified = false
await assert.rejects(api.addAccountEmailPassword('owner', password, password, 'ru'), /подтвердите email/)
assert.equal(calls.length, 0)
await api.requestAccountEmail('owner', 'owner@example.test', 'uk')
assert.deepEqual(calls, [{ name: 'verify', uid: 'owner' }]); assert.equal(auth.languageCode, 'uk')
reset(); user.email = null
await assert.rejects(api.addAccountEmailPassword('owner', password, password, 'ru'), /подтвердите email/)
await api.requestAccountEmail('owner', 'new@example.test', 'ru')
assert.equal(user.email, null, 'Pending verification never changes local email')
assert.deepEqual(calls, [{ name: 'changeEmail', uid: 'owner' }])
reset(); user.isAnonymous = true
await assert.rejects(api.requestAccountEmail('owner', 'new@example.test', 'ru'), /Гостю/)
assert.equal(calls.length, 0)
reset(); auth.currentUser = { ...user, uid: 'other' }
await assert.rejects(api.addAccountEmailPassword('owner', password, password, 'ru'), /именно/)
assert.equal(calls.length, 0)
reset(); reloadHook = () => { auth.currentUser = { ...user, uid: 'other' } }
await assert.rejects(api.requestAccountEmail('owner', 'new@example.test', 'ru'), /именно/)
assert.equal(calls.length, 0, 'Account switch during reload prevents writes')
reset(); fault = { code: 'auth/email-already-in-use' }
await assert.rejects(api.requestAccountEmail('owner', 'taken@example.test', 'ru'), /не объединяются/)
assert.equal(auth.currentUser.uid, 'owner')
assert.equal(user.email, 'owner@example.test')
reset(); fault = { code: 'auth/requires-recent-login' }
await assert.rejects(api.addAccountEmailPassword('owner', password, password, 'ru'), /подтвердите вход/)
reset(); fault = { code: 'auth/user-not-found' }
await api.resetCloudPassword('missing@example.test', 'ru')
reset(); fault = { code: 'auth/network-request-failed' }
await assert.rejects(api.resetCloudPassword('owner@example.test', 'ru'), /соединения/)
reset(); fault = { code: 'auth/popup-closed-by-user' }
await assert.rejects(api.confirmAccountSession('owner', 'github.com', '', 'ru'), /отменено/)
assert.equal(auth.currentUser.uid, 'owner')
reset()
await assert.rejects(api.confirmAccountSession('owner', 'google.com', '', 'ru'), /не привязан/)
assert.equal(calls.length, 0)
console.log('PASS: verified/recent owner only, stale/future/invalid authTime, guest and UID race rejection, email collision without merging, secret-free state, cancelled reauth, neutral reset response. SDK boundary mocked.')
