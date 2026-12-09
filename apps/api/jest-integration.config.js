module.exports = {
  ...require('./jest.config'),
  testMatch: ['<rootDir>/test/integration/**/*.test.ts'],
  coverageDirectory: './coverage/integration',
  globalSetup: '<rootDir>/test/setup.ts',
  globalTeardown: '<rootDir>/test/teardown.ts',
};
