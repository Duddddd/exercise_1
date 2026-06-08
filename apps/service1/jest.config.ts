export default {
  displayName: 'service1',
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
  testMatch: ['**/*.spec.ts'],
  testPathIgnorePatterns: ['.*\\.e2e-spec\\.ts$'],
  coverageDirectory: '../../coverage/apps/service1',
  moduleNameMapper: {
    '^@exercise1/database(.*)$': '<rootDir>/../../libs/database/src$1',
  },
};
