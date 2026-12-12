const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Build outputs include complete copies of the app and generated native sources.
// Let Metro resolve packages only from the working source tree.
const ignored = ['dist', 'android/build', 'android/app/build', 'android/.gradle', 'android/app/.cxx'];
const generated = ignored.map(directory => {
  const fullPath = path.resolve(__dirname, directory).split(path.sep)
    .map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[/\\\\]');
  return new RegExp('^' + fullPath + '(?:[/\\\\]|$)');
});
config.resolver.blockList = [config.resolver.blockList || [], generated].flat();
module.exports = config;
