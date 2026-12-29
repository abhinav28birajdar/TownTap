module.exports = function validate(env) {
  const endpoint = env.EXPO_PUBLIC_APPWRITE_ENDPOINT;
  const project = env.EXPO_PUBLIC_APPWRITE_PROJECT_ID;
  if (!/^https:\/\/[a-z0-9-]+\.cloud\.appwrite\.io\/v1$/.test(endpoint || '') ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(project || '') ||
      endpoint !== env.APPWRITE_ENDPOINT || project !== env.APPWRITE_PROJECT_ID) {
    throw Error('Missing or mismatched production Appwrite target');
  }
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(env.EXPO_PUBLIC_EAS_PROJECT_ID || '')) {
    throw Error('Invalid Expo project UUID');
  }
  const callback = new URL(env.EXPO_PUBLIC_ACCOUNT_CALLBACK_URL);
  // Native app links are registered with a public hostname and no port.
  const validHost = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
  if (callback.protocol !== 'https:' || callback.port || !validHost.test(callback.hostname) ||
      /\.(?:local|localhost|invalid|test)$/i.test(callback.hostname) || callback.origin + '/account-callback' !== env.EXPO_PUBLIC_ACCOUNT_CALLBACK_URL) {
    throw Error('Invalid HTTPS account callback');
  }
  for (const [key, expected] of Object.entries({
    DATABASE_ID: 'marketplace', API_FUNCTION_ID: 'marketplace-api', BUCKET_ID: 'marketplace-media',
  })) {
    const value = env['EXPO_PUBLIC_APPWRITE_' + key];
    if (value !== undefined && value !== expected) throw Error('Unexpected Appwrite ' + key);
  }
};
if (require.main === module) module.exports(process.env);
