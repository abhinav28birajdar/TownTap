module.exports = ({ config }) => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  const versionCode = Number(process.env.TOWNTAP_ANDROID_VERSION_CODE);
  const applicationId = process.env.TOWNTAP_ANDROID_APPLICATION_ID || config.android.package;
  if (process.env.TOWNTAP_ANDROID_VERSION_CODE && (!Number.isInteger(versionCode) || versionCode < 1 || versionCode > 2100000000)) {
    throw new Error('Android version code must be an integer between 1 and 2100000000.');
  }
  return {
    ...config,
    android: { ...config.android, package: applicationId, ...(googleServicesFile && { googleServicesFile }), ...(versionCode && { versionCode }) },
    extra: { ...config.extra, ...(projectId && { eas: { projectId } }) },
    plugins: [...(config.plugins || []), 'expo-notifications'],
  };
};
