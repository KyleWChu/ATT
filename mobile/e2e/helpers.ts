/**
 * E2E Test Helpers
 *
 * Task #57: Setup Detox testing framework
 *
 * Provides utilities for:
 * - Mocking Firebase authentication
 * - Mocking API responses
 * - Test data generation
 * - Common test actions
 */

import { device, element, by, expect as detoxExpect, waitFor } from 'detox';

// ═════════════════════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═════════════════════════════════════════════════════════════════════════════

export interface TestUser {
  id: string;
  phoneNumber: string;
  displayName: string;
  token: string;
}

export interface TestGroup {
  id: string;
  name: string;
  members: Array<{ id: string; phoneNumber: string; displayName: string }>;
  unheardCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TestMessage {
  id: string;
  groupId: string;
  senderId: string;
  senderPhone: string;
  senderDisplayName: string;
  audioUrl: string;
  duration: number;
  timestamp: string;
  expiresAt: string;
  playedBy: string[];
}

// ═════════════════════════════════════════════════════════════════════════════
// MOCK DATA GENERATORS
// ═════════════════════════════════════════════════════════════════════════════

export const mockUser: TestUser = {
  id: 'user-123',
  phoneNumber: '+15551234567',
  displayName: 'Test User',
  token: 'mock-jwt-token-123456',
};

export const mockGroup: TestGroup = {
  id: 'group-123',
  name: 'Test Group',
  members: [
    { id: 'user-123', phoneNumber: '+15551234567', displayName: 'Test User' },
    { id: 'user-456', phoneNumber: '+15559876543', displayName: 'Friend 1' },
  ],
  unheardCount: 2,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export const mockMessage: TestMessage = {
  id: 'message-123',
  groupId: 'group-123',
  senderId: 'user-456',
  senderPhone: '+15559876543',
  senderDisplayName: 'Friend 1',
  audioUrl: 'https://mock-s3-url.com/audio.m4a',
  duration: 45,
  timestamp: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
  playedBy: [],
};

export function generateMockMessages(count: number, groupId: string): TestMessage[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `message-${i + 1}`,
    groupId,
    senderId: `user-${i % 2 === 0 ? '456' : '789'}`,
    senderPhone: i % 2 === 0 ? '+15559876543' : '+15558765432',
    senderDisplayName: i % 2 === 0 ? 'Friend 1' : 'Friend 2',
    audioUrl: `https://mock-s3-url.com/audio-${i + 1}.m4a`,
    duration: 30 + i * 5,
    timestamp: new Date(Date.now() - (count - i) * 60000).toISOString(),
    expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
    playedBy: [],
  }));
}

// ═════════════════════════════════════════════════════════════════════════════
// MOCK API RESPONSES
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Setup mock API interceptors for testing
 * Note: This requires mocking at the network level or using mock service workers
 * For now, we'll document the expected API responses
 */
export const mockApiResponses = {
  // Auth
  postAuth: {
    success: {
      token: mockUser.token,
      user: {
        id: mockUser.id,
        phoneNumber: mockUser.phoneNumber,
        displayName: mockUser.displayName,
      },
    },
    error: {
      error: 'Invalid Firebase token',
    },
  },

  // Groups
  getGroups: {
    success: [mockGroup],
  },
  postGroups: {
    success: mockGroup,
  },
  getGroupById: {
    success: mockGroup,
  },

  // Messages
  getMessages: {
    success: generateMockMessages(3, mockGroup.id),
  },
  getUnheardMessages: {
    success: generateMockMessages(2, mockGroup.id),
  },
  postUpload: {
    success: {
      uploadUrl: 'https://mock-s3-upload-url.com',
      key: 'mock-audio-key-123',
    },
  },
  postMessage: {
    success: mockMessage,
  },
  putMessagePlayed: {
    success: { success: true },
  },
};

// ═════════════════════════════════════════════════════════════════════════════
// FIREBASE MOCK HELPERS
// ═════════════════════════════════════════════════════════════════════════════

export const mockFirebaseAuth = {
  validCode: '123456',
  invalidCode: '000000',
  validConfirmationId: 'mock-confirmation-id-123',
};

// ═════════════════════════════════════════════════════════════════════════════
// TEST UTILITIES
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Wait for element to be visible with timeout
 */
export async function waitForElementVisible(
  testID: string,
  timeout: number = 10000
): Promise<void> {
  await waitFor(element(by.id(testID)))
    .toBeVisible()
    .withTimeout(timeout);
}

/**
 * Type text into input field
 */
export async function typeIntoInput(testID: string, text: string): Promise<void> {
  await element(by.id(testID)).tap();
  // For phone input, use replaceText to trigger paste logic
  // For other inputs, use typeText
  if (testID === 'phone-input') {
    // Remove +1 prefix if present (country code is already selected)
    const digits = text.replace(/^\+1/, '');
    await element(by.id(testID)).replaceText(digits);
    // Wait for paste logic to complete and inputs to update
    await new Promise(resolve => setTimeout(resolve, 500));
  } else {
    await element(by.id(testID)).typeText(text);
  }
}

/**
 * Tap button and wait for response
 */
export async function tapButton(testID: string): Promise<void> {
  // Wait for button to be visible and potentially enabled
  await waitFor(element(by.id(testID)))
    .toBeVisible()
    .withTimeout(5000);
  await element(by.id(testID)).tap();
}

/**
 * Scroll to element in ScrollView
 */
export async function scrollToElement(
  scrollViewTestID: string,
  elementTestID: string,
  direction: 'down' | 'up' = 'down'
): Promise<void> {
  await waitFor(element(by.id(elementTestID)))
    .toBeVisible()
    .whileElement(by.id(scrollViewTestID))
    .scroll(200, direction);
}

/**
 * Wait for app initialization to complete
 * The app shows "Setting up After the Tone..." while initializing
 */
export async function waitForAppReady(timeout: number = 30000): Promise<void> {
  // Wait for loading screen to disappear
  await waitFor(element(by.text('Setting up After the Tone...')))
    .not.toBeVisible()
    .withTimeout(timeout);

  // Small delay to ensure navigation has settled
  await new Promise(resolve => setTimeout(resolve, 500));
}

/**
 * Login helper - completes full auth flow
 */
export async function loginUser(
  phoneNumber: string = mockUser.phoneNumber,
  code: string = mockFirebaseAuth.validCode
): Promise<void> {
  // Wait for app to finish initializing
  await waitForAppReady();

  // Wait for login screen
  await waitForElementVisible('login-screen');

  // Enter phone number
  await typeIntoInput('phone-input', phoneNumber);

  // Tap send code button
  await tapButton('send-code-button');

  // Wait for verification screen
  await waitForElementVisible('verification-screen');

  // Enter verification code
  await typeIntoInput('code-input', code);

  // Tap verify button
  await tapButton('verify-button');

  // Wait for home screen
  await waitForElementVisible('home-screen', 15000);
}

/**
 * Logout helper
 */
export async function logoutUser(): Promise<void> {
  // Navigate to profile
  await tapButton('profile-tab');
  await waitForElementVisible('profile-screen');

  // Tap logout button
  await tapButton('logout-button');

  // Wait for login screen
  await waitForElementVisible('login-screen');
}

/**
 * Create mock group in tests
 */
export async function createMockGroup(
  groupName: string = 'Test Group',
  memberPhones: string[] = ['+15559876543']
): Promise<void> {
  // Tap create group button
  await tapButton('create-group-button');
  await waitForElementVisible('create-group-screen');

  // Enter group name
  await typeIntoInput('group-name-input', groupName);

  // Add members
  for (const phone of memberPhones) {
    await typeIntoInput('member-phone-input', phone);
    await tapButton('add-member-button');
  }

  // Submit
  await tapButton('create-group-submit');

  // Wait to return to group list
  await waitForElementVisible('group-list-screen');
}

/**
 * Navigate to group chat
 */
export async function navigateToGroupChat(groupName: string): Promise<void> {
  await tapButton(`group-item-${groupName}`);
  await waitForElementVisible('group-chat-screen');
}

/**
 * Verify text is visible
 */
export async function expectTextVisible(text: string): Promise<void> {
  await detoxExpect(element(by.text(text))).toBeVisible();
}

/**
 * Verify element exists
 */
export async function expectElementExists(testID: string): Promise<void> {
  await detoxExpect(element(by.id(testID))).toExist();
}

/**
 * Verify element is visible
 */
export async function expectElementVisible(testID: string): Promise<void> {
  await detoxExpect(element(by.id(testID))).toBeVisible();
}

/**
 * Verify element is not visible
 */
export async function expectElementNotVisible(testID: string): Promise<void> {
  await detoxExpect(element(by.id(testID))).not.toBeVisible();
}

/**
 * Wait for a specific time (use sparingly)
 */
export async function wait(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

// ═════════════════════════════════════════════════════════════════════════════
// DEVICE HELPERS
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Reload React Native bundle
 */
export async function reloadApp(): Promise<void> {
  await device.reloadReactNative();
}

/**
 * Launch app with permissions pre-granted
 */
export async function launchAppWithPermissions(): Promise<void> {
  await device.launchApp({
    permissions: {
      microphone: 'YES',
      notifications: 'YES',
    },
    newInstance: true,
  });
}

/**
 * Terminate and relaunch app
 */
export async function restartApp(): Promise<void> {
  await device.terminateApp();
  await device.launchApp({ newInstance: true });
}
