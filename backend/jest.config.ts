import type { Config } from 'jest';

/**
 * Jest Configuration for ATT Backend Integration Tests
 *
 * This configuration sets up Jest to run integration tests with:
 * - TypeScript support via ts-jest
 * - In-memory MongoDB via mongodb-memory-server
 * - Supertest for HTTP endpoint testing
 * - Global setup/teardown for test database
 */
const config: Config = {
  // Use ts-jest preset for TypeScript support
  preset: 'ts-jest',

  // Use Node environment for backend tests
  testEnvironment: 'node',

  // Test file patterns
  testMatch: ['**/tests/**/*.test.ts'],

  // Global setup and teardown
  globalSetup: '<rootDir>/tests/setup.ts',
  globalTeardown: '<rootDir>/tests/teardown.ts',

  // Setup files that run before each test file
  setupFilesAfterEnv: ['<rootDir>/tests/setupAfterEnv.ts'],

  // Module path aliases (match tsconfig.json paths if needed)
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },

  // Coverage configuration (no thresholds, just collect)
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/types/**',
    '!src/index.ts', // Exclude server startup file
  ],

  coverageDirectory: 'coverage',

  coverageReporters: ['text', 'lcov', 'html'],

  // Verbose output as requested
  verbose: true,

  // Timeout for tests (30 seconds default)
  testTimeout: 30000,

  // Clear mocks between tests
  clearMocks: true,

  // Restore mocks between tests
  restoreMocks: true,

  // Transform TypeScript and JavaScript files with ts-jest
  transform: {
    '^.+\\.(ts|js)$': [
      'ts-jest',
      {
        tsconfig: {
          // Override tsconfig for tests to allow js files
          esModuleInterop: true,
          allowSyntheticDefaultImports: true,
        },
      },
    ],
  },

  // Ignore patterns
  testPathIgnorePatterns: ['/node_modules/', '/dist/'],

  // Transform ES modules from node_modules (like uuid)
  transformIgnorePatterns: ['node_modules/(?!(uuid)/)'],

  // Module file extensions
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
};

export default config;
