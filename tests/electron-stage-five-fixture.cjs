// Starts the actual application with an isolated temporary profile and port.
// This entry point is excluded from the distributed application.
const { app, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const directory = process.env.STUDELYX_TEST_USER_DATA;
const port = Number(process.env.STUDELYX_TEST_PORT);
if (!directory || !Number.isInteger(port) || port < 1024) throw Error('Explicit isolated test directory and port required');
app.setName('Studelyx Stage Five Test');
app.setPath('userData', directory);
fs.writeFileSync(path.join(directory, 'storage-origin.json'), JSON.stringify({ port }));
fs.writeFileSync(path.join(directory, 'desktop-background.json'), JSON.stringify({ runInBackground: true, checkUpdates: false, language: 'uk' }));
app.whenReady().then(() => {
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (details, callback) => {
    const url = new URL(details.url);
    callback({ cancel: !['localhost', '127.0.0.1'].includes(url.hostname) });
  });
});
require('../electron/main.cjs');
