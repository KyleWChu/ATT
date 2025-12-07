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

/**
 * Push Notification Payload
 *
 * Data structure for push notification content.
 */
export interface PushNotificationPayload {
  /** Notification title (appears in notification banner) */
  title: string;
  /** Notification body text */
  body: string;
  /** Custom data to send with notification (for deep linking, etc.) */
  data?: {
    type: string;
    groupId: string;
    groupName: string;
    senderPhone: string;
    messageId?: string;
    [key: string]: string | undefined;
  };
}

/**
 * Send Push Notification to Device
 *
 * Sends a push notification to a specific device using its FCM token.
 * Uses Firebase Cloud Messaging (FCM) which handles delivery to both iOS (via APNs) and Android.
 *
 * @param deviceToken - FCM device token
 * @param payload - Notification content (title, body, data)
 * @returns Promise resolving to true if sent successfully, false otherwise
 *
 * @example
 * ```typescript
 * const success = await sendPushNotification(
 *   deviceToken,
 *   {
 *     title: 'New voice message',
 *     body: 'John Doe sent a message to Family',
 *     data: { type: 'new_message', groupId: 'abc123', groupName: 'Family' }
 *   }
 * );
 * ```
 */
export async function sendPushNotification(
  deviceToken: string,
  payload: PushNotificationPayload
): Promise<boolean> {
  // Ensure Firebase is initialized
  if (!firebaseApp) {
    console.error('❌ Cannot send notification: Firebase Admin SDK is not initialized');
    return false;
  }

  try {
    // Filter out undefined values from data (FCM requires all values to be strings)
    const cleanData: { [key: string]: string } = {};
    if (payload.data) {
      Object.entries(payload.data).forEach(([key, value]) => {
        if (value !== undefined) {
          cleanData[key] = value;
        }
      });
    }

    // Construct FCM message
    const message: admin.messaging.Message = {
      notification: {
        title: payload.title,
        body: payload.body,
      },
      data: cleanData,
      token: deviceToken,
      // APNs-specific configuration for iOS
      apns: {
        payload: {
          aps: {
            sound: 'default', // Play default notification sound
            // Let iOS handle badge count automatically
          },
        },
      },
      // Android-specific configuration
      android: {
        priority: 'high',
        notification: {
          sound: 'default',
          channelId: 'default', // Use default notification channel
        },
      },
    };

    // Send message via FCM
    const messageId = await admin.messaging().send(message);

    console.log('✅ Push notification sent successfully:', {
      timestamp: new Date().toISOString(),
      messageId,
      tokenPreview: deviceToken.substring(0, 20) + '...',
      title: payload.title,
    });

    return true;
  } catch (error: any) {
    // Log error but don't throw - notification failures shouldn't block message creation
    console.error('❌ Failed to send push notification:', {
      timestamp: new Date().toISOString(),
      error: error.message || error,
      errorCode: error.code,
      tokenPreview: deviceToken.substring(0, 20) + '...',
    });

    return false;
  }
}

/**
 * Send Push Notification to Multiple Devices
 *
 * Sends the same push notification to multiple devices.
 * Uses multicast for efficiency when sending to 2+ devices.
 *
 * @param deviceTokens - Array of FCM device tokens
 * @param payload - Notification content (title, body, data)
 * @returns Promise resolving to object with success/failure counts and invalid tokens
 *
 * @example
 * ```typescript
 * const result = await sendPushNotificationToMultipleDevices(
 *   ['token1', 'token2', 'token3'],
 *   { title: 'New message', body: 'Check it out!' }
 * );
 * console.log(`Sent to ${result.successCount}/${result.totalCount} devices`);
 * if (result.invalidTokens.length > 0) {
 *   console.log('Invalid tokens to clean up:', result.invalidTokens);
 * }
 * ```
 */
export async function sendPushNotificationToMultipleDevices(
  deviceTokens: string[],
  payload: PushNotificationPayload
): Promise<{
  successCount: number;
  failureCount: number;
  totalCount: number;
  invalidTokens: string[];
}> {
  // Ensure Firebase is initialized
  if (!firebaseApp) {
    console.error('❌ Cannot send notifications: Firebase Admin SDK is not initialized');
    return {
      successCount: 0,
      failureCount: deviceTokens.length,
      totalCount: deviceTokens.length,
      invalidTokens: [],
    };
  }

  // Handle empty array
  if (deviceTokens.length === 0) {
    return { successCount: 0, failureCount: 0, totalCount: 0, invalidTokens: [] };
  }

  // Handle single token case
  if (deviceTokens.length === 1) {
    const success = await sendPushNotification(deviceTokens[0], payload);
    return {
      successCount: success ? 1 : 0,
      failureCount: success ? 0 : 1,
      totalCount: 1,
      invalidTokens: success ? [] : [deviceTokens[0]], // Mark as potentially invalid if failed
    };
  }

  try {
    // Filter out undefined values from data (FCM requires all values to be strings)
    const cleanData: { [key: string]: string } = {};
    if (payload.data) {
      Object.entries(payload.data).forEach(([key, value]) => {
        if (value !== undefined) {
          cleanData[key] = value;
        }
      });
    }

    // Construct multicast message for multiple tokens
    const message: admin.messaging.MulticastMessage = {
      notification: {
        title: payload.title,
        body: payload.body,
      },
      data: cleanData,
      tokens: deviceTokens,
      apns: {
        payload: {
          aps: {
            sound: 'default',
            // Let iOS handle badge count automatically
          },
        },
      },
      android: {
        priority: 'high',
        notification: {
          sound: 'default',
          channelId: 'default',
        },
      },
    };

    // Send multicast message
    const response = await admin.messaging().sendEachForMulticast(message);

    console.log('✅ Multicast push notification sent:', {
      timestamp: new Date().toISOString(),
      successCount: response.successCount,
      failureCount: response.failureCount,
      totalCount: deviceTokens.length,
      title: payload.title,
    });

    // Collect invalid tokens that should be removed from database
    const invalidTokens: string[] = [];

    // Log individual failures and identify invalid tokens
    if (response.failureCount > 0) {
      response.responses.forEach((resp, idx) => {
        if (!resp.success) {
          const errorCode = resp.error?.code;

          // Check if this is an invalid/unregistered token error
          if (
            errorCode === 'messaging/invalid-registration-token' ||
            errorCode === 'messaging/registration-token-not-registered'
          ) {
            invalidTokens.push(deviceTokens[idx]);
            console.error('❌ Invalid/unregistered token detected:', {
              tokenPreview: deviceTokens[idx].substring(0, 20) + '...',
              errorCode,
            });
          } else {
            console.error('❌ Failed to send to device:', {
              tokenPreview: deviceTokens[idx].substring(0, 20) + '...',
              error: resp.error?.message,
              errorCode,
            });
          }
        }
      });
    }

    return {
      successCount: response.successCount,
      failureCount: response.failureCount,
      totalCount: deviceTokens.length,
      invalidTokens,
    };
  } catch (error: any) {
    console.error('❌ Multicast notification failed:', {
      timestamp: new Date().toISOString(),
      error: error.message || error,
      deviceCount: deviceTokens.length,
    });

    return {
      successCount: 0,
      failureCount: deviceTokens.length,
      totalCount: deviceTokens.length,
      invalidTokens: [],
    };
  }
}

// Auto-initialize Firebase when this module is imported
initializeFirebase();
