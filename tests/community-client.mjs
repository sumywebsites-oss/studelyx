import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const require = createRequire(new URL('../workers/discord-auth/package.json', import.meta.url))
const user = { uid: 'cloud-alice', email: 'alice@example.test', emailVerified: true, isAnonymous: false, getIdToken: async () => 'fixture-only-token' }
const local = { id: 'new-local-profile', name: 'Alice', username: 'alice', grade: 8, publicProfile: true }
const state = { userId: null }
const fixture = globalThis.__communityClientFixture = { user, state, local, links: [{ userId: local.id, accountId: user.uid }], checks: [], writes: [], requests: [], updateUser: () => {} }
const table = values => ({ where: field => ({ equals: value => ({ first: async () => values().find(row => row[field] === value), toArray: async () => values().filter(row => row[field] === value) }) }) })
fixture.db = { syncAccounts: table(() => fixture.links), users: { get: async id => id === local.id ? local : undefined, update: async () => {} }, grades: table(() => []), settings: table(() => []) }
const stubs = {
  'firebase/functions': `export const getFunctions=()=>{}; export const httpsCallable=()=>{throw Error('Paid/unconfigured callable must not be used')}`,
  'firebase/firestore': `const f=globalThis.__communityClientFixture; export const doc=(...args)=>args.slice(1).join('/'); export const getDoc=async()=>({exists:()=>false,data:()=>undefined}); export const setDoc=async(path,data)=>f.writes.push({path,data}); export const updateDoc=()=>{}; export const addDoc=()=>{}; export const collection=()=>{}; export const deleteDoc=()=>{}; export const getDocs=()=>{}; export const limit=()=>{}; export const query=()=>{};`,
  firebase: `const f=globalThis.__communityClientFixture; export const firebaseApp={}; export const firestore={}; export const firebaseAuth={get currentUser(){return f.user}}; export const requireFirebaseUser=async uid=>{if(!f.user||uid&&uid!==f.user.uid)throw Error('Account changed');return f.user}`,
  parentalControl: `const f=globalThis.__communityClientFixture; export const parentalFeatureBlocked=()=>false; export const requireParentalFeature=id=>{f.checks.push(id)}`,
  useAppStore: `export const useAppStore={getState:()=>globalThis.__communityClientFixture.state}`,
  db: `export const db=globalThis.__communityClientFixture.db`,
  ghostMode: `export const effectiveSocialPrivacy=()=>({profileVisibility:'everyone',statisticsVisibility:'nobody',lastSeenVisibility:'nobody',friendRequestVisibility:'everyone',presenceStatus:'online'})`,
}
const bundle = await require('esbuild').build({ absWorkingDir: fileURLToPath(new URL('../', import.meta.url)), stdin: { contents: `export * from './src/services/socialBackend'; export * from './src/services/userDirectory'`, resolveDir: fileURLToPath(new URL('../', import.meta.url)), loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node', define: { 'import.meta.env.VITE_SOCIAL_API_URL': JSON.stringify('https://social.example.test/') }, plugins: [{ name: 'isolated-fixtures', setup(build) {
  build.onResolve({ filter: /.*/ }, args => { const key = args.path.startsWith('firebase/') ? args.path : args.path.split('/').at(-1); if (stubs[key]) return { path: key, namespace: 'fixture' } })
  build.onLoad({ filter: /.*/, namespace: 'fixture' }, args => ({ contents: stubs[args.path], loader: 'js' }))
} }] })
const actualFetch = globalThis.fetch
globalThis.fetch = async (url, options) => {
  assert.equal(String(url), 'https://social.example.test/'); assert.equal(options.credentials, 'omit'); assert.equal(options.redirect, 'error')
  assert.equal(options.headers.Authorization, 'Bearer fixture-only-token')
  const data = JSON.parse(options.body); fixture.requests.push(data)
  fixture.updateUser()
  return new Response(JSON.stringify({ result: { username: data.username } }), { status: 200 })
}
try {
  const client = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'))
  assert.equal((await client.socialUsernameCall('checkUsername', 'alice', user.uid)).username, 'alice')
  await assert.rejects(client.socialCall('friends'), /Гостю/)
  await client.publishLocalProfile(local)
  assert.equal(fixture.checks.at(-1), local.id, 'Onboarding checks new profile, not selected guest')
  assert.equal(fixture.writes[0].path, 'publicProfiles/' + user.uid)
  assert.equal(fixture.writes[0].data.uid, user.uid)
  state.userId = local.id
  await client.socialCall('friends')
  fixture.updateUser = () => { fixture.user = { ...user, uid: 'other-user' } }
  await assert.rejects(client.socialCall('friends'), /Акаунт змінився/)
  fixture.user = { ...user, isAnonymous: true }; fixture.updateUser = () => {}
  const before = fixture.requests.length
  await assert.rejects(client.socialUsernameCall('checkUsername', 'alice', user.uid), /Гостю/)
  assert.equal(fixture.requests.length, before)
  fixture.user = user
  await assert.rejects(client.socialUsernameCall('checkUsername', 'alice', 'different-id'), /Account changed/)
  console.log('PASS: client uses Worker, onboarding publishes the new explicitly linked profile without a selected profile, guests rejected, expected account enforced, account-switch response discarded. Mock-only; no network.')
} finally { globalThis.fetch = actualFetch; delete globalThis.__communityClientFixture }
