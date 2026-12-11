import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8')
const [background, community, settings, admin, onboarding, worker, socialClient, friendsHub, news, packageText] = await Promise.all([
  read('src/components/DesktopBackgroundCard.tsx'),
  read('src/pages/CommunityPage.tsx'),
  read('src/pages/SettingsPage.tsx'),
  read('src/pages/AdminPage.tsx'),
  read('src/pages/OnboardingPage.tsx'),
  read('workers/community/src/worker.js'),
  read('src/services/socialBackend.ts'),
  read('src/components/FriendRequestsPanel.tsx'),
  read('src/pages/NewsPage.tsx'),
  read('package.json'),
])
const packageMetadata = JSON.parse(packageText)

const regularBackground = background.slice(0, background.indexOf('export function TraySandbox'))
assert.doesNotMatch(regularBackground, /<TraySandbox\b/, 'Regular settings must not render the tray simulator')
assert.match(background, /export function TraySandbox/, 'Admin laboratory keeps the tray simulator')

assert.doesNotMatch(community, /socialUserId\(selectedProfile\.uid\)/, 'Public community profile must not expose the persistent ID')
assert.match(settings, /socialUserId\(firebaseAuth\.currentUser\.uid\)/, 'Own settings expose the persistent ID')

assert.match(admin, /if \(!authorized\) return <Navigate to="\/" replace \/>/, 'Unauthorized developer route is hidden')
assert.doesNotMatch(settings, /className="secondary-button about-admin-link"/, 'Regular settings have no visible developer-center link')
for (const phrase of ['центр разработчика', 'центр розробника', 'developer center', 'studelyx admin']) {
  assert.ok(settings.includes(`"${phrase}"`), `Admin-only settings search phrase: ${phrase}`)
}

assert.match(settings, /update-backup-warning/, 'Update dialog warns about a local backup')
assert.match(onboarding, /policyAccepted/, 'Registration tracks community policy acknowledgement')
assert.match(onboarding, /authMode === 'register' && !policyAccepted/, 'Cloud registration is gated by acknowledgement')

assert.ok(worker.indexOf("const auth = await this.auth.verify") < worker.indexOf("this.limit('read-budget'"), 'Shared read budget is charged only after authentication')
assert.match(worker, /ALLOW_LOOPBACK_ORIGINS/, 'Installed Windows loopback origins are supported explicitly')
assert.doesNotMatch(socialClient, /httpsCallable/, 'Free Worker endpoint has no paid callable fallback')
assert.equal(packageMetadata.version, '1.5.0-rc.1', 'Internal SemVer stays newer than the historical 1.4.0 release')
assert.equal(packageMetadata.studelyxDisplayVersion, '1.0.5 RC1', 'User-facing release version is 1.0.5 RC1')
assert.match(settings, /id: "v105rc1"[\s\S]*current: true/, 'RC1 is the current in-app changelog entry')
assert.match(friendsHub, /type Tab = 'friends' \| 'requests' \| 'add' \| 'groups' \| 'blocked'/, 'Friends hub includes groups')
assert.match(friendsHub, /\/news\?groupAction=create/, 'Groups tab opens group creation directly')
assert.match(news, /searchParams\.get\("groupAction"\)/, 'News page handles direct group actions')

console.log('PASS: RC1 versioning, service controls, private ID placement, hidden developer entry, update backup warning, registration policy gate and unified friends/groups hub.')
