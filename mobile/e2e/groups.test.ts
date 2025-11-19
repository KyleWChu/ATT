/**
 * Group Management E2E Tests
 *
 * Task #59: Write group management tests (2 tests) - 45 min
 *
 * Tests:
 * 1. Create group (name, add members, submit)
 * 2. Group list display (shows groups, unheard counts, navigation)
 *
 * Dependencies:
 * - Detox setup complete
 * - Group screens with testID props
 * - Mocked API responses
 */

import { device, element, by, expect as detoxExpect, waitFor } from 'detox';
import {
  waitForElementVisible,
  typeIntoInput,
  tapButton,
  expectTextVisible,
  expectElementVisible,
  loginUser,
  mockGroup,
  mockUser,
} from './helpers';

describe('Group Management', () => {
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

    // Login before each test
    await loginUser();
  });

  /**
   * Test 1: Create Group
   *
   * This test verifies the group creation flow:
   * 1. User is on home/groups screen
   * 2. User taps "Create Group" button
   * 3. User enters group name
   * 4. User adds member phone numbers
   * 5. User submits form
   * 6. Group is created and appears in list
   */
  it('should create a new group', async () => {
    // Step 1: Verify we're on group list screen
    await waitForElementVisible('group-list-screen', 10000);

    // Step 2: Tap "Create Group" button (usually a FAB or header button)
    await tapButton('create-group-button');

    // Step 3: Wait for create group screen
    await waitForElementVisible('create-group-screen', 5000);

    // Step 4: Enter group name
    const testGroupName = 'Family Group';
    await typeIntoInput('group-name-input', testGroupName);

    // Step 5: Add first member
    const member1Phone = '+15559876543';
    await typeIntoInput('member-phone-input', member1Phone);

    // Step 6: If there's an "Add Member" button (for adding multiple members)
    // Some implementations may have a list where you add multiple members
    // For now, assume single input or the form handles multiple comma-separated
    // await tapButton('add-member-button');

    // Step 7: Add second member (if supported)
    // await typeIntoInput('member-phone-input', '+15558765432');
    // await tapButton('add-member-button');

    // Step 8: Submit the form
    await tapButton('create-group-submit-button');

    // Step 9: Wait for loading to complete
    await waitFor(element(by.id('create-group-submit-button')))
      .not.toHaveLabel('Creating...')
      .withTimeout(5000);

    // Step 10: Should navigate back to group list
    await waitForElementVisible('group-list-screen', 10000);

    // Step 11: Verify the new group appears in the list
    // Note: The testID might be dynamic based on group name or ID
    await expectTextVisible(testGroupName);

    // Step 12: Verify group has correct member count
    // This depends on your UI - might show "3 members" or similar
    // await expectTextVisible('3 members');
  });

  /**
   * Test 2: Group List Display
   *
   * This test verifies the group list screen:
   * 1. Groups are fetched and displayed
   * 2. Each group shows name and unheard count
   * 3. Tapping a group navigates to group chat
   * 4. Empty state is shown when no groups exist (optional)
   */
  it('should display list of groups', async () => {
    // Step 1: Verify we're on group list screen
    await waitForElementVisible('group-list-screen', 10000);

    // Step 2: Wait for groups to load
    // The mock will return a list of groups
    await waitFor(element(by.id('group-list-flatlist')))
      .toBeVisible()
      .withTimeout(5000);

    // Step 3: Verify mock group is displayed
    await expectTextVisible(mockGroup.name);

    // Step 4: Verify unheard count badge is shown
    // This depends on your UI implementation - might be a badge or text
    if (mockGroup.unheardCount > 0) {
      await expectTextVisible(`${mockGroup.unheardCount}`);
    }

    // Step 5: Verify member count or member info is shown
    // await expectTextVisible(`${mockGroup.members.length} members`);

    // Step 6: Tap on a group to navigate to chat
    await tapButton(`group-item-${mockGroup.id}`);

    // Step 7: Should navigate to group chat screen
    await waitForElementVisible('group-chat-screen', 5000);

    // Step 8: Verify group chat header shows group name
    await expectTextVisible(mockGroup.name);
  });

});
