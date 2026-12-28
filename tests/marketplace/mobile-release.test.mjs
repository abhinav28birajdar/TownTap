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
