import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const appConfig = require('../../app.config.js');
const staticConfig = require('../../app.json').expo;

test('Expo configuration assigns one push plugin and the same project identity to Android and iOS builds', () => {
  const originalProjectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  process.env.EXPO_PUBLIC_EAS_PROJECT_ID = '12345678-1234-4321-8123-123456789abc';
  try {
    const config = appConfig({ config: staticConfig });
    assert.equal(config.extra.eas.projectId, '12345678-1234-4321-8123-123456789abc');
    assert.equal(config.android.package, 'com.towntap.app');
    assert.equal(config.ios.bundleIdentifier, 'com.towntap.app');
    assert.equal(config.plugins.filter(plugin => (Array.isArray(plugin) ? plugin[0] : plugin) === 'expo-notifications').length, 1);
  } finally {
    if (originalProjectId === undefined) delete process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
    else process.env.EXPO_PUBLIC_EAS_PROJECT_ID = originalProjectId;
  }
});

test('mobile builds disable backups and unneeded permissions while supporting biometric app lock', () => {
  const config = appConfig({ config: staticConfig });
  assert.equal(config.android.allowBackup, false);
  for (const permission of [
    'SYSTEM_ALERT_WINDOW',
    'RECORD_AUDIO', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE',
  ]) {
    assert.ok(config.android.blockedPermissions.includes('android.permission.' + permission), permission);
  }
  assert.ok(config.plugins.some(plugin => Array.isArray(plugin) && plugin[0] === 'expo-local-authentication'));
  for (const required of ['USE_BIOMETRIC','USE_FINGERPRINT']) {
    assert.equal(config.android.blockedPermissions.includes('android.permission.' + required), false);
  }
  const picker = config.plugins.find(plugin => Array.isArray(plugin) && plugin[0] === 'expo-image-picker');
  assert.equal(picker[1].microphonePermission, false);
});

test('TownTap phone builds use a standalone signed APK and the registered Appwrite client', () => {
  const { build, cli } = require('../../eas.json');
  const profile = build.preview;
  assert.equal(staticConfig.name, 'TownTap');
  assert.equal(staticConfig.slug, 'TownTap');
  assert.equal(staticConfig.android.package, 'com.towntap.app');
  assert.equal(cli.appVersionSource, 'local');
  assert.ok(staticConfig.android.versionCode > 1);
  assert.equal(profile.distribution, 'internal');
  assert.equal(profile.developmentClient ?? false, false);
  assert.equal(profile.android.buildType, 'apk');
  assert.equal(profile.android.credentialsSource, 'remote');
  assert.ok(staticConfig.extra.eas.projectId);
  assert.equal(profile.env.EXPO_PUBLIC_APPWRITE_ENDPOINT, 'https://sgp.cloud.appwrite.io/v1');
  assert.equal(profile.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID, '6b1eabf7001cde0a175d');
  assert.deepEqual(Object.keys(profile.env).sort(), [
    'EXPO_PUBLIC_APPWRITE_ENDPOINT',
    'EXPO_PUBLIC_APPWRITE_PROJECT_ID',
  ]);
  assert.equal(build.production.android.buildType, 'app-bundle');
});
