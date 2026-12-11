// Real Auth emulator + application service; never connects to the production project.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createContext, SourceTextModule, SyntheticModule } from 'node:vm'
import ts from 'typescript'
import { initializeApp, deleteApp } from 'firebase/app'
import * as sdk from 'firebase/auth'

const projectId = 'demo-studelyx-email', origin = 'http://127.0.0.1:9097'
assert.ok(projectId.startsWith('demo-'))
const nativeFetch = globalThis.fetch
globalThis.fetch = (input, options) => {
  const url = new URL(typeof input === 'string' ? input : input.url || input)
  assert.equal(url.origin, origin, 'Email test may only contact the local Auth emulator')
  return nativeFetch(input, options)
}
const app = initializeApp({ projectId, apiKey: 'fake-test-key', authDomain: `${projectId}.firebaseapp.com` }, `email-test-${Date.now()}`)
const auth = sdk.getAuth(app)
sdk.connectAuthEmulator(auth, origin, { disableWarnings: true })
const context = createContext({ Error, Date, Number })
const dependencies = {
  'firebase/auth': sdk,
  '@capacitor/core': { Capacitor: { isNativePlatform: () => false } },
  './firebase': { firebaseAuth: auth },
}
const source = await readFile(new URL('../src/services/accountEmail.ts', import.meta.url), 'utf8')
const module = new SourceTextModule(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 } }).outputText, { context })
await module.link(specifier => {
  const exports = dependencies[specifier]
  assert.ok(exports, `Unexpected dependency ${specifier}`)
  return new SyntheticModule(Object.keys(exports), function () { for (const [name, value] of Object.entries(exports)) this.setExport(name, value) }, { context })
})
await module.evaluate()
const service = module.namespace
const run = Date.now().toString(36), initialEmail = `initial.${run}@example.test`, nextEmail = `new.${run}@example.test`
const password = 'Only-for-local-test-123!', changedPassword = 'Only-for-local-test-456!'
async function codes() { return (await (await fetch(`${origin}/emulator/v1/projects/${projectId}/oobCodes`)).json()).oobCodes || [] }
function fakeGoogleToken(email) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: `google-${run}-${email}`, email, email_verified: true, iss: 'https://accounts.google.com', aud: 'demo-client', iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 })}.`
}
try {
  const user = (await sdk.signInWithCredential(auth, sdk.GoogleAuthProvider.credential(fakeGoogleToken(initialEmail)))).user
  const uid = user.uid
  let state = await service.loadAccountEmail(uid, 'ru')
  assert.equal(state.email, initialEmail); assert.equal(state.hasPassword, false); assert.equal(state.verified, true)
  await assert.rejects(service.loadAccountEmail('other-uid', 'ru'), /именно/)
  await assert.rejects(service.addAccountEmailPassword(uid, 'short', 'short', 'ru'), /8/)
  await assert.rejects(service.addAccountEmailPassword(uid, password, 'different', 'ru'), /совпадают/)
  await service.requestAccountEmail(uid, nextEmail, 'ru')
  assert.equal(auth.currentUser.email, initialEmail, 'Sending email must not update identity or address')
  const changeCode = (await codes()).findLast(item => item.requestType === 'VERIFY_AND_CHANGE_EMAIL' && item.newEmail === nextEmail)
  assert.ok(changeCode, 'Verification/change message exists in the emulator')
  await sdk.applyActionCode(auth, changeCode.oobCode)
  state = await service.loadAccountEmail(uid, 'ru')
  assert.equal(state.email, nextEmail); assert.equal(state.verified, true); assert.equal(auth.currentUser.uid, uid)
  state = await service.addAccountEmailPassword(uid, password, password, 'ru')
  assert.equal(state.hasPassword, true); assert.equal(auth.currentUser.uid, uid, 'Adding password preserves Firebase UID')
  await assert.rejects(service.addAccountEmailPassword(uid, password, password, 'ru'), /уже включён/)
  await sdk.signOut(auth)
  await assert.rejects(service.loadAccountEmail(uid, 'ru'), /именно/)
  assert.equal((await sdk.signInWithEmailAndPassword(auth, nextEmail, password)).user.uid, uid, 'New email method opens the original account')
  await service.confirmAccountSession(uid, 'password', password, 'ru')
  await assert.rejects(service.confirmAccountSession(uid, 'password', 'incorrect-password', 'ru'))
  await service.resetCloudPassword(`  ${nextEmail}  `, 'uk')
  const resetCode = (await codes()).findLast(item => item.requestType === 'PASSWORD_RESET' && item.email === nextEmail)
  assert.ok(resetCode)
  await sdk.confirmPasswordReset(auth, resetCode.oobCode, changedPassword)
  await sdk.signOut(auth)
  assert.equal((await sdk.signInWithEmailAndPassword(auth, nextEmail, changedPassword)).user.uid, uid)
  await service.resetCloudPassword(`missing.${run}@example.test`, 'ru')
  await assert.rejects(service.resetCloudPassword('bad-address', 'ru'), /корректный/)
  const other = (await sdk.createUserWithEmailAndPassword(auth, `other.${run}@example.test`, password)).user
  await assert.rejects(service.requestAccountEmail(uid, nextEmail, 'ru'), /именно/)
  assert.equal(auth.currentUser.uid, other.uid, 'Mismatched profile cannot mutate the current account')
  await sdk.signOut(auth)
  const guest = (await sdk.signInAnonymously(auth)).user
  await assert.rejects(service.requestAccountEmail(guest.uid, `guest.${run}@example.test`, 'ru'), /Гостю/)
  console.log('PASS: real local Auth emulator, social UID preserved by verified email change + password linking, email login, reset roundtrip, no account enumeration, mismatched UID/guest rejected; no real messages or production writes.')
} finally {
  await sdk.signOut(auth)
  await deleteApp(app)
  globalThis.fetch = nativeFetch
}
