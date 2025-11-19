/**
 * E2E Test Setup and Global Configuration
 *
 * Task #57: Setup Detox testing framework
 *
 * This file configures the Detox test environment with:
 * - Launch arguments for mock detection
 * - Global test lifecycle hooks
 * - Permission grants for microphone and notifications
 */

import { device } from 'detox';

// ═════════════════════════════════════════════════════════════════════════════
// GLOBAL SETUP
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Runs before all tests
 */
beforeAll(async () => {
  // Uninstall app to ensure completely clean state
  await device.uninstallApp();
  await device.installApp();

  // Launch app with permissions
  await device.launchApp({
    permissions: {
      microphone: 'YES',
      notifications: 'YES',
    },
    newInstance: true,
    launchArgs: {
      detoxPrintBusyIdleResources: 'YES',
      // Enable mock mode for testing (prevents hitting real Firebase)
      E2E_MOCK_MODE: 'true',
    },
  });
});

/**
 * Runs before each test
 */
beforeEach(async () => {
  // Terminate and relaunch app with delete: true to clear all app data
  // This ensures each test starts from a completely clean state
  await device.terminateApp();

  await device.launchApp({
    permissions: {
      microphone: 'YES',
      notifications: 'YES',
    },
    delete: true, // Clears all app data including SecureStore
    newInstance: true,
    launchArgs: {
      detoxPrintBusyIdleResources: 'YES',
      E2E_MOCK_MODE: 'true',
    },
  });
});

/**
 * Runs after each test
 */
afterEach(async () => {
  // Take screenshot on failure (optional, requires artifact configuration)
  // if (test.failed) {
  //   await device.takeScreenshot(test.title);
  // }
});

/**
 * Runs after all tests
 */
afterAll(async () => {
  // Clean up resources
});

// ═════════════════════════════════════════════════════════════════════════════
// MOCK INTEGRATION GUIDE
// ═════════════════════════════════════════════════════════════════════════════

/**
 * HOW TO INTEGRATE MOCKS INTO YOUR APP
 *
 * The E2E tests pass E2E_MOCK_MODE='true' as a launch argument.
 * Your app services should check this flag and return mock data
 * instead of hitting real Firebase or creating test data.
 *
 * STEP 1: Import the config in your services
 * ────────────────────────────────────────────
 * Import { isE2EMode } from '../config/e2eConfig' in your auth and API services
 *
 * STEP 2: Update src/services/auth.ts (Firebase Auth)
 * ────────────────────────────────────────────────────
 * ```typescript
 * import { isE2EMode } from '../config/e2eConfig';
 * import { mockFirebaseAuth } from './mocks/mockFirebaseAuth';
 * import auth from '@react-native-firebase/auth';
 *
 * export const authService = {
 *   async sendVerificationCode(phoneNumber: string) {
 *     if (isE2EMode) {
 *       return mockFirebaseAuth.sendVerificationCode(phoneNumber);
 *     }
 *     // Real Firebase implementation
 *     return auth().signInWithPhoneNumber(phoneNumber);
 *   },
 *
 *   async verifyCode(confirmation: any, code: string) {
 *     if (isE2EMode) {
 *       return confirmation.confirm(code); // Uses mock
 *     }
 *     // Real verification
 *     return confirmation.confirm(code);
 *   }
 * };
 * ```
 *
 * STEP 3: Update src/services/api.ts (API Client) - OPTIONAL
 * ───────────────────────────────────────────────────────────
 * For E2E tests, you can either:
 * A) Use REAL backend (recommended) - tests full integration
 * B) Use mocks (faster, no backend needed)
 *
 * Option A (Recommended): Just set API_BASE_URL to localhost:3000
 * Option B (Mocked): Import and use mockApiClient when isE2EMode is true
 *
 * STEP 4: Done!
 * ─────────────
 * The tests will now use mocks for Firebase and optionally for API.
 * This prevents test data pollution in your real Firebase project.
 *
 * VALID CODES FOR TESTING:
 * - '123456' = Valid code (will succeed)
 * - Any other code = Invalid (will show error)
 */
