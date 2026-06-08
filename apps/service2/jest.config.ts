export default {
  displayName: 'service2',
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
  coverageDirectory: '../../coverage/apps/service2',
  moduleNameMapper: {
    '^@exercise1/database(.*)$': '<rootDir>/../../libs/database/src$1',
  },
};
