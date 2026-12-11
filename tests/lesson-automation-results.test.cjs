const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createAutomationResults} = require('../electron/lesson-automation-results.cjs');
function fixture() {
 const files = new Map(); let time = 1000000000000, failWrite = false;
 const io = {
  statSync: file => ({size: Buffer.byteLength(io.readFileSync(file))}),
  readFileSync: file => {if (!files.has(file)) throw Error('missing'); return files.get(file);},
  writeFileSync: (file, data) => {if (failWrite) throw Error('disk-full'); files.set(file, data);},
  renameSync: (from, to) => {files.set(to, io.readFileSync(from)); files.delete(from);},
 };
 return {open: () => createAutomationResults('qa', {io, now: () => time}), files,
  tick: ms => {time += ms;}, fail: value => {failWrite = value;}};
}
test('last outcome survives restart, is profile-scoped and never stores meeting data', () => {
 const f = fixture(), results = f.open();
 results.record('user-a', {stage: 'left', key: 'private-key', url: 'https://private.test', meetingTitle: 'Secret title', camera: false, leaveAt: 123});
 results.record('user-b', {stage: 'attention', reason: 'exit-warning-missed'});
 const restored = f.open();
 assert.equal(restored.get('user-a').stage, 'left'); assert.equal(restored.get('user-a').previousRun, true);
 assert.equal(restored.get('user-b').reason, 'exit-warning-missed'); assert.equal(restored.get('other'), undefined);
 assert.equal(restored.get(undefined), undefined); assert.equal(restored.get('__proto__'), undefined);
 const saved = [...f.files.values()].join('');
 for (const secret of ['private-key', 'private.test', 'Secret title', 'camera', 'leaveAt']) assert.equal(saved.includes(secret), false, secret);
});
test('a previous unfinished run never appears active or resumes ownership after restart', () => {
 for (const state of [{stage: 'joining'}, {stage: 'leaving'}, {stage: 'leave-warning'}, {stage: 'joined', leaveAt: 123}, {stage: 'lobby', leaveAt: 123}]) {
  const f = fixture(); f.open().record('user', state);
  const result = f.open().get('user'); assert.equal(result.stage, 'attention'); assert.equal(result.reason, 'previous-run-interrupted');
  assert.equal(result.leaveAt, undefined); assert.equal(result.key, undefined);
 }
 const f = fixture(); f.open().record('user', {stage: 'joined'});
 assert.equal(f.open().get('user').stage, 'joined', 'a completed join-only attempt remains a historical result');
});
test('records expire, exclude future timestamps and are capped at 20 profiles', () => {
 const f = fixture(), store = f.open();
 for (let n = 0; n < 25; n++) {store.record('user-' + n, {stage: 'left'}); f.tick(1);}
 const restored = f.open(); assert.equal(restored.get('user-0'), undefined); assert.equal(restored.get('user-24').stage, 'left');
 f.tick(15 * 86400000); assert.equal(restored.get('user-24'), undefined); assert.equal(f.open().get('user-24'), undefined);
 const next = fixture(); next.open().record('user', {stage: 'left'}); next.tick(-1); assert.equal(next.open().get('user'), undefined);
});
test('malformed diagnostics and unsafe fields are ignored without affecting automation', () => {
 const f = fixture(), store = f.open();
 store.record('__proto__', {stage: 'left'}); assert.equal(f.files.size, 0);
 store.record('qa', {stage: '<script>', reason: 'https://private.test'});
 assert.equal(store.get('qa').stage, 'attention'); assert.equal(store.get('qa').reason, undefined);
 const file = [...f.files.keys()][0]; f.files.set(file, '{broken'); assert.equal(f.open().get('qa'), undefined);
 f.files.set(file, 'x'.repeat(70000)); assert.equal(f.open().get('qa'), undefined);
});
test('disk failures keep a clearly unsaved in-memory result and never throw into the runner', () => {
 const f = fixture(), store = f.open(); f.fail(true);
 assert.equal(store.record('qa', {stage: 'attention', reason: 'helper-timeout'}).saved, false);
 assert.equal(store.get('qa').reason, 'helper-timeout'); assert.equal(f.open().get('qa'), undefined);
 f.fail(false); assert.equal(store.record('qa', {stage: 'left'}).saved, true); assert.equal(f.open().get('qa').stage, 'left');
});
