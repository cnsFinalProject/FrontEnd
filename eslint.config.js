// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*', 'web-build/*', 'android/*', 'ios/*'],
  },
  {
    // 테스트 전용 도우미(connect/shared/testing/renderScreen.ts 등)를 앱 코드에서 불러오지 않게
    files: ['app/**/*.{ts,tsx}', 'src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.ts', '**/testing/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ group: ['**/testing/*'], message: 'testing 폴더는 테스트에서만 불러온다.' }] }],
    },
  },
]);
