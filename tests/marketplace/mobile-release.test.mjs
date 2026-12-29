import test from 'node:test';
import assert from 'node:assert/strict';
import validate from '../../scripts/mobile-release.cjs';

const settings = {
  APPWRITE_ENDPOINT: 'https://sgp.cloud.appwrite.io/v1',
  APPWRITE_PROJECT_ID: 'isolated-test',
  EXPO_PUBLIC_APPWRITE_ENDPOINT: 'https://sgp.cloud.appwrite.io/v1',
  EXPO_PUBLIC_APPWRITE_PROJECT_ID: 'isolated-test',
  EXPO_PUBLIC_EAS_PROJECT_ID: '12345678-1234-4321-8123-123456789abc',
  EXPO_PUBLIC_ACCOUNT_CALLBACK_URL: 'https://example.org/account-callback',
};
test('release requires explicit, matching mobile settings', () => {
  validate(settings);
  for (const key of Object.keys(settings)) assert.throws(() => validate({ ...settings, [key]: '' }));
  for (const [key, value] of Object.entries({
    APPWRITE_PROJECT_ID: 'different',
    EXPO_PUBLIC_ACCOUNT_CALLBACK_URL: 'https://example.org/account-callback?next=unsafe',
    EXPO_PUBLIC_APPWRITE_BUCKET_ID: 'public',
    EXPO_PUBLIC_APPWRITE_DATABASE_ID: 'other',
    EXPO_PUBLIC_APPWRITE_API_FUNCTION_ID: 'other',
    EXPO_PUBLIC_EAS_PROJECT_ID: 'invalid',
  })) assert.throws(() => validate({ ...settings, [key]: value }));
});

test('release rejects local, IP-only and alternate-port account callback targets', () => {
  for (const host of ['localhost','127.0.0.1','[::1]','private.local','example.org:8443','wrong_host.example.org']) {
    assert.throws(() => validate({...settings, EXPO_PUBLIC_ACCOUNT_CALLBACK_URL:'https://'+host+'/account-callback'}));
  }
});

test('the actual Expo release configuration binds both platforms to the callback host and preserves Android identity', async () => {
  const { default: configure } = await import('../../app.config.js');
  const previous = process.env;
  const config = { android: { package: 'com.towntap.app' }, ios: { bundleIdentifier: 'com.towntap.app' }};
  try {
    process.env = {...settings, TOWNTAP_RELEASE:'1'};
    const resolved = configure({config});
    assert.deepEqual(resolved.ios.associatedDomains, ['applinks:example.org']);
    assert.equal(resolved.ios.entitlements['aps-environment'], 'production');
    assert.deepEqual(resolved.android.intentFilters[0].data, [{scheme:'https',host:'example.org',path:'/account-callback'}]);
    assert.equal(resolved.extra.eas.projectId, settings.EXPO_PUBLIC_EAS_PROJECT_ID);
    process.env.TOWNTAP_ANDROID_APPLICATION_ID = 'com.unregistered.variant';
    assert.throws(()=>configure({config}), /application ID/);
  } finally {
    process.env = previous;
  }
});
