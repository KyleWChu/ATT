/**
 * Mock Firebase Auth Service for E2E Tests
 *
 * This file provides mock implementations of Firebase auth methods
 * to prevent E2E tests from hitting real Firebase and creating test data.
 *
 * The real auth service should check isE2EMode and use these mocks
 * when running in test mode.
 */

import { E2EConfig } from '../../config/e2eConfig';

/**
 * Mock confirmation result from sendVerificationCode
 */
export interface MockConfirmation {
  confirm: (code: string) => Promise<MockUserCredential>;
}

/**
 * Mock user credential from Firebase
 */
export interface MockUserCredential {
  user: {
    uid: string;
    phoneNumber: string | null;
    getIdToken: () => Promise<string>;
  };
}

/**
 * Mock Firebase auth service for E2E tests
 */
export const mockFirebaseAuth = {
  /**
   * Mock sendVerificationCode
   * Returns a mock confirmation object
   */
  async sendVerificationCode(phoneNumber: string): Promise<MockConfirmation> {
    console.log(`[E2E Mock] sendVerificationCode called with: ${phoneNumber}`);

    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 500));

    return {
      confirm: async (code: string) => {
        console.log(`[E2E Mock] confirm called with code: ${code}`);

        // Simulate network delay
        await new Promise((resolve) => setTimeout(resolve, 500));

        // Check if code is valid
        if (code !== E2EConfig.validVerificationCode) {
          throw new Error('Invalid verification code');
        }

        // Return mock user credential
        return {
          user: {
            uid: E2EConfig.mockUser.id,
            phoneNumber: E2EConfig.mockUser.phoneNumber,
            getIdToken: async () => {
              console.log('[E2E Mock] getIdToken called');
              return E2EConfig.mockFirebaseToken;
            },
          },
        };
      },
    };
  },

  /**
   * Mock getCurrentUser
   */
  getCurrentUser() {
    console.log('[E2E Mock] getCurrentUser called');
    return {
      uid: E2EConfig.mockUser.id,
      phoneNumber: E2EConfig.mockUser.phoneNumber,
      getIdToken: async () => E2EConfig.mockFirebaseToken,
    };
  },

  /**
   * Mock signOut
   */
  async signOut() {
    console.log('[E2E Mock] signOut called');
    await new Promise((resolve) => setTimeout(resolve, 200));
  },
};

/**
 * Example integration in your real auth service:
 *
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
 *     const confirmation = await auth().signInWithPhoneNumber(phoneNumber);
 *     return confirmation;
 *   },
 *   // ... other methods
 * };
 * ```
 */
