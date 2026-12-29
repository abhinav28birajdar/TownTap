module.exports = ({ config }) => {
  const release = process.env.TOWNTAP_RELEASE === '1' || process.env.EAS_BUILD_PROFILE === 'production';
  if (release) require('./scripts/mobile-release.cjs')(process.env);
  const host = release ? new URL(process.env.EXPO_PUBLIC_ACCOUNT_CALLBACK_URL).hostname : undefined;
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  const versionCode = Number(process.env.TOWNTAP_ANDROID_VERSION_CODE);
  const applicationId = process.env.TOWNTAP_ANDROID_APPLICATION_ID || config.android.package;
  if (release && applicationId !== config.android.package) {
    throw new Error('Release application ID must match the registered Android package.');
  }
  const plugins = config.plugins || [];
  const hasNotificationsPlugin = plugins.some(plugin => (Array.isArray(plugin) ? plugin[0] : plugin) === 'expo-notifications');
  if (process.env.TOWNTAP_ANDROID_VERSION_CODE && (!Number.isInteger(versionCode) || versionCode < 1 || versionCode > 2100000000)) {
    throw new Error('Android version code must be an integer between 1 and 2100000000.');
  }
  return {
    ...config,
    ...(process.env.EXPO_PUBLIC_SOCIAL_PROVIDERS && process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID && {
      scheme: ['towntap', 'appwrite-callback-' + process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID],
    }),
    ios: release ? { ...config.ios, associatedDomains: ['applinks:' + host], entitlements: { ...config.ios.entitlements, 'aps-environment': 'production' } } : config.ios,
    android: { ...config.android, ...(release && { intentFilters: [{
      action: 'VIEW', autoVerify: true, category: ['BROWSABLE', 'DEFAULT'],
      data: [{ scheme: 'https', host, path: '/account-callback' }],
    }] }), package: applicationId, ...(googleServicesFile && { googleServicesFile }), ...(versionCode && { versionCode }) },
    extra: { ...config.extra, ...(projectId && { eas: { projectId } }) },
    plugins: hasNotificationsPlugin ? plugins : [...plugins, 'expo-notifications'],
  };
};
