// Unit test: real Firebase provider constructors, mocked popup and account persistence.
// Run with: node --experimental-vm-modules tests/account-providers.mjs
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createContext, SourceTextModule, SyntheticModule } from 'node:vm'
import ts from 'typescript'
import * as sdk from 'firebase/auth'

let native = false, popupError, readyError, discordCalls = 0
let enabled = ['github']
const calls = [], accepted = [], user = { uid: 'test-github-uid', email: null }
const auth = { test: true }, ready = { account: { id: user.uid }, profiles: [] }
const context = createContext({ Error })
const dependencies = {
  'firebase/auth': { ...sdk, signInWithPopup: async (firebaseAuth, provider) => {
    calls.push({ auth: firebaseAuth, provider })
    if (popupError) throw popupError
    return { user }
  } },
  './firebase': { firebaseAuth: auth },
  './sync': {
    friendlyFirebaseError: error => `friendly:${error.code || error.message}`,
    readyLoginForFirebaseUser: async authenticated => {
      accepted.push(authenticated)
      if (readyError) throw readyError
      return ready
    },
  },
  './discordAuth': { signInWithDiscord: async () => { discordCalls++; return ready } },
  './accountProviders': { availableAccountProviders: () => enabled.map(id => ({ id })) },
  '@capacitor/core': { Capacitor: { isNativePlatform: () => native } },
}
const source = await readFile(new URL('../src/services/accountAuth.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 } }).outputText
const module = new SourceTextModule(compiled, { context })
await module.link(specifier => {
  const exports = dependencies[specifier]
  assert.ok(exports, `Unexpected dependency: ${specifier}`)
  return new SyntheticModule(Object.keys(exports), function () {
    for (const [name, value] of Object.entries(exports)) this.setExport(name, value)
  }, { context })
})
await module.evaluate()
const { signInWithGitHub, signInWithAccountProvider } = module.namespace

assert.equal(await signInWithGitHub(), ready)
assert.equal(calls[0].auth, auth)
assert.ok(calls[0].provider instanceof sdk.GithubAuthProvider)
assert.equal(calls[0].provider.providerId, 'github.com')
assert.ok(calls[0].provider.getScopes().every(scope => scope === 'user:email'), 'Identity scopes only')
assert.deepEqual(accepted, [user], 'Use authenticated Firebase user, including when email is private')
await signInWithAccountProvider('github')
for (const provider of ['facebook', 'microsoft', 'x', 'discord']) await assert.rejects(signInWithAccountProvider(provider), /недоступен/)
assert.equal(calls.length, 2, 'Unavailable providers never start an OAuth request')
enabled = ['github', 'facebook', 'discord']
await assert.rejects(signInWithAccountProvider('facebook'), /отложено/)
await assert.rejects(module.namespace.signInWithFacebook(), /отложено/)
assert.deepEqual(calls.map(call => call.provider.providerId), ['github.com', 'github.com'], 'Deferred Facebook never opens a popup even with stale provider configuration')
await signInWithAccountProvider('discord')
assert.equal(discordCalls, 1)

for (const code of ['auth/operation-not-allowed', 'auth/popup-closed-by-user', 'auth/popup-blocked', 'auth/account-exists-with-different-credential']) {
  popupError = { code }
  const count = accepted.length
  await assert.rejects(signInWithGitHub(), { message: `friendly:${code}` })
  assert.equal(accepted.length, count, 'Failed sign-in never prepares or links a profile')
}
popupError = undefined
readyError = new Error('profile-unavailable')
await assert.rejects(signInWithGitHub(), { message: 'friendly:profile-unavailable' })
readyError = undefined
native = true
const count = calls.length
await assert.rejects(signInWithGitHub(), /Android/)
assert.equal(calls.length, count, 'Unsupported Android flow does not open a WebView popup')
const configSource = await readFile(new URL('../src/services/accountProviders.ts', import.meta.url), 'utf8')
const env = {}
const configModule = new SourceTextModule(ts.transpileModule(configSource, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText, { context, initializeImportMeta: meta => { meta.env = env } })
await configModule.link(() => new SyntheticModule(['Capacitor'], function () { this.setExport('Capacitor', { isNativePlatform: () => native }) }, { context }))
await configModule.evaluate()
const visible = () => Array.from(configModule.namespace.availableAccountProviders(), item => item.id)
assert.deepEqual(visible(), [], 'No unsupported native providers')
native = false
assert.deepEqual(visible(), ['github'])
env.VITE_FACEBOOK_AUTH_ENABLED = 'true'
assert.deepEqual(visible(), ['github'], 'Old Facebook enable flag is ignored')
env.VITE_DISCORD_AUTH_ENABLED = 'true'
assert.deepEqual(visible(), ['github'], 'Discord also requires a configured endpoint')
env.VITE_DISCORD_AUTH_URL = 'https://example.test/oauth'
assert.deepEqual(visible(), ['github', 'discord'])
console.log('PASS: identity-only GitHub, UID handoff, cancelled/failed sign-in, account collision, unavailable providers blocked, optional providers gated, unsupported Android hidden. Mocked OAuth; no live sign-in.')
