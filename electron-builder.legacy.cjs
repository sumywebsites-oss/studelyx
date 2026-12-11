const packageJson = require("./package.json");

const stable = packageJson.build;

module.exports = {
  ...stable,
  appId: "ua.studelyx.legacy",
  productName: "Studelyx Legacy",
  executableName: "Studelyx-Legacy",
  extraMetadata: {
    studelyxVariant: "legacy",
  },
  directories: {
    ...stable.directories,
    output: "release-windows-legacy",
  },
  win: {
    ...stable.win,
    artifactName: "Studelyx-Legacy-Setup-${version}-${arch}.${ext}",
  },
  nsis: {
    ...stable.nsis,
    shortcutName: "Studelyx Legacy",
    uninstallDisplayName: "Studelyx Legacy ${version}",
  },
};
