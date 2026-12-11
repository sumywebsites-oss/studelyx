const test = require('node:test'), assert = require('node:assert/strict'), { inflateSync } = require('node:zlib');
const { trayCountdown, countdownPng, createTrayCountdown } = require('../electron/tray-countdown.cjs');
const now = 1791800000000;
const next = (seconds = 75) => ({ phase: 'next', title: 'Алгебра', start: now + seconds * 1000, end: now + seconds * 1000 + 2700000, updatedAt: now });

test('tray displays minutes, then seconds, hours/days for distant lessons; tooltip keeps exact time', () => {
  let model = trayCountdown(next(), true, now, 'ru');
  assert.equal(model.value, 2); assert.equal(model.unit, 'm'); assert.equal(model.time, '01:15');
  assert.match(model.tooltip, /до урока\nАлгебра/);
  model = trayCountdown(next(59), true, now, 'uk'); assert.equal(model.value, 59); assert.equal(model.unit, 's');
  model = trayCountdown(next(60), true, now); assert.equal(model.value, 1); assert.equal(model.unit, 'm');
  model = trayCountdown(next(6000), true, now); assert.equal(model.value, 2); assert.equal(model.unit, 'h');
  model = trayCountdown(next(360000), true, now); assert.equal(model.value, 5); assert.equal(model.unit, 'd');
  model = trayCountdown(next(10), true, now + 10000, 'ru');
  assert.equal(model.phase, 'lesson'); assert.equal(model.value, 45); assert.match(model.tooltip, /до конца урока/);
});
test('no false zero or stale/private lesson when finished, locked, reloaded or clock moves backwards', () => {
  const lesson = next();
  for (const time of [now - 1, now + 120000, lesson.end, lesson.end + 1]) assert.equal(trayCountdown(lesson, true, time), null);
  assert.equal(trayCountdown(lesson, false, now), null); assert.equal(trayCountdown(null, true, now), null);
  assert.equal(trayCountdown({ ...lesson, end: NaN }, true, now), null);
  assert.equal(trayCountdown({ ...lesson, phase: 'unknown' }, true, now), null);
});
test('all native icon representations are valid RGBA PNG with visible pixels', () => {
  for (const seconds of [7, 59, 60, 5999, 6000, 360000]) for (const size of [16, 20, 24, 32, 48]) {
    const png = countdownPng(trayCountdown(next(seconds), true, now), size);
    assert.equal(png.subarray(1, 4).toString(), 'PNG'); assert.equal(png.readUInt32BE(16), size); assert.equal(png.readUInt32BE(20), size);
    let offset = 8, data;
    while (offset < png.length) { const length = png.readUInt32BE(offset), type = png.subarray(offset + 4, offset + 8).toString(); if (type === 'IDAT') data = png.subarray(offset + 8, offset + 8 + length); offset += length + 12; }
    const pixels = inflateSync(data); assert.equal(pixels.length, (size * 4 + 1) * size); assert.ok(pixels.includes(255));
  }
});
test('updates actual Tray image, does not reallocate unchanged icon, restores logo and disposes', () => {
  let lesson = next(), ready = true, clock = now, images = [], tooltips = [], created = 0;
  const nativeImage = { createFromBuffer(buffer) { created++; assert.ok(buffer.length); return { addRepresentation() {}, isEmpty: () => false }; } };
  const tray = { isDestroyed: () => false, setImage: image => images.push(image), setToolTip: text => tooltips.push(text) };
  const oldNow = Date.now; Date.now = () => clock;
  const manager = createTrayCountdown({ getTray: () => tray, nativeImage, getLesson: () => lesson, isReady: () => ready, getLanguage: () => 'ru', defaultTooltip: () => 'Studelyx' });
  const logo = {}; manager.setOriginal(logo);
  try {
    manager.update(); assert.equal(images.length, 1); assert.equal(created, 1);
    clock += 1000; manager.update(); assert.equal(images.length, 1); assert.equal(tooltips.length, 2);
    clock += 16000; manager.update(); assert.equal(images.length, 2);
    ready = false; manager.update(); assert.equal(images.at(-1), logo); assert.equal(tooltips.at(-1), 'Studelyx');
    lesson = null; ready = true; manager.update(); assert.equal(images.length, 3);
    manager.dispose(); lesson = next(); manager.update(); assert.equal(images.length, 3);
  } finally { manager.dispose(); Date.now = oldNow; }
});
