/**
 * Test Token Configuration (Development & Test Only)
 *
 * Maps test tokens to test user IDs for bypassing Firebase authentication
 * during development and testing.
 *
 * CRITICAL: This file is only used when NODE_ENV=development or NODE_ENV=test
 * Production deployments will never execute code that imports this file.
 *
 * Usage:
 * - Frontend sends Authorization header with test token (e.g., 'test-user-1')
 * - Backend maps token to user ID (e.g., 'test-user-id-1')
 * - Database must have these users seeded via: npm run seed-test-data
 */

/**
 * Test token to user ID mapping
 *
 * Add new test users here and update the seed script accordingly
 */
export const TEST_USER_MAP: Record<string, string> = {
  'test-user-1': 'test-user-id-1',
  'test-user-2': 'test-user-id-2',
  'test-user-3': 'test-user-id-3',
};

/**
 * Check if a token is a valid test token
 */
export function isTestToken(token: string): boolean {
  return token in TEST_USER_MAP;
}

/**
 * Get user ID from test token (returns undefined if invalid)
 */
export function getTestUserId(token: string): string | undefined {
  return TEST_USER_MAP[token];
}
