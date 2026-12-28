import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const appConfig = require('../../app.config.js');
const staticConfig = require('../../app.json').expo;

test('Expo configuration assigns one push plugin and the same project identity to Android and iOS builds', () => {
  const originalProjectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  process.env.EXPO_PUBLIC_EAS_PROJECT_ID = 'test-project-id';
  try {
    const config = appConfig({ config: staticConfig });
    assert.equal(config.extra.eas.projectId, 'test-project-id');
    assert.equal(config.android.package, 'com.towntap.app');
    assert.equal(config.ios.bundleIdentifier, 'com.towntap.app');
    assert.equal(config.plugins.filter(plugin => (Array.isArray(plugin) ? plugin[0] : plugin) === 'expo-notifications').length, 1);
  } finally {
    if (originalProjectId === undefined) delete process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
    else process.env.EXPO_PUBLIC_EAS_PROJECT_ID = originalProjectId;
  }
});
