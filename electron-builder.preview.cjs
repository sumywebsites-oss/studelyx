const stable = require('./package.json').build;

// Local QA build: separate app identity, storage and loopback port. Never publish.
module.exports = {
  ...stable,
  appId: 'ua.studyflow.preview',
  productName: 'Studelyx Preview',
  executableName: 'Studelyx-Preview',
  extraMetadata: { studelyxVariant: 'preview' },
  directories: { ...stable.directories, output: 'preview-windows-stage5' },
  publish: null,
  electronDist: 'node_modules/electron/dist',
  win: { ...stable.win, artifactName: 'Studelyx-Preview-1.0.5-RC1-${arch}.${ext}' },
  nsis: { ...stable.nsis, shortcutName: 'Studelyx Preview', uninstallDisplayName: 'Studelyx Preview' },
};
