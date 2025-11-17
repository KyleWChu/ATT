/**
 * Test Helpers
 *
 * Utility functions and constants for writing integration tests.
 * Provides authenticated request helpers, test data factories, and cleanup utilities.
 */

import request from 'supertest';
import { Application } from 'express';
import { User } from '../src/models/User';
import { Group } from '../src/models/Group';
import { VoiceMessage } from '../src/models/VoiceMessage';

/**
 * Test User Constants
 *
 * These match the test users seeded in setupAfterEnv.ts
 * and the test token bypass in src/middleware/auth.ts
 */
export const TEST_USERS = {
  USER_1: {
    token: 'test-user-1',
    userID: 'test-user-id-1',
    firebaseUID: 'test-firebase-uid-1',
    phoneNumber: '+1234567890',
  },
  USER_2: {
    token: 'test-user-2',
    userID: 'test-user-id-2',
    firebaseUID: 'test-firebase-uid-2',
    phoneNumber: '+0987654321',
  },
  USER_3: {
    token: 'test-user-3',
    userID: 'test-user-id-3',
    firebaseUID: 'test-firebase-uid-3',
    phoneNumber: '+1111111111',
  },
} as const;

/**
 * Make an authenticated GET request with test token
 *
 * @param app - Express application instance
 * @param url - URL path to request
 * @param token - Test token (default: test-user-1)
 * @returns Supertest Test object
 *
 * @example
 * const response = await authenticatedGet(app, '/groups', TEST_USERS.USER_1.token);
 */
export function authenticatedGet(app: Application, url: string, token: string = TEST_USERS.USER_1.token) {
  return request(app).get(url).set('Authorization', `Bearer ${token}`);
}

/**
 * Make an authenticated POST request with test token
 *
 * @param app - Express application instance
 * @param url - URL path to request
 * @param body - Request body
 * @param token - Test token (default: test-user-1)
 * @returns Supertest Test object
 *
 * @example
 * const response = await authenticatedPost(app, '/groups', { name: 'Test Group' });
 */
export function authenticatedPost(
  app: Application,
  url: string,
  body: any,
  token: string = TEST_USERS.USER_1.token
) {
  return request(app).post(url).set('Authorization', `Bearer ${token}`).send(body);
}

/**
 * Make an authenticated PUT request with test token
 *
 * @param app - Express application instance
 * @param url - URL path to request
 * @param body - Request body
 * @param token - Test token (default: test-user-1)
 * @returns Supertest Test object
 *
 * @example
 * const response = await authenticatedPut(app, '/groups/123/members', { add: ['+1111111111'] });
 */
export function authenticatedPut(
  app: Application,
  url: string,
  body: any,
  token: string = TEST_USERS.USER_1.token
) {
  return request(app).put(url).set('Authorization', `Bearer ${token}`).send(body);
}

/**
 * Make an authenticated DELETE request with test token
 *
 * @param app - Express application instance
 * @param url - URL path to request
 * @param token - Test token (default: test-user-1)
 * @returns Supertest Test object
 *
 * @example
 * const response = await authenticatedDelete(app, '/groups/123/members/user-id');
 */
export function authenticatedDelete(app: Application, url: string, token: string = TEST_USERS.USER_1.token) {
  return request(app).delete(url).set('Authorization', `Bearer ${token}`);
}

/**
 * Create a test group
 *
 * Helper function to create a group for testing.
 *
 * @param name - Group name
 * @param createdBy - Creator user ID
 * @param memberUserIDs - Array of member user IDs (creator auto-included)
 * @returns Created group document
 *
 * @example
 * const group = await createTestGroup('Test Group', TEST_USERS.USER_1.userID, [TEST_USERS.USER_2.userID]);
 */
export async function createTestGroup(name: string, createdBy: string, memberUserIDs: string[] = []) {
  // Ensure creator is in members list
  const uniqueMembers = Array.from(new Set([createdBy, ...memberUserIDs]));

  const group = await Group.create({
    name,
    createdBy,
    members: uniqueMembers.map((userID) => ({
      userID,
      joinedAt: new Date(),
    })),
  });

  return group;
}

/**
 * Create a test voice message
 *
 * Helper function to create a voice message for testing.
 *
 * @param groupID - Group ID
 * @param senderID - Sender user ID
 * @param s3Key - S3 object key
 * @param duration - Message duration in seconds
 * @returns Created voice message document
 *
 * @example
 * const message = await createTestMessage(group.groupID, TEST_USERS.USER_1.userID, 'test-key.m4a', 30);
 */
export async function createTestMessage(groupID: string, senderID: string, s3Key: string, duration: number = 30) {
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 48); // 48 hours from now

  const message = await VoiceMessage.create({
    groupID,
    senderID,
    s3Key,
    duration,
    expiresAt,
    playedBy: [],
  });

  return message;
}

/**
 * Clean up all test data from database
 *
 * Removes all groups and messages, but keeps test users.
 *
 * @example
 * afterEach(async () => {
 *   await cleanupTestData();
 * });
 */
export async function cleanupTestData() {
  await Group.deleteMany({});
  await VoiceMessage.deleteMany({});
  // Keep users - they're needed for all tests
}

/**
 * Get test user by token
 *
 * Returns the test user object for a given token.
 *
 * @param token - Test token (e.g., 'test-user-1')
 * @returns Test user object or undefined
 *
 * @example
 * const user = getTestUser('test-user-1');
 * console.log(user.phoneNumber); // '+1234567890'
 */
export function getTestUser(token: string) {
  const userMap: Record<string, typeof TEST_USERS.USER_1> = {
    'test-user-1': TEST_USERS.USER_1,
    'test-user-2': TEST_USERS.USER_2,
    'test-user-3': TEST_USERS.USER_3,
  };

  return userMap[token];
}

/**
 * Wait for a condition to be true
 *
 * Utility function for testing async operations.
 *
 * @param condition - Function that returns a boolean or promise<boolean>
 * @param timeout - Maximum time to wait in milliseconds (default: 5000)
 * @param interval - Check interval in milliseconds (default: 100)
 * @returns Promise that resolves when condition is true, rejects on timeout
 *
 * @example
 * await waitFor(() => user.lastLoginAt !== undefined, 2000);
 */
export async function waitFor(
  condition: () => boolean | Promise<boolean>,
  timeout: number = 5000,
  interval: number = 100
): Promise<void> {
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    if (await condition()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, interval));
  }

  throw new Error(`Timeout waiting for condition after ${timeout}ms`);
}
