export default {
  displayName: 'service2-e2e',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  transform: {
    '^.+\\.[tj]s$': [
      'ts-jest',
      {
        tsconfig: '<rootDir>/tsconfig.spec.json',
      },
    ],
  },
  moduleFileExtensions: ['ts', 'js', 'json'],
  testMatch: ['**/*.e2e-spec.ts'],
  coverageDirectory: '../../coverage/apps/service2-e2e',
  moduleNameMapper: {
    '^@exercise1/database(.*)$': '<rootDir>/../../libs/database/src$1',
    '^@exercise1/test-utils(.*)$': '<rootDir>/../../libs/test-utils/src$1',
  },
  // One worker prevents parallel tests from writing to the same DB rows
  maxWorkers: 1,
  setupFiles: ['<rootDir>/../../libs/test-utils/src/load-env.ts'],
};
