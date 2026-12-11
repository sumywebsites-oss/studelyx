const fs = require('node:fs');
const path = require('node:path');

function createDownloadLocation({ app, dialog, ipcMain, getWindow }) {
  const file = path.join(app.getPath('userData'), 'download-location.json');
  let directory = '';
  try { const saved = JSON.parse(fs.readFileSync(file, 'utf8')); if (typeof saved.directory === 'string' && path.isAbsolute(saved.directory)) directory = saved.directory; } catch { /* First launch. */ }
  const reserved = new Set();
  function check(folder) {
    if (!path.isAbsolute(folder) || !fs.statSync(folder).isDirectory()) throw Error('Папка сохранения недоступна. Выберите другую в Настройки → Данные. / Папка збереження недоступна.');
    fs.accessSync(folder, fs.constants.W_OK);
    return folder;
  }
  function state() {
    const selected = directory || app.getPath('downloads');
    let available = true;
    try { check(selected); } catch { available = false; }
    return { directory: selected, custom: Boolean(directory), available };
  }
  function persist(next) {
    const temporary = file + '.tmp';
    fs.writeFileSync(temporary, JSON.stringify({directory: next}), 'utf8');
    fs.renameSync(temporary, file);
    directory = next;
    return state();
  }
  function trusted(event) {
    const win = getWindow();
    if (!win || win.isDestroyed() || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) throw Error('Untrusted download settings request');
    return win;
  }
  let choosing = false;
  ipcMain.handle('studyflow:downloads:location', event => { trusted(event); return state(); });
  ipcMain.handle('studyflow:downloads:choose-location', async event => {
    const win = trusted(event);
    if (choosing) return state();
    choosing = true;
    try {
      const result = await dialog.showOpenDialog(win, {title: 'Studelyx · Папка сохранения / Папка збереження', defaultPath: state().directory, properties: ['openDirectory', 'createDirectory']});
      if (result.canceled || !result.filePaths?.[0]) return state();
      trusted(event);
      return persist(check(path.resolve(result.filePaths[0])));
    } finally { choosing = false; }
  });
  ipcMain.handle('studyflow:downloads:reset-location', event => { trusted(event); if (choosing) throw Error('Дождитесь выбора папки / Дочекайтеся вибору папки'); return persist(''); });
  function reserve(fileName) {
    const folder = check(directory || app.getPath('downloads'));
    const cleaned = String(fileName || 'download').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/g, '').trim().slice(0,180) || 'download';
    const safe = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(cleaned) ? '_'+cleaned : cleaned;
    const parsed = path.parse(safe);
    let next = path.join(folder, safe), index = 2;
    while (fs.existsSync(next) || reserved.has(next.toLowerCase())) next = path.join(folder, `${parsed.name} (${index++})${parsed.ext}`);
    reserved.add(next.toLowerCase());
    return next;
  }
  return {state, reserve, release: file => reserved.delete(file.toLowerCase())};
}
module.exports = {createDownloadLocation};
