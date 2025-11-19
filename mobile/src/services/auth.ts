/**
 * Firebase Authentication Service
 *
 * Handles phone authentication flow using Firebase and backend JWT exchange.
 *
 * Flow:
 * 1. User enters phone number → sendVerificationCode()
 * 2. Firebase sends SMS with 6-digit code
 * 3. User enters code → verifyCode()
 * 4. Firebase verifies code → Get Firebase ID token
 * 5. Exchange Firebase token for backend JWT → Return JWT + User data
 *
 * Implemented in Task #40
 */

import auth, { FirebaseAuthTypes } from '@react-native-firebase/auth';
import { api } from './api';
import { AuthResponse } from '../types/api';
import { isE2EMode } from '../config/e2eConfig';
import { mockFirebaseAuth } from './mocks/mockFirebaseAuth';

// ═════════════════════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═════════════════════════════════════════════════════════════════════════════

export interface VerificationResult {
  /** Backend JWT token (7-day expiration) */
  token: string;

  /** Authenticated user data from backend */
  user: {
    userID: string;
    phoneNumber: string;
    lastLoginAt: string;
  };
}

export interface AuthError {
  code: string;
  message: string;
  originalError?: any;
}

// ═════════════════════════════════════════════════════════════════════════════
// FIREBASE AUTH SERVICE
// ═════════════════════════════════════════════════════════════════════════════

export const authService = {
  /**
   * Step 1: Send verification code to phone number
   *
   * Initiates Firebase phone authentication by sending a 6-digit SMS code.
   *
   * @param phoneNumber - Phone number in E.164 format (e.g., +1234567890)
   * @returns Firebase confirmation object (needed for verifyCode step)
   * @throws AuthError if Firebase fails to send code
   *
   * @example
   * const confirmation = await authService.sendVerificationCode('+14155551234');
   */
  sendVerificationCode: async (
    phoneNumber: string
  ): Promise<FirebaseAuthTypes.ConfirmationResult> => {
    try {
      // ─────────────────────────────────────────────────────────────────────────
      // E2E TEST MODE: Use mock Firebase to prevent test data
      // ─────────────────────────────────────────────────────────────────────────
      if (isE2EMode) {
        console.log('[Auth][E2E] Using mock Firebase auth');
        return mockFirebaseAuth.sendVerificationCode(phoneNumber) as any;
      }

      // Validate phone number format (basic E.164 check)
      if (!phoneNumber.startsWith('+')) {
        throw {
          code: 'auth/invalid-phone-number',
          message: 'Phone number must be in E.164 format (e.g., +1234567890)',
        } as AuthError;
      }

      // Send SMS verification code via Firebase
      const confirmation = await auth().signInWithPhoneNumber(phoneNumber);

      console.log('[Auth] Verification code sent to:', phoneNumber);
      return confirmation;
    } catch (error: any) {
      console.error('[Auth] Failed to send verification code:', error);

      // Parse Firebase error codes
      const authError: AuthError = {
        code: error.code || 'auth/unknown',
        message: parseFirebaseError(error.code) || error.message,
        originalError: error,
      };

      throw authError;
    }
  },

  /**
   * Step 2: Verify SMS code and complete authentication
   *
   * Full authentication flow:
   * - Verifies SMS code with Firebase
   * - Gets Firebase ID token
   * - Exchanges Firebase token for backend JWT
   * - Returns JWT + User data for storage
   *
   * @param confirmation - Confirmation object from sendVerificationCode()
   * @param code - 6-digit SMS verification code entered by user
   * @returns JWT token and user data from backend
   * @throws AuthError if verification fails (Firebase or backend)
   *
   * @example
   * const result = await authService.verifyCode(confirmation, '123456');
   * // result = { token: 'jwt...', user: { userID: '...', phoneNumber: '+1...', lastLoginAt: '...' } }
   */
  verifyCode: async (
    confirmation: FirebaseAuthTypes.ConfirmationResult,
    code: string
  ): Promise<VerificationResult> => {
    try {
      // ─────────────────────────────────────────────────────────────────────────
      // STEP 1: Verify SMS code with Firebase
      // ─────────────────────────────────────────────────────────────────────────

      console.log('[Auth] Verifying SMS code...');
      const userCredential = await confirmation.confirm(code);

      if (!userCredential || !userCredential.user) {
        throw {
          code: 'auth/verification-failed',
          message: 'Verification succeeded but no user returned',
        } as AuthError;
      }

      // ─────────────────────────────────────────────────────────────────────────
      // STEP 2: Get Firebase ID token
      // ─────────────────────────────────────────────────────────────────────────

      const user = userCredential.user; // Extract user for type narrowing
      console.log('[Auth] Getting Firebase ID token...');
      const firebaseToken = await user.getIdToken();

      if (!firebaseToken) {
        throw {
          code: 'auth/token-failed',
          message: 'Failed to get Firebase ID token',
        } as AuthError;
      }

      // ─────────────────────────────────────────────────────────────────────────
      // STEP 3: Exchange Firebase token for backend JWT
      // ─────────────────────────────────────────────────────────────────────────

      console.log('[Auth] Exchanging Firebase token for backend JWT...');
      const authResponse: AuthResponse = await api.auth.authenticate(firebaseToken);

      console.log('[Auth] Authentication successful for user:', authResponse.user.userID);

      // Return JWT + User data (caller will save to storage and update auth store)
      return {
        token: authResponse.token,
        user: authResponse.user,
      };
    } catch (error: any) {
      console.error('[Auth] Verification failed:', error);

      // Handle Firebase errors
      if (error.code?.startsWith('auth/')) {
        throw {
          code: error.code,
          message: parseFirebaseError(error.code) || error.message,
          originalError: error,
        } as AuthError;
      }

      // Handle backend API errors (from api.ts error interceptor)
      if (error.error) {
        throw {
          code: `backend/${error.error}`,
          message: error.message || 'Backend authentication failed',
          originalError: error,
        } as AuthError;
      }

      // Unknown error
      throw {
        code: 'auth/unknown',
        message: error.message || 'An unexpected error occurred during verification',
        originalError: error,
      } as AuthError;
    }
  },

  /**
   * Sign out current user (Firebase only - caller should clear storage)
   *
   * Note: This only signs out from Firebase. The caller (auth store) is
   * responsible for clearing SecureStore and AsyncStorage.
   */
  signOut: async (): Promise<void> => {
    try {
      // E2E mode: Use mock sign out
      if (isE2EMode) {
        await mockFirebaseAuth.signOut();
        console.log('[Auth][E2E] Mock Firebase sign out successful');
        return;
      }

      await auth().signOut();
      console.log('[Auth] Firebase sign out successful');
    } catch (error) {
      console.error('[Auth] Firebase sign out failed:', error);
      // Don't throw - allow logout to continue even if Firebase fails
    }
  },

  /**
   * Get current Firebase user (if any)
   * @returns Firebase user or null
   */
  getCurrentUser: (): FirebaseAuthTypes.User | null => {
    // E2E mode: Return mock user
    if (isE2EMode) {
      return mockFirebaseAuth.getCurrentUser() as any;
    }

    return auth().currentUser;
  },
};

// ═════════════════════════════════════════════════════════════════════════════
// UTILITY - PARSE FIREBASE ERROR CODES
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Convert Firebase error codes to user-friendly messages
 */
function parseFirebaseError(errorCode: string): string {
  switch (errorCode) {
    // Phone number errors
    case 'auth/invalid-phone-number':
      return 'Invalid phone number. Please use format: +1234567890';
    case 'auth/missing-phone-number':
      return 'Phone number is required';

    // Verification code errors
    case 'auth/invalid-verification-code':
      return 'Invalid verification code. Please check and try again.';
    case 'auth/code-expired':
      return 'Verification code expired. Please request a new code.';
    case 'auth/missing-verification-code':
      return 'Verification code is required';

    // Rate limiting
    case 'auth/too-many-requests':
      return 'Too many attempts. Please try again later.';
    case 'auth/quota-exceeded':
      return 'SMS quota exceeded. Please try again later.';

    // Network errors
    case 'auth/network-request-failed':
      return 'Network error. Please check your connection and try again.';

    // Other errors
    case 'auth/operation-not-allowed':
      return 'Phone authentication is not enabled. Please contact support.';
    case 'auth/captcha-check-failed':
      return 'CAPTCHA verification failed. Please try again.';

    default:
      return 'An error occurred during authentication. Please try again.';
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═════════════════════════════════════════════════════════════════════════════

export default authService;
