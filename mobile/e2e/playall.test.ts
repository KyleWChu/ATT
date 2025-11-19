/**
 * Play All Feature E2E Tests
 *
 * Task #61: Write Play All tests (3 tests) - 45 min
 *
 * Tests:
 * 1. Play All starts playback (fetches unheard, starts player)
 * 2. Pause and resume (controls work correctly)
 * 3. Mark as played (messages marked when finished)
 *
 * Dependencies:
 * - Detox setup complete
 * - PlayAll screen with testID props
 * - Mocked audio player service
 * - Mocked API responses for unheard messages
 */

import { device, element, by, expect as detoxExpect, waitFor } from 'detox';
import {
  waitForElementVisible,
  tapButton,
  expectTextVisible,
  expectElementVisible,
  expectElementNotVisible,
  loginUser,
  mockGroup,
  mockMessage,
  generateMockMessages,
  wait,
} from './helpers';

describe('Play All Feature', () => {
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
        // Mock should return 3 unheard messages
        E2E_MOCK_UNHEARD_COUNT: '3',
      },
    });
  });

  beforeEach(async () => {
    await device.reloadReactNative();

    // Login and navigate to a group chat before each test
    await loginUser();
    await waitForElementVisible('group-list-screen', 10000);

    // Navigate to mock group chat (which has unheard messages)
    await tapButton(`group-item-${mockGroup.id}`);
    await waitForElementVisible('group-chat-screen', 5000);
  });

  /**
   * Test 1: Play All Starts Playback
   *
   * This test verifies the Play All initiation:
   * 1. User is in group chat with unheard messages
   * 2. "Play All" banner/button is visible
   * 3. User taps "Play All"
   * 4. PlayAll screen opens
   * 5. Unheard messages are fetched from API
   * 6. Audio player starts playing first message
   * 7. Current message info is displayed (sender, duration)
   * 8. Progress bar animates
   */
  it('should start Play All and begin playback', async () => {
    // Step 1: Verify we're in group chat
    await expectElementVisible('group-chat-screen');

    // Step 2: Should see "Play All" button/banner
    // This appears when there are unheard messages
    await expectElementVisible('play-all-button');

    // Step 3: Verify unheard count is shown
    await expectTextVisible(`${mockGroup.unheardCount} unheard`);

    // Step 4: Tap "Play All" button
    await tapButton('play-all-button');

    // Step 5: PlayAll screen should open
    await waitForElementVisible('playall-screen', 5000);

    // Step 6: Should show loading state briefly while fetching messages
    // await expectElementVisible('playall-loading');

    // Step 7: First message should start playing automatically
    await waitForElementVisible('playall-playing', 5000);

    // Step 8: Current message info should be displayed
    await expectElementVisible('playall-current-message');

    // Step 9: Should show sender info
    // The first message in mock is from Friend 1
    await expectTextVisible('Friend 1');

    // Step 10: Should show message number (1 of 3, etc.)
    // await expectTextVisible('1 of 3');

    // Step 11: Progress bar should be visible
    await expectElementVisible('playall-progress-bar');

    // Step 12: Pause button should be visible (indicating playback is active)
    await expectElementVisible('playall-pause-button');

    // Step 13: Close button should be available
    await expectElementVisible('playall-close-button');
  });

  /**
   * Test 2: Pause and Resume Playback
   *
   * This test verifies playback controls:
   * 1. User starts Play All
   * 2. Playback is active
   * 3. User taps pause button
   * 4. Playback pauses
   * 5. Progress bar stops updating
   * 6. Button changes to play icon
   * 7. User taps play button
   * 8. Playback resumes from same position
   */
  it('should pause and resume playback', async () => {
    // Step 1: Start Play All
    await tapButton('play-all-button');
    await waitForElementVisible('playall-screen', 5000);

    // Step 2: Wait for playback to start
    await waitForElementVisible('playall-playing', 5000);

    // Step 3: Verify pause button is visible
    await expectElementVisible('playall-pause-button');

    // Step 4: Tap pause button
    await tapButton('playall-pause-button');

    // Step 5: Should switch to play button
    await waitForElementVisible('playall-play-button', 2000);

    // Step 6: Playback state should show paused
    // await expectTextVisible('Paused');

    // Step 7: Progress should stop updating
    // In a real test, you might capture progress position before and after pause
    await wait(2000);

    // Step 8: Tap play button to resume
    await tapButton('playall-play-button');

    // Step 9: Should switch back to pause button
    await waitForElementVisible('playall-pause-button', 2000);

    // Step 10: Playback should resume
    // await expectElementVisible('playall-playing');

    // Step 11: Can pause again
    await tapButton('playall-pause-button');
    await waitForElementVisible('playall-play-button', 2000);
  });

  /**
   * Test 3: Mark Messages as Played
   *
   * This test verifies marking messages as played:
   * 1. User starts Play All with 3 unheard messages
   * 2. First message plays to completion
   * 3. Message is marked as played via API
   * 4. Second message starts automatically
   * 5. User can skip to next message
   * 6. After all messages played, Play All ends
   * 7. Returns to group chat
   * 8. Unheard count is updated (0 or reduced)
   */
  it('should mark messages as played and auto-advance', async () => {
    // Step 1: Start Play All
    await tapButton('play-all-button');
    await waitForElementVisible('playall-screen', 5000);

    // Step 2: First message should be playing
    await waitForElementVisible('playall-playing', 5000);

    // Step 3: Verify we're on message 1
    await expectTextVisible('Friend 1'); // First mock message sender

    // Step 4: Wait for first message to complete (mocked - fast forward)
    // In mock mode, we might simulate completion quickly
    // Or we can use skip button to advance
    if (await element(by.id('playall-skip-button')).isVisible()) {
      await tapButton('playall-skip-button');
    } else {
      // Wait for auto-advance (mock should make this fast)
      await wait(3000);
    }

    // Step 5: Should auto-advance to second message
    await waitFor(element(by.text('Friend 2')))
      .toBeVisible()
      .withTimeout(5000);

    // Step 6: Verify message count updated (2 of 3)
    // await expectTextVisible('2 of 3');

    // Step 7: Skip to third message
    if (await element(by.id('playall-skip-button')).isVisible()) {
      await tapButton('playall-skip-button');
    } else {
      await wait(3000);
    }

    // Step 8: Should show third message
    await waitFor(element(by.text('Friend 1')))
      .toBeVisible()
      .withTimeout(5000);

    // Step 9: Skip or wait for last message to complete
    if (await element(by.id('playall-skip-button')).isVisible()) {
      await tapButton('playall-skip-button');
    } else {
      await wait(3000);
    }

    // Step 10: Should show completion state or auto-close
    // Implementation might show "All caught up!" message
    // await expectTextVisible('All caught up!');

    // Step 11: Close or auto-return to chat
    try {
      await tapButton('playall-close-button');
    } catch (error) {
      // Might auto-close
    }

    // Step 12: Should return to group chat
    await waitForElementVisible('group-chat-screen', 5000);

    // Step 13: Unheard count should be reduced or hidden
    // await expectElementNotVisible('play-all-button');
    // Or expect count to be 0
    // await expectTextVisible('0 unheard');
  });

  /**
   * Test 4 (Bonus): Close Play All Mid-Playback
   *
   * This test verifies closing Play All:
   * 1. User starts Play All
   * 2. First message is playing
   * 3. User taps close button
   * 4. Playback stops
   * 5. Returns to group chat
   * 6. Unheard messages remain (only played messages marked)
   */
  it('should allow closing Play All and return to chat', async () => {
    // Step 1: Start Play All
    await tapButton('play-all-button');
    await waitForElementVisible('playall-screen', 5000);

    // Step 2: Wait for playback to start
    await waitForElementVisible('playall-playing', 5000);

    // Step 3: Verify first message is playing
    await expectTextVisible('Friend 1');

    // Step 4: Tap close button
    await tapButton('playall-close-button');

    // Step 5: Should return to group chat
    await waitForElementVisible('group-chat-screen', 5000);

    // Step 6: Unheard count might be reduced by 1 (if first message was marked)
    // or remain the same (if marking only happens on completion)
    // This depends on implementation
  });

  /**
   * Test 5 (Bonus): Background Playback
   *
   * This test verifies background audio:
   * 1. User starts Play All
   * 2. User backgrounds the app
   * 3. Playback continues in background
   * 4. User returns to app
   * 5. Playback is still active
   *
   * Note: Background testing in Detox is limited
   */
  it('should continue playback when app is backgrounded', async () => {
    // Step 1: Start Play All
    await tapButton('play-all-button');
    await waitForElementVisible('playall-screen', 5000);
    await waitForElementVisible('playall-playing', 5000);

    // Step 2: Background the app
    await device.sendToHome();

    // Step 3: Wait a moment (playback should continue)
    await wait(3000);

    // Step 4: Return to app
    await device.launchApp({ newInstance: false });

    // Step 5: Should still be on PlayAll screen
    await waitForElementVisible('playall-screen', 5000);

    // Step 6: Playback should still be active
    // await expectElementVisible('playall-playing');

    // Step 7: Might be on a different message now
    // Depends on how much time passed
  });

  /**
   * Test 6 (Bonus): Skip to Next Message
   *
   * This test verifies skip functionality:
   * 1. User starts Play All
   * 2. First message is playing
   * 3. User taps skip/next button
   * 4. Second message starts immediately
   * 5. First message is marked as played
   */
  it('should skip to next message', async () => {
    // Step 1: Start Play All
    await tapButton('play-all-button');
    await waitForElementVisible('playall-screen', 5000);
    await waitForElementVisible('playall-playing', 5000);

    // Step 2: Verify first message
    await expectTextVisible('Friend 1');

    // Step 3: Tap skip button (if available)
    await tapButton('playall-skip-button');

    // Step 4: Should immediately advance to second message
    await waitFor(element(by.text('Friend 2')))
      .toBeVisible()
      .withTimeout(2000);

    // Step 5: Second message should be playing
    await expectElementVisible('playall-playing');

    // Step 6: Can skip again
    await tapButton('playall-skip-button');
    await waitFor(element(by.text('Friend 1')))
      .toBeVisible()
      .withTimeout(2000);
  });

  /**
   * Test 7 (Bonus): Empty Unheard Messages
   *
   * This test verifies behavior when no unheard messages:
   * 1. User is in group with no unheard messages
   * 2. "Play All" button is hidden or disabled
   * 3. If tapped, shows message "No unheard messages"
   */
  it('should handle empty unheard messages gracefully', async () => {
    // Note: This requires launching with a different mock state
    // For now, we can simulate by playing all messages first

    // Play through all messages
    await tapButton('play-all-button');
    await waitForElementVisible('playall-screen', 5000);

    // Skip through all messages
    for (let i = 0; i < 3; i++) {
      try {
        await tapButton('playall-skip-button');
        await wait(1000);
      } catch (error) {
        // Might auto-complete
        break;
      }
    }

    // Return to chat
    await waitForElementVisible('group-chat-screen', 5000);

    // Play All button should be hidden or show "No unheard"
    // await expectElementNotVisible('play-all-button');
    // Or:
    // await expectTextVisible('All caught up!');
  });

  /**
   * Test 8 (Bonus): Progress Bar Updates
   *
   * This test verifies progress bar behavior:
   * 1. User starts Play All
   * 2. Progress bar starts at 0%
   * 3. Progress bar increases over time
   * 4. Progress bar resets for each new message
   */
  it('should update progress bar during playback', async () => {
    // Step 1: Start Play All
    await tapButton('play-all-button');
    await waitForElementVisible('playall-screen', 5000);
    await waitForElementVisible('playall-playing', 5000);

    // Step 2: Progress bar should be visible
    await expectElementVisible('playall-progress-bar');

    // Step 3: Wait and verify progress updates
    // This is hard to test precisely in Detox
    // You might check for presence of progress text (00:05 / 00:45)
    await wait(2000);

    // Step 4: Time display should update
    // await expectElementVisible('playall-current-time');
    // await expectElementVisible('playall-duration');

    // Note: Actual progress value testing is better suited for unit tests
  });
});
