/**
 * User Type Definition
 *
 * Represents a registered user in the system.
 * Users are identified by phone number and authenticated via Firebase.
 *
 * Fields match backend User model (src/models/User.ts).
 */

/**
 * User Interface
 *
 * Core user data returned from the backend API.
 * Dates are ISO strings as received from API responses.
 */
export interface User {
  /** Unique user identifier (UUID) */
  userID: string;

  /** User's phone number in E.164 format (e.g., +1234567890) */
  phoneNumber: string;

  /** Optional display name for the user */
  displayName?: string;

  /** ISO timestamp when user account was created */
  createdAt: string;

  // ═══════════════════════════════════════════════════════════════════════════
  // Backend fields not needed in mobile MVP:
  // ═══════════════════════════════════════════════════════════════════════════
  // - firebaseUID: string
  //     Internal Firebase UID, used by backend for auth but not exposed to mobile
  //
  // - deviceTokens: IDeviceToken[]
  //     Array of push notification tokens for user's devices
  //     Structure: { token: string, platform: 'ios' | 'android', registeredAt: Date, lastUsed: Date }
  //     Will be needed when implementing push notifications (Task #54)
  //
  // - lastLoginAt: string
  //     ISO timestamp of user's last login
  //     Useful for analytics but not displayed in mobile UI
  //
  // - updatedAt: string
  //     ISO timestamp when user record was last updated
  //     Not needed for display purposes
}
