import * as admin from 'firebase-admin';
import { config } from '../config';

/**
 * Firebase User Interface
 *
 * Represents the authenticated user data extracted from a Firebase ID token.
 * This is returned after successful token verification.
 */
export interface FirebaseUser {
  /** Firebase UID - unique identifier for the user */
  uid: string;
  /** User's phone number in E.164 format (e.g., +1234567890) */
  phoneNumber: string;
}

/**
 * Firebase Admin SDK Instance
 *
 * Singleton instance of the Firebase Admin SDK.
 * Initialized once when this module is first imported.
 */
let firebaseApp: admin.app.App | null = null;

/**
 * Initialize Firebase Admin SDK
 *
 * Loads the service account credentials from the path specified in config
 * and initializes the Firebase Admin SDK. This function is called automatically
 * when the module is first imported.
 *
 * @throws {Error} If service account file is invalid or initialization fails
 */
export function initializeFirebase(): void {
  if (firebaseApp) {
    // Already initialized, skip
    return;
  }

  try {
    // Load service account credentials from file
    const serviceAccount = require(config.firebase.serviceAccountPath);

    // Initialize Firebase Admin SDK
    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: config.firebase.projectId,
    });

    console.log('✅ Firebase Admin SDK initialized successfully');
  } catch (error) {
    console.error('❌ Failed to initialize Firebase Admin SDK:', error);
    throw new Error('Firebase initialization failed. Check your service account credentials.');
  }
}

/**
 * Verify Firebase ID Token
 *
 * Verifies a Firebase ID token sent from the client and extracts user information.
 * This is used to authenticate users who have logged in via Firebase Auth (phone auth).
 *
 * @param token - The Firebase ID token from the client (from Authorization header)
 * @returns Promise resolving to FirebaseUser with uid and phoneNumber
 * @throws {Error} If token is invalid, expired, or verification fails
 *
 * @example
 * ```typescript
 * try {
 *   const user = await verifyIdToken(idToken);
 *   console.log(`Authenticated user: ${user.phoneNumber} (${user.uid})`);
 * } catch (error) {
 *   console.error('Authentication failed:', error);
 * }
 * ```
 */
export async function verifyIdToken(token: string): Promise<FirebaseUser> {
  // Ensure Firebase is initialized
  if (!firebaseApp) {
    throw new Error('Firebase Admin SDK is not initialized. Call initializeFirebase() first.');
  }

  // Verify the ID token using Firebase Admin SDK
  // This will throw an error if the token is invalid, expired, or revoked
  const decodedToken = await admin.auth().verifyIdToken(token);

  // Extract and return the fields we need for our application
  return {
    uid: decodedToken.uid,
    phoneNumber: decodedToken.phone_number || '',
  };
}

/**
 * Get Firebase Admin App Instance
 *
 * Returns the initialized Firebase Admin app instance.
 * Useful for advanced Firebase operations beyond token verification.
 *
 * @returns The Firebase Admin app instance
 * @throws {Error} If Firebase is not initialized
 */
export function getFirebaseApp(): admin.app.App {
  if (!firebaseApp) {
    throw new Error('Firebase Admin SDK is not initialized. Call initializeFirebase() first.');
  }
  return firebaseApp;
}

// Auto-initialize Firebase when this module is imported
initializeFirebase();
