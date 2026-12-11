const { deflateSync } = require('node:zlib');

// The taskbar notification area is only 16 logical pixels wide. Show a legible
// number + unit there; the tooltip and existing tray menu retain exact HH:MM:SS.
function trayCountdown(lesson, ready, now = Date.now(), language = 'uk') {
  if (!ready || !lesson || !['lesson', 'next'].includes(lesson.phase) ||
      ![lesson.start, lesson.end, lesson.updatedAt].every(Number.isFinite) ||
      now < lesson.updatedAt || now - lesson.updatedAt >= 120000 || lesson.end <= lesson.start || now >= lesson.end) return null;
  const phase = now < lesson.start ? 'next' : 'lesson';
  const seconds = Math.ceil(((phase === 'next' ? lesson.start : lesson.end) - now) / 1000);
  const minutes = Math.ceil(seconds / 60), hours = Math.ceil(seconds / 3600);
  const unit = seconds < 60 ? 's' : minutes <= 99 ? 'm' : hours <= 99 ? 'h' : 'd';
  const value = unit === 's' ? seconds : unit === 'm' ? minutes : unit === 'h' ? hours : Math.ceil(seconds / 86400);
  const exact = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  const time = (exact[0] ? exact[0] + ':' : '') + exact.slice(1).map(n => String(n).padStart(2, '0')).join(':');
  const labels = language === 'ru' ? ['до урока', 'до конца урока'] : language === 'uk' ? ['до уроку', 'до кінця уроку'] : ['until lesson', 'until lesson ends'];
  const title = String(lesson.title || '').replace(/[\r\n\t]/g, ' ').slice(0, 55);
  return { phase, value, unit, seconds, time, key: `${phase}:${value}:${unit}`,
    tooltip: `Studelyx · ${time} ${labels[phase === 'next' ? 0 : 1]}\n${title}` };
}

const digits = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
const units = { m: ['00000','11011','10101','10101'], s: ['011','110','011','110'], h: ['100','110','101','101'], d: ['001','011','101','011'] };
function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0); }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(name, data) {
  const type = Buffer.from(name), size = Buffer.alloc(4), checksum = Buffer.alloc(4);
  size.writeUInt32BE(data.length); checksum.writeUInt32BE(crc32(Buffer.concat([type, data])));
  return Buffer.concat([size, type, data, checksum]);
}
function countdownPng(model, size = 32) {
  if (![16, 20, 24, 32, 48].includes(size)) throw Error('Invalid tray icon size');
  const pixels = Array.from({ length: 256 }, () => [0, 0, 0, 0]);
  const accent = model.unit === 's' ? [255, 207, 112, 255] : model.phase === 'lesson' ? [115, 234, 173, 255] : [158, 195, 255, 255];
  const put = (x, y, color) => { if (x >= 0 && x < 16 && y >= 0 && y < 16) pixels[y * 16 + x] = color; };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if ((x < 1 || x > 14) && (y < 1 || y > 14)) continue;
    put(x, y, [17, 26, 40, 255]);
  }
  const text = String(model.value), scale = text.length <= 2 ? 2 : 1;
  const width = text.length * (3 * scale + 1) - 1, left = Math.floor((16 - width) / 2);
  for (let i = 0; i < text.length; i++) for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) {
    if (digits[Number(text[i])]?.[y * 3 + x] !== '1') continue;
    for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) put(left + i * (3 * scale + 1) + x * scale + sx, 1 + y * scale + sy, accent);
  }
  const glyph = units[model.unit];
  glyph.forEach((row, y) => [...row].forEach((bit, x) => { if (bit === '1') put(Math.floor((16 - row.length) / 2) + x, 11 + y, accent); }));
  const scanlines = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const pixel = pixels[Math.floor(y * 16 / size) * 16 + Math.floor(x * 16 / size)];
    scanlines.set(pixel, y * (size * 4 + 1) + 1 + x * 4);
  }
  const header = Buffer.alloc(13); header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(scanlines)), chunk('IEND', Buffer.alloc(0))]);
}

function createTrayCountdown({ getTray, nativeImage, getLesson, isReady, getLanguage, defaultTooltip, log = () => {} }) {
  let original, imageKey = '', tooltip = '', stopped = false, reportedError = false;
  function update() {
    const tray = getTray(); if (stopped || !tray || tray.isDestroyed()) return;
    const model = trayCountdown(getLesson(), isReady(), Date.now(), getLanguage());
    const nextTooltip = model?.tooltip || defaultTooltip();
    if (nextTooltip !== tooltip) { tray.setToolTip(nextTooltip); tooltip = nextTooltip; }
    const nextKey = model?.key || '';
    if (nextKey === imageKey) return;
    try {
      if (model) {
        const image = nativeImage.createFromBuffer(countdownPng(model, 16));
        for (const size of [20, 24, 32, 48]) image.addRepresentation({ scaleFactor: size / 16, buffer: countdownPng(model, size) });
        if (image.isEmpty()) throw Error('Empty countdown icon');
        tray.setImage(image);
      } else if (original) tray.setImage(original);
      imageKey = nextKey; reportedError = false;
    } catch (error) { if (!reportedError) log('Tray countdown failed', error.message); reportedError = true; }
  }
  const timer = setInterval(update, 1000); timer.unref?.();
  return { update, setOriginal(image) { original = image; }, dispose() { stopped = true; clearInterval(timer); } };
}
module.exports = { trayCountdown, countdownPng, createTrayCountdown };
