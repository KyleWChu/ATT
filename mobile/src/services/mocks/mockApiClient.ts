/**
 * Mock API Client for E2E Tests
 *
 * This file provides mock implementations of API calls
 * to prevent E2E tests from hitting real backend and creating test data.
 *
 * Note: For E2E tests, we actually want to test against a REAL backend
 * (local or staging), not mocks. These mocks are provided as an alternative
 * if you want pure UI testing without backend dependency.
 *
 * RECOMMENDED APPROACH: Use real backend for E2E tests, use these mocks
 * only if backend is unavailable or for pure UI flow testing.
 */

import { E2EConfig } from '../config/e2eConfig';

/**
 * Mock group data
 */
const mockGroups = [
  {
    id: 'group-123',
    name: 'Test Group',
    members: [
      {
        id: E2EConfig.mockUser.id,
        phoneNumber: E2EConfig.mockUser.phoneNumber,
        displayName: E2EConfig.mockUser.displayName,
      },
      {
        id: 'user-456',
        phoneNumber: '+15559876543',
        displayName: 'Friend 1',
      },
    ],
    unheardCount: 2,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

/**
 * Mock messages data
 */
const mockMessages = [
  {
    id: 'message-1',
    groupId: 'group-123',
    senderId: 'user-456',
    senderPhone: '+15559876543',
    senderDisplayName: 'Friend 1',
    audioUrl: 'https://mock-s3-url.com/audio-1.m4a',
    duration: 45,
    timestamp: new Date(Date.now() - 60000).toISOString(),
    expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
    playedBy: [],
  },
  {
    id: 'message-2',
    groupId: 'group-123',
    senderId: 'user-789',
    senderPhone: '+15558765432',
    senderDisplayName: 'Friend 2',
    audioUrl: 'https://mock-s3-url.com/audio-2.m4a',
    duration: 30,
    timestamp: new Date(Date.now() - 30000).toISOString(),
    expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
    playedBy: [],
  },
];

/**
 * Simulate network delay
 */
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Mock API client for E2E tests
 */
export const mockApiClient = {
  /**
   * Mock POST /auth
   */
  async authenticateWithFirebase(firebaseToken: string) {
    console.log('[E2E Mock API] POST /auth');
    await delay(300);

    return {
      token: E2EConfig.mockJWT,
      user: E2EConfig.mockUser,
    };
  },

  /**
   * Mock GET /groups
   */
  async getGroups() {
    console.log('[E2E Mock API] GET /groups');
    await delay(300);

    return mockGroups;
  },

  /**
   * Mock POST /groups
   */
  async createGroup(name: string, memberPhones: string[]) {
    console.log('[E2E Mock API] POST /groups', { name, memberPhones });
    await delay(300);

    const newGroup = {
      id: `group-${Date.now()}`,
      name,
      members: [
        {
          id: E2EConfig.mockUser.id,
          phoneNumber: E2EConfig.mockUser.phoneNumber,
          displayName: E2EConfig.mockUser.displayName,
        },
        ...memberPhones.map((phone, i) => ({
          id: `user-${Date.now()}-${i}`,
          phoneNumber: phone,
          displayName: `User ${i + 1}`,
        })),
      ],
      unheardCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    mockGroups.push(newGroup);
    return newGroup;
  },

  /**
   * Mock GET /groups/:id
   */
  async getGroup(groupId: string) {
    console.log('[E2E Mock API] GET /groups/:id', { groupId });
    await delay(300);

    return mockGroups.find((g) => g.id === groupId) || mockGroups[0];
  },

  /**
   * Mock GET /groups/:groupId/messages
   */
  async getMessages(groupId: string) {
    console.log('[E2E Mock API] GET /groups/:groupId/messages', { groupId });
    await delay(300);

    return mockMessages.filter((m) => m.groupId === groupId);
  },

  /**
   * Mock GET /groups/:groupId/unheard
   */
  async getUnheardMessages(groupId: string) {
    console.log('[E2E Mock API] GET /groups/:groupId/unheard', { groupId });
    await delay(300);

    return mockMessages.filter(
      (m) => m.groupId === groupId && !m.playedBy.includes(E2EConfig.mockUser.id)
    );
  },

  /**
   * Mock POST /messages/upload
   */
  async getUploadUrl() {
    console.log('[E2E Mock API] POST /messages/upload');
    await delay(300);

    return {
      uploadUrl: 'https://mock-s3-upload-url.com/upload',
      key: `mock-audio-key-${Date.now()}`,
    };
  },

  /**
   * Mock POST /messages
   */
  async createMessage(groupId: string, audioKey: string, duration: number) {
    console.log('[E2E Mock API] POST /messages', { groupId, audioKey, duration });
    await delay(300);

    const newMessage = {
      id: `message-${Date.now()}`,
      groupId,
      senderId: E2EConfig.mockUser.id,
      senderPhone: E2EConfig.mockUser.phoneNumber,
      senderDisplayName: E2EConfig.mockUser.displayName,
      audioUrl: `https://mock-s3-url.com/${audioKey}`,
      duration,
      timestamp: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
      playedBy: [],
    };

    mockMessages.push(newMessage);
    return newMessage;
  },

  /**
   * Mock PUT /messages/:id/played
   */
  async markMessageAsPlayed(messageId: string) {
    console.log('[E2E Mock API] PUT /messages/:id/played', { messageId });
    await delay(200);

    const message = mockMessages.find((m) => m.id === messageId);
    if (message && !message.playedBy.includes(E2EConfig.mockUser.id)) {
      message.playedBy.push(E2EConfig.mockUser.id);
    }

    return { success: true };
  },
};

/**
 * Example integration in your real API client:
 *
 * ```typescript
 * import { isE2EMode } from '../config/e2eConfig';
 * import { mockApiClient } from './mocks/mockApiClient';
 * import axios from 'axios';
 *
 * export const apiClient = {
 *   async getGroups() {
 *     if (isE2EMode) {
 *       return mockApiClient.getGroups();
 *     }
 *     // Real API call
 *     const response = await axios.get('/groups');
 *     return response.data;
 *   },
 *   // ... other methods
 * };
 * ```
 */
