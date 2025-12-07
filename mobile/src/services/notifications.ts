/**
 * Push Notification Service
 *
 * Handles push notifications using Firebase Cloud Messaging (FCM).
 * Manages permission requests, device token registration, and notification handling.
 *
 * Features:
 * - Request notification permissions (iOS)
 * - Get and register FCM device token with backend
 * - Handle foreground notifications (app is open)
 * - Handle background/quit notifications (app is closed)
 * - Handle notification tap events with deep linking
 *
 * Implemented in Task #54
 */

import messaging from '@react-native-firebase/messaging';
import { Platform, Alert } from 'react-native';
import { notificationsApi } from './api';

// ═════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═════════════════════════════════════════════════════════════════════════════

/** Time to wait for APNs registration before requesting FCM token (ms) */
const APNS_REGISTRATION_DELAY = 1000;

/** Maximum attempts to get FCM token if APNs not ready */
const MAX_TOKEN_RETRY_ATTEMPTS = 3;

/** Delay between FCM token retry attempts (ms) */
const TOKEN_RETRY_DELAY = 2000;

// ═════════════════════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Notification payload structure from backend
 * Backend sends this data when a new voice message is created
 */
export interface NotificationData {
  /** Type of notification */
  type: 'new_message';
  /** Group ID to navigate to */
  groupId: string;
  /** Group name for display */
  groupName: string;
  /** Sender's phone number */
  senderPhone: string;
  /** Message ID (optional) */
  messageId?: string;
}

/**
 * Notification handler callback type
 * Called when user taps on a notification
 */
export type NotificationTapHandler = (data: NotificationData) => void;

// ═════════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Type guard to validate notification data
 * Checks if the data has all required fields for NotificationData
 */
function isValidNotificationData(data: any): data is NotificationData {
  return (
    data &&
    data.type === 'new_message' &&
    typeof data.groupId === 'string' &&
    typeof data.groupName === 'string' &&
    typeof data.senderPhone === 'string'
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// NOTIFICATION PERMISSION
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Request notification permissions from the user
 * iOS: Shows system permission dialog
 * Android: Permissions are granted by default (no dialog needed)
 *
 * @returns True if permissions granted, false otherwise
 */
export async function requestNotificationPermission(): Promise<boolean> {
  try {
    if (Platform.OS === 'ios') {
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;

      if (!enabled) {
        console.warn('[Notifications] Permission denied by user');
      }

      return enabled;
    } else {
      // Android: Permissions granted by default in most cases
      return true;
    }
  } catch (error) {
    console.error('[Notifications] Failed to request permission:', error);
    return false;
  }
}

/**
 * Check if notification permissions are already granted
 *
 * @returns True if permissions granted, false otherwise
 */
export async function checkNotificationPermission(): Promise<boolean> {
  try {
    const authStatus = await messaging().hasPermission();
    return (
      authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
      authStatus === messaging.AuthorizationStatus.PROVISIONAL
    );
  } catch (error) {
    console.error('[Notifications] Failed to check permission:', error);
    return false;
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// DEVICE TOKEN REGISTRATION
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Get FCM device token for this device
 * This token is used by the backend to send push notifications
 *
 * @returns FCM device token string, or null if unavailable
 */
export async function getDeviceToken(): Promise<string | null> {
  try {
    // Register for remote notifications (iOS requirement)
    if (Platform.OS === 'ios') {
      const isRegistered = messaging().isDeviceRegisteredForRemoteMessages;

      if (!isRegistered) {
        await messaging().registerDeviceForRemoteMessages();
        console.log('[Notifications] iOS device registered for remote messages');
      }
    }

    // Get FCM token (retry if APNs token not ready on iOS)
    let token = null;
    let attempts = 0;

    while (!token && attempts < MAX_TOKEN_RETRY_ATTEMPTS) {
      attempts++;

      // On iOS, check APNs registration status before requesting FCM token
      if (Platform.OS === 'ios') {
        const isRegistered = messaging().isDeviceRegisteredForRemoteMessages;
        if (!isRegistered) {
          console.log(`[Notifications] Attempt ${attempts}: Waiting for APNs registration...`);
          await new Promise((resolve) => setTimeout(resolve, TOKEN_RETRY_DELAY));
          continue; // Skip to next iteration
        }
      }

      try {
        token = await messaging().getToken();

        if (token) {
          console.log('[Notifications] FCM token obtained successfully');
        }
      } catch (err: any) {
        console.warn(`[Notifications] Attempt ${attempts} failed:`, err.message);

        if (attempts < MAX_TOKEN_RETRY_ATTEMPTS) {
          // Wait before retrying
          await new Promise((resolve) => setTimeout(resolve, TOKEN_RETRY_DELAY));
        } else {
          throw err;
        }
      }
    }

    if (!token) {
      console.warn('[Notifications] Failed to get FCM token after all retry attempts');
    }

    return token;
  } catch (error) {
    console.error('[Notifications] Failed to get device token:', error);
    return null;
  }
}

/**
 * Register device token with backend
 * Sends FCM token to backend so it can send push notifications to this device
 *
 * @returns True if registration successful, false otherwise
 */
export async function registerDeviceWithBackend(): Promise<boolean> {
  try {
    const token = await getDeviceToken();

    if (!token) {
      console.warn('[Notifications] No device token available for registration');
      return false;
    }

    // Call backend API to register token
    await notificationsApi.registerDevice(token, Platform.OS as 'ios' | 'android');

    console.log('[Notifications] Device token registered with backend successfully');
    return true;
  } catch (error: any) {
    console.error('[Notifications] Failed to register device with backend:', error.message || error);
    return false;
  }
}

/**
 * Setup token refresh listener
 * FCM tokens can be refreshed by Firebase, we need to update backend when this happens
 *
 * @returns Unsubscribe function to stop listening
 */
export function setupTokenRefreshListener(): () => void {
  const unsubscribe = messaging().onTokenRefresh(async (newToken) => {
    console.log('[Notifications] FCM token refreshed:', newToken.substring(0, 20) + '...');

    try {
      // Re-register new token with backend
      await notificationsApi.registerDevice(newToken, Platform.OS as 'ios' | 'android');
      console.log('[Notifications] New token registered with backend');
    } catch (error) {
      console.error('[Notifications] Failed to register refreshed token:', error);
    }
  });

  return unsubscribe;
}

// ═════════════════════════════════════════════════════════════════════════════
// NOTIFICATION HANDLERS
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Setup foreground notification handler
 * Called when a notification arrives while app is in foreground (user is actively using app)
 *
 * @returns Unsubscribe function to stop listening
 */
export function setupForegroundNotificationHandler(): () => void {
  const unsubscribe = messaging().onMessage(async (remoteMessage) => {
    console.log('[Notifications] Foreground notification received');

    // Extract notification
    const { notification } = remoteMessage;

    if (notification) {
      // Show alert to user (since iOS doesn't show banner when app is in foreground by default)
      Alert.alert(
        notification.title || 'New Message',
        notification.body || 'You have a new voice message',
        [{ text: 'OK' }]
      );
    }

    // Note: Deep linking for foreground notifications not implemented yet
    // Would use remoteMessage.data to navigate to specific group
  });

  return unsubscribe;
}

/**
 * Setup background notification handler
 * Called when notification arrives while app is in background or quit state
 * This handler runs in a headless JS context (no UI access)
 *
 * Note: This handler is for background processing only (e.g., updating local data)
 * For navigation on tap, use setupNotificationTapHandler instead
 */
export function setupBackgroundNotificationHandler(): void {
  messaging().setBackgroundMessageHandler(async (remoteMessage) => {
    console.log('[Notifications] Background notification received:', remoteMessage);

    // Background processing logic here (e.g., update local cache, badges, etc.)
    // Note: Cannot navigate or show UI here - use setupNotificationTapHandler for that
  });
}

/**
 * Setup notification tap handler
 * Called when user taps on a notification (from any state: foreground, background, quit)
 *
 * @param handler - Callback function to handle notification tap with deep linking
 * @returns Unsubscribe function to stop listening
 */
export function setupNotificationTapHandler(handler: NotificationTapHandler): () => void {
  // Handle notification tap when app is opened from quit state
  messaging()
    .getInitialNotification()
    .then((remoteMessage) => {
      if (remoteMessage?.data) {
        console.log('[Notifications] App opened from quit state via notification');

        if (isValidNotificationData(remoteMessage.data)) {
          handler(remoteMessage.data);
        }
      }
    });

  // Handle notification tap when app is in background or foreground
  const unsubscribe = messaging().onNotificationOpenedApp((remoteMessage) => {
    if (remoteMessage?.data) {
      console.log('[Notifications] App opened from background via notification');

      if (isValidNotificationData(remoteMessage.data)) {
        handler(remoteMessage.data);
      }
    }
  });

  return unsubscribe;
}

// ═════════════════════════════════════════════════════════════════════════════
// INITIALIZATION & CLEANUP
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Initialize notification service
 * Call this once when app starts (e.g., in App.tsx)
 *
 * Steps:
 * 1. Request permissions
 * 2. Get device token
 * 3. Register token with backend
 * 4. Setup listeners for foreground notifications and token refresh
 *
 * @param onNotificationTap - Handler for when user taps a notification
 * @returns Cleanup function to unsubscribe from all listeners
 */
export async function initializeNotifications(
  onNotificationTap: NotificationTapHandler
): Promise<() => void> {
  console.log('[Notifications] Initializing notification service...');

  // Step 1: Request permissions
  const hasPermission = await requestNotificationPermission();

  if (!hasPermission) {
    console.warn('[Notifications] Permission denied - notifications will not work');
    return () => {}; // Return empty cleanup function
  }

  // Step 2 & 3: Get token and register with backend
  const registered = await registerDeviceWithBackend();

  if (!registered) {
    console.warn('[Notifications] Failed to register device - notifications may not be delivered');
  }

  // Step 4: Setup listeners
  const unsubscribeForeground = setupForegroundNotificationHandler();
  const unsubscribeTokenRefresh = setupTokenRefreshListener();
  const unsubscribeTap = setupNotificationTapHandler(onNotificationTap);

  // Setup background handler (no cleanup needed - it's global)
  setupBackgroundNotificationHandler();

  console.log('[Notifications] Notification service initialized successfully');

  // Return cleanup function that unsubscribes from all listeners
  return () => {
    unsubscribeForeground();
    unsubscribeTokenRefresh();
    unsubscribeTap();
    console.log('[Notifications] Notification service cleaned up');
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═════════════════════════════════════════════════════════════════════════════

export const notificationService = {
  // Initialization
  initialize: initializeNotifications,

  // Permissions
  requestPermission: requestNotificationPermission,
  checkPermission: checkNotificationPermission,

  // Token management
  getDeviceToken,
  registerDeviceWithBackend,

  // Individual handlers (for advanced use cases)
  setupForegroundNotificationHandler,
  setupBackgroundNotificationHandler,
  setupNotificationTapHandler,
  setupTokenRefreshListener,
};

export default notificationService;
