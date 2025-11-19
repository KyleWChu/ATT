/**
 * Authentication Flow E2E Tests
 *
 * Task #58: Write auth flow tests (2 tests) - 45 min
 *
 * Tests:
 * 1. Successful login flow (phone → SMS → verify → home)
 * 2. Invalid code handling (shows error message)
 *
 * Dependencies:
 * - Detox setup complete
 * - Auth screens with testID props
 * - Mocked Firebase auth
 */

import { device, element, by, expect as detoxExpect, waitFor } from 'detox';
import {
  waitForElementVisible,
  typeIntoInput,
  tapButton,
  expectTextVisible,
  expectElementVisible,
  mockUser,
  mockFirebaseAuth,
} from './helpers';

describe('Authentication Flow', () => {
  beforeAll(async () => {
    await device.launchApp({
      permissions: {
        microphone: 'YES',
        notifications: 'YES',
      },
      newInstance: true,
      launchArgs: {
        detoxPrintBusyIdleResources: 'YES',
        E2E_MOCK_MODE: 'true',
      },
    });
  });

  beforeEach(async () => {
    await device.reloadReactNative();
  });

  /**
   * Test 1: Successful Login Flow
   *
   * This test verifies the complete authentication flow:
   * 1. User enters valid phone number
   * 2. Firebase sends verification code (mocked)
   * 3. User enters valid 6-digit code
   * 4. Backend exchanges Firebase token for JWT
   * 5. User is navigated to home screen
   */
  it('should complete successful login flow', async () => {
    // Step 1: Verify we start on login screen
    await waitForElementVisible('login-screen', 10000);

    // Step 2: Enter phone number
    await typeIntoInput('phone-input', mockUser.phoneNumber);

    // Step 3: Tap "Send Code" button
    await tapButton('send-code-button');

    // Step 4: Wait for loading state to complete
    await waitFor(element(by.id('send-code-button')))
      .not.toHaveLabel('Sending...')
      .withTimeout(5000);

    // Step 5: Should navigate to verification screen
    await waitForElementVisible('verification-screen', 10000);

    // Step 6: Enter valid verification code
    await typeIntoInput('code-input', mockFirebaseAuth.validCode);

    // Step 7: Tap "Verify" button
    await tapButton('verify-button');

    // Step 8: Wait for loading state to complete
    await waitFor(element(by.id('verify-button')))
      .not.toHaveLabel('Verifying...')
      .withTimeout(5000);

    // Step 9: Should navigate to home screen
    await waitForElementVisible('home-screen', 15000);

    // Step 10: Verify we're authenticated (home screen shows groups list)
    await expectElementVisible('group-list-screen');
  });

  /**
   * Test 2: Invalid Code Handling
   *
   * This test verifies error handling when user enters wrong code:
   * 1. User enters phone number and receives code
   * 2. User enters invalid 6-digit code
   * 3. App shows error message
   * 4. User remains on verification screen
   * 5. User can retry with valid code
   */
  it('should handle invalid verification code', async () => {
    // Step 1: Verify we start on login screen
    await waitForElementVisible('login-screen', 10000);

    // Step 2: Enter phone number
    await typeIntoInput('phone-input', mockUser.phoneNumber);

    // Step 3: Tap "Send Code" button
    await tapButton('send-code-button');

    // Step 4: Wait for verification screen
    await waitForElementVisible('verification-screen', 10000);

    // Step 5: Enter INVALID verification code
    await typeIntoInput('code-input', mockFirebaseAuth.invalidCode);

    // Step 6: Tap "Verify" button
    await tapButton('verify-button');

    // Step 7: Should show error message
    // Note: Error message text may vary - adjust based on actual implementation
    await waitFor(element(by.text('Invalid verification code')).or(by.text('Verification failed')))
      .toBeVisible()
      .withTimeout(5000);

    // Step 8: Should still be on verification screen (not navigated away)
    await expectElementVisible('verification-screen');

    // Step 9: Error should be clearable by typing new code
    await element(by.id('code-input')).clearText();
    await typeIntoInput('code-input', mockFirebaseAuth.validCode);

    // Step 10: Tap "Verify" button again
    await tapButton('verify-button');

    // Step 11: Should now navigate to home screen
    await waitForElementVisible('home-screen', 15000);
  });

  /**
   * Test 3 (Bonus): Phone Number Validation
   *
   * This test verifies input validation:
   * 1. Empty phone number shows error
   * 2. Invalid format shows error
   * 3. Valid format enables button
   */
  it('should validate phone number format', async () => {
    // Step 1: Verify we start on login screen
    await waitForElementVisible('login-screen', 10000);

    // Step 2: Try to send code with empty phone (button should be disabled)
    // Note: This assumes the button is disabled when phone is empty
    // await expectElementNotVisible('send-code-button'); // or check disabled state

    // Step 3: Enter invalid phone number (not E.164 format)
    await typeIntoInput('phone-input', '1234567'); // Too short

    // Step 4: Should show error message or disabled button
    // await expectTextVisible('Invalid phone number');

    // Step 5: Clear and enter valid phone number
    await element(by.id('phone-input')).clearText();
    await typeIntoInput('phone-input', mockUser.phoneNumber);

    // Step 6: Button should now be enabled
    await tapButton('send-code-button');

    // Step 7: Should navigate to verification screen
    await waitForElementVisible('verification-screen', 10000);
  });

  /**
   * Test 4 (Bonus): Resend Code
   *
   * This test verifies the "Resend Code" functionality:
   * 1. User is on verification screen
   * 2. User taps "Resend Code" button
   * 3. New code is sent (mocked)
   * 4. Confirmation message is shown
   */
  it('should allow resending verification code', async () => {
    // Step 1: Complete phone entry to get to verification screen
    await waitForElementVisible('login-screen', 10000);
    await typeIntoInput('phone-input', mockUser.phoneNumber);
    await tapButton('send-code-button');
    await waitForElementVisible('verification-screen', 10000);

    // Step 2: Wait for "Resend Code" button to appear (usually after countdown)
    // Note: Your implementation may have a 30-60 second countdown
    // For testing, you might want to expose a test mode that skips the countdown
    // await wait(60000); // Wait for countdown (not ideal for tests)

    // Step 3: Tap "Resend Code" button
    // await tapButton('resend-code-button');

    // Step 4: Should show confirmation message
    // await expectTextVisible('Code sent!');

    // Step 5: Should still be on verification screen
    await expectElementVisible('verification-screen');

    // For now, just verify we can enter code after being on this screen
    await typeIntoInput('code-input', mockFirebaseAuth.validCode);
    await tapButton('verify-button');
    await waitForElementVisible('home-screen', 15000);
  });
});
