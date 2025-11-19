/**
 * E2E Test Configuration
 *
 * This file detects when the app is running in E2E test mode
 * and provides configuration for mocked services.
 *
 * Usage:
 * - Import { isE2EMode } in your services
 * - Check the flag before making real API calls or Firebase calls
 * - Return mock data when isE2EMode is true
 */

// Check if running under Detox
// When Detox is active, global.__DETOX__ is set to true
const isDetoxEnvironment = typeof global !== 'undefined' && (global as any).__DETOX__;

/**
 * True when app is running in E2E test mode
 * Simply checks if Detox is present - we don't need additional flags
 */
export const isE2EMode = isDetoxEnvironment;

/**
 * Get launch argument value
 */
export function getLaunchArg(key: string): string | undefined {
  if (!isDetoxEnvironment) return undefined;
  return (global as any).LAUNCH_ARGS?.[key];
}

/**
 * E2E mock configuration
 */
export const E2EConfig = {
  // Mock Firebase credentials
  mockConfirmationId: 'mock-confirmation-id-123',
  mockFirebaseToken: 'mock-firebase-id-token-123',
  validVerificationCode: '123456',
  invalidVerificationCode: '000000',

  // Mock user data
  mockUser: {
    id: 'user-123',
    phoneNumber: '+15551234567',
    displayName: 'Test User',
  },

  // Mock JWT token
  mockJWT: 'mock-jwt-token-123456',

  // API base URL (use real backend in E2E tests)
  // Note: E2E tests will use real backend, so set your local/staging URL
  apiBaseUrl: 'http://localhost:3000',
};

// Log when E2E mode is active (helpful for debugging)
if (isE2EMode) {
  console.log('[E2E] Running in E2E test mode with mocks enabled');
}
