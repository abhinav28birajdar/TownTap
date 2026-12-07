module.exports = ({ config }) => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  return {
    ...config,
    android: { ...config.android, ...(googleServicesFile && { googleServicesFile }) },
    extra: { ...config.extra, ...(projectId && { eas: { projectId } }) },
    plugins: [...(config.plugins || []), 'expo-notifications'],
  };
};
