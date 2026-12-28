module.exports = {
  ...require('./jest.config'),
  testMatch: ['**/test/**/*.test.ts'],
  globalSetup: '<rootDir>/test/setup.ts',
  globalTeardown: '<rootDir>/test/teardown.ts',
};
