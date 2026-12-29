module.exports = function (api) {
  const isTest = api.env('test');

  // Only cache in test environment to avoid expo-router conflicts
  if (isTest) {
    return {
      presets: ['babel-preset-expo'],
      // Keep lazy native imports inside the Jest module registry for its mocks.
      plugins: ['@babel/plugin-transform-dynamic-import'],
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
