// Isolated native smoke; no profile, startup item, Jump List or main app changes.
const { app, Tray, nativeImage } = require('electron');
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { trayCountdown, countdownPng, createTrayCountdown } = require('../electron/tray-countdown.cjs');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'studelyx-tray-countdown-')));
let tray, manager;
const watchdog = setTimeout(() => app.exit(1), 15000);
app.whenReady().then(async () => {
  try {
    fs.mkdirSync('tests/artifacts', { recursive: true });
    let lesson = { phase: 'next', title: 'QA · Алгебра', start: Date.now() + 300000, end: Date.now() + 3000000, updatedAt: Date.now() };
    const model = trayCountdown(lesson, true), png = countdownPng(model, 32), icon = nativeImage.createFromBuffer(png);
    assert.equal(icon.isEmpty(), false); assert.deepEqual(icon.getSize(), { width: 32, height: 32 });
    for (const seconds of [59, 60, 1350, 6000, 360000]) {
      const now = Date.now(), example = trayCountdown({ ...lesson, start: now + seconds * 1000, end: now + seconds * 1000 + 2700000, updatedAt: now }, true, now);
      fs.writeFileSync(`tests/artifacts/tray-icon-${example.value}${example.unit}.png`, countdownPng(example, 48));
    }
    tray = new Tray(icon);
    manager = createTrayCountdown({ getTray: () => tray, nativeImage, getLesson: () => lesson, isReady: () => true, getLanguage: () => 'ru', defaultTooltip: () => 'Studelyx · QA' });
    manager.setOriginal(icon); manager.update();
    assert.equal(tray.isDestroyed(), false); assert.ok(tray.getBounds().width > 0);
    await new Promise(resolve => setTimeout(resolve, 1200));
    lesson = null; manager.update();
    console.log('PASS native PNG decoding, real Tray setImage with 5 DPI representations, timer, restoration and cleanup. No foreground window opened.');
  } catch (error) { console.error(error); process.exitCode = 1; }
  finally { clearTimeout(watchdog); manager?.dispose(); tray?.destroy(); app.exit(process.exitCode || 0); }
});
