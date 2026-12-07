module.exports = function (api) {
  const isTest = api.env('test');
  
  // Only cache in test environment to avoid expo-router conflicts
  if (isTest) {
    return {
      presets: ['babel-preset-expo'],
    };
  }
  
  // Don't use caching in development/production to avoid conflicts
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      'react-native-reanimated/plugin'
    ],
  };
};
