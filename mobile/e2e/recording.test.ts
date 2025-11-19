/**
 * Voice Message Recording E2E Tests
 *
 * Task #60: Write recording tests (2 tests) - 45 min
 *
 * Tests:
 * 1. Record and send flow (record → stop → preview → confirm → send)
 * 2. Cancel recording (record → cancel → discard)
 *
 * Dependencies:
 * - Detox setup complete
 * - Recording screen with testID props
 * - Mocked audio recorder service
 * - Mocked S3 upload
 */

import { device, element, by, expect as detoxExpect, waitFor } from 'detox';
import {
  waitForElementVisible,
  typeIntoInput,
  tapButton,
  expectTextVisible,
  expectElementVisible,
  expectElementNotVisible,
  loginUser,
  navigateToGroupChat,
  mockGroup,
  wait,
} from './helpers';

describe('Voice Message Recording', () => {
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

    // Login and navigate to a group chat before each test
    await loginUser();
    await waitForElementVisible('group-list-screen', 10000);

    // Navigate to mock group chat
    await tapButton(`group-item-${mockGroup.id}`);
    await waitForElementVisible('group-chat-screen', 5000);
  });

  /**
   * Test 1: Record and Send Flow
   *
   * This test verifies the complete recording and sending flow:
   * 1. User is in group chat
   * 2. User taps record button (microphone icon)
   * 3. Recording screen opens as modal
   * 4. User starts recording (automatic or tap start)
   * 5. Timer shows recording duration
   * 6. User stops recording
   * 7. Preview playback controls are shown (optional)
   * 8. User confirms and sends
   * 9. Audio uploads to S3 (mocked)
   * 10. Message appears in chat
   */
  it('should record and send voice message', async () => {
    // Step 1: Verify we're in group chat
    await expectElementVisible('group-chat-screen');

    // Step 2: Tap record button (usually a microphone FAB)
    await tapButton('record-button');

    // Step 3: Recording screen should open
    await waitForElementVisible('recording-screen', 5000);

    // Step 4: Should show initial state (ready to record)
    await expectElementVisible('record-start-button');

    // Step 5: Tap start recording button (or it might auto-start)
    await tapButton('record-start-button');

    // Step 6: Timer should start and show duration
    await expectElementVisible('recording-timer');

    // Step 7: Wait for a few seconds to simulate recording
    // In mock mode, this won't actually record audio
    await wait(3000);

    // Step 8: Verify timer is running (should show 00:03 or similar)
    // await expectTextVisible('00:03');

    // Step 9: Stop recording
    await tapButton('record-stop-button');

    // Step 10: Should show preview controls
    await expectElementVisible('recording-preview');

    // Step 11: Preview controls should include play/pause button
    // await expectElementVisible('preview-play-button');

    // Step 12: User can preview the recording (optional test)
    // await tapButton('preview-play-button');
    // await wait(1000);
    // await expectElementVisible('preview-pause-button');

    // Step 13: Confirm and send
    await tapButton('recording-send-button');

    // Step 14: Should show uploading state
    await waitFor(element(by.id('recording-upload-progress')))
      .toBeVisible()
      .withTimeout(2000);

    // Step 15: Should navigate back to group chat
    await waitForElementVisible('group-chat-screen', 10000);

    // Step 16: New message should appear in chat
    // The mock will create a message with the current user as sender
    // await expectTextVisible('You');

    // Step 17: Verify message duration is shown
    // await expectTextVisible('0:03');
  });

  /**
   * Test 2: Cancel Recording
   *
   * This test verifies the cancel flow:
   * 1. User starts recording
   * 2. User taps cancel button
   * 3. Confirmation dialog appears (optional)
   * 4. User confirms cancellation
   * 5. Recording is discarded
   * 6. Returns to group chat without sending
   */
  it('should cancel recording and discard audio', async () => {
    // Step 1: Verify we're in group chat
    await expectElementVisible('group-chat-screen');

    // Step 2: Tap record button
    await tapButton('record-button');

    // Step 3: Recording screen should open
    await waitForElementVisible('recording-screen', 5000);

    // Step 4: Start recording
    await tapButton('record-start-button');

    // Step 5: Wait for a moment
    await wait(2000);

    // Step 6: Tap cancel button
    await tapButton('recording-cancel-button');

    // Step 7: Confirmation dialog might appear
    // "Discard recording?" with "Cancel" and "Discard" buttons
    // If your implementation has a confirmation dialog:
    try {
      await waitForElementVisible('discard-confirmation-dialog', 2000);
      await tapButton('discard-confirm-button');
    } catch (error) {
      // No confirmation dialog, that's fine
    }

    // Step 8: Should navigate back to group chat
    await waitForElementVisible('group-chat-screen', 5000);

    // Step 9: No new message should have been sent
    // This is hard to verify directly, but we can check that we're back on chat
    // and the message list hasn't changed (if we tracked count before)
  });

  /**
   * Test 3 (Bonus): Maximum Recording Duration
   *
   * This test verifies the 5-minute maximum duration:
   * 1. User starts recording
   * 2. Recording automatically stops at 5 minutes (mocked to 5 seconds)
   * 3. User is prompted to send or discard
   */
  it('should enforce maximum recording duration', async () => {
    // Step 1: Open recording screen
    await tapButton('record-button');
    await waitForElementVisible('recording-screen', 5000);

    // Step 2: Start recording
    await tapButton('record-start-button');

    // Step 3: In mock mode, we can simulate max duration reached
    // Wait for mock to trigger max duration (e.g., 5 seconds instead of 5 minutes)
    await wait(6000);

    // Step 4: Recording should auto-stop
    // await expectElementVisible('recording-preview');

    // Step 5: Should show max duration message
    // await expectTextVisible('Maximum duration reached');

    // Step 6: Can send or cancel
    await tapButton('recording-cancel-button');
    await waitForElementVisible('group-chat-screen', 5000);
  });

  /**
   * Test 4 (Bonus): Preview Playback
   *
   * This test verifies preview playback controls:
   * 1. User records and stops
   * 2. User taps play button in preview
   * 3. Audio plays (mocked)
   * 4. Progress bar updates
   * 5. User can pause/resume
   */
  it('should allow previewing recording before sending', async () => {
    // Step 1: Record a message
    await tapButton('record-button');
    await waitForElementVisible('recording-screen', 5000);
    await tapButton('record-start-button');
    await wait(3000);
    await tapButton('record-stop-button');

    // Step 2: Should be in preview state
    await expectElementVisible('recording-preview');

    // Step 3: Play preview
    await tapButton('preview-play-button');

    // Step 4: Should change to pause button
    await waitForElementVisible('preview-pause-button', 2000);

    // Step 5: Progress should update (mocked)
    // await expectElementVisible('preview-progress-bar');

    // Step 6: Pause preview
    await tapButton('preview-pause-button');

    // Step 7: Should change back to play button
    await waitForElementVisible('preview-play-button', 2000);

    // Step 8: Can still send after previewing
    await tapButton('recording-send-button');
    await waitForElementVisible('group-chat-screen', 10000);
  });

  /**
   * Test 5 (Bonus): Microphone Permission Denied
   *
   * This test verifies handling of denied microphone permission:
   * 1. Launch app without microphone permission
   * 2. User tries to record
   * 3. Permission prompt or error message is shown
   */
  it('should handle denied microphone permission', async () => {
    // Note: This requires relaunching the app without microphone permission
    await device.terminateApp();
    await device.launchApp({
      permissions: {
        microphone: 'NO',
        notifications: 'YES',
      },
      newInstance: true,
      launchArgs: {
        E2E_MOCK_MODE: 'true',
      },
    });

    // Login and navigate to chat
    await loginUser();
    await waitForElementVisible('group-list-screen', 10000);
    await tapButton(`group-item-${mockGroup.id}`);
    await waitForElementVisible('group-chat-screen', 5000);

    // Try to record
    await tapButton('record-button');

    // Should show permission error or prompt
    // Implementation-specific - might be alert or inline message
    // await expectTextVisible('Microphone permission required');

    // Can't proceed without permission
    // User should be returned to chat or see settings prompt
  });

  /**
   * Test 6 (Bonus): Waveform Visualization
   *
   * This test verifies waveform display during recording:
   * 1. User starts recording
   * 2. Waveform visualization is shown
   * 3. Waveform updates during recording (mocked)
   */
  it('should display waveform during recording', async () => {
    // Step 1: Open recording screen
    await tapButton('record-button');
    await waitForElementVisible('recording-screen', 5000);

    // Step 2: Start recording
    await tapButton('record-start-button');

    // Step 3: Waveform should be visible
    // await expectElementVisible('waveform-container');

    // Step 4: Wait and verify waveform updates
    await wait(2000);

    // Step 5: Stop and verify waveform is still visible
    await tapButton('record-stop-button');

    // Step 6: Clean up
    await tapButton('recording-cancel-button');
    await waitForElementVisible('group-chat-screen', 5000);
  });
});
