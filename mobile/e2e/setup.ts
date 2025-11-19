/**
 * E2E Test Setup and Global Mocks
 *
 * Task #57: Setup Detox testing framework
 *
 * This file sets up global mocks for:
 * - Firebase Authentication
 * - API Client
 * - Audio Services
 * - Storage Services
 */

import { device } from 'detox';

// ═════════════════════════════════════════════════════════════════════════════
// GLOBAL SETUP
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Runs before all tests
 */
beforeAll(async () => {
  // Launch app with permissions
  await device.launchApp({
    permissions: {
      microphone: 'YES',
      notifications: 'YES',
    },
    newInstance: true,
    launchArgs: {
      detoxPrintBusyIdleResources: 'YES',
      // Enable mock mode for testing
      E2E_MOCK_MODE: 'true',
    },
  });
});

/**
 * Runs before each test
 */
beforeEach(async () => {
  // Reload app to clean state
  await device.reloadReactNative();
});

/**
 * Runs after each test
 */
afterEach(async () => {
  // Take screenshot on failure (optional)
  // if (test.failed) {
  //   await device.takeScreenshot(test.title);
  // }
});

/**
 * Runs after all tests
 */
afterAll(async () => {
  // Clean up
});

// ═════════════════════════════════════════════════════════════════════════════
// MOCK CONFIGURATION
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Instructions for setting up mocks in the React Native app:
 *
 * 1. Create src/config/testConfig.ts:
 *    - Export isE2ETestMode flag
 *    - Check for E2E_MOCK_MODE launch arg
 *
 * 2. Update src/services/auth.ts:
 *    - When in test mode, return mock Firebase responses
 *    - Mock sendVerificationCode() to return confirmation
 *    - Mock verifyCode() to check for '123456' valid code
 *
 * 3. Update src/services/api.ts:
 *    - When in test mode, return mock API responses
 *    - Use mockApiResponses from helpers.ts
 *
 * 4. Update src/services/audioRecorder.ts:
 *    - When in test mode, skip actual recording
 *    - Return mock audio file path
 *
 * 5. Update src/services/audioPlayer.ts:
 *    - When in test mode, simulate playback
 *    - Emit state changes without actual audio
 *
 * This approach allows the same app binary to work in both
 * production and test modes, controlled by launch arguments.
 */

// Export test mode check for app to use
export const TEST_MODE_ENABLED = true;
