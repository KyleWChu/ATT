/**
 * Firebase Service Mock
 *
 * Mocks Firebase Admin SDK for testing.
 * Since we use test token bypass in development, this mock is only used
 * if tests explicitly call the Firebase service (e.g., POST /auth endpoint).
 */

/**
 * Firebase User Interface
 * Matches the structure returned by Firebase Admin SDK
 */
interface FirebaseUser {
  uid: string;
  phoneNumber: string;
}

/**
 * Mock verifyIdToken function
 *
 * Returns test user data for valid test tokens.
 * Throws error for invalid tokens.
 *
 * @param token - Firebase ID token (or test token)
 * @returns Promise resolving to Firebase user data
 * @throws Error if token is invalid
 */
export async function verifyIdToken(token: string): Promise<FirebaseUser> {
  // Map of test tokens to Firebase user data
  const testTokens: Record<string, FirebaseUser> = {
    'valid-firebase-token-1': {
      uid: 'test-firebase-uid-1',
      phoneNumber: '+1234567890',
    },
    'valid-firebase-token-2': {
      uid: 'test-firebase-uid-2',
      phoneNumber: '+0987654321',
    },
    'valid-firebase-token-3': {
      uid: 'test-firebase-uid-3',
      phoneNumber: '+1111111111',
    },
  };

  // Return test user if token matches
  if (token in testTokens) {
    return testTokens[token];
  }

  // Simulate Firebase error for invalid tokens
  throw new Error('Firebase ID token has invalid signature');
}

/**
 * Mock initialize function
 * No-op for tests since we don't need real Firebase
 */
export function initialize(): void {
  // No-op in tests
}
