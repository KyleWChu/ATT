/**
 * API Request and Response Types
 *
 * TypeScript type definitions for all backend API endpoints.
 * These types match the request/response schemas defined in backend routes.
 *
 * Backend API Base URL (dev): http://localhost:3000
 * All authenticated endpoints require JWT in Authorization header: "Bearer {token}"
 */

import { User } from './User';
import { Group, GroupMember, PendingInvite } from './Group';
import { VoiceMessage, ITranscript } from './VoiceMessage';

// ═════════════════════════════════════════════════════════════════════════════
// COMMON TYPES
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Standard Error Response
 *
 * Returned by all endpoints on validation or server errors.
 * HTTP status codes: 400 (Bad Request), 401 (Unauthorized), 403 (Forbidden), 500 (Internal Server Error)
 */
export interface ErrorResponse {
  /** Error type (e.g., "BadRequest", "Unauthorized", "InternalServerError") */
  error: string;

  /** Human-readable error message */
  message: string;

  /** Optional: Phone numbers that are not registered (for group creation errors) */
  unregisteredPhoneNumbers?: string[];
}

// ═════════════════════════════════════════════════════════════════════════════
// AUTH ENDPOINTS
// ═════════════════════════════════════════════════════════════════════════════

/**
 * POST /auth - Exchange Firebase ID token for JWT
 *
 * Request body for authentication endpoint.
 * Client sends Firebase ID token obtained after phone verification.
 */
export interface AuthRequest {
  /** Firebase ID token from Firebase Auth SDK */
  firebaseToken: string;
}

/**
 * POST /auth - Success Response
 *
 * Returns JWT token and user data.
 * JWT should be stored securely and used for all subsequent API calls.
 */
export interface AuthResponse {
  /** JWT token for API authentication (7-day expiration) */
  token: string;

  /** Authenticated user data */
  user: {
    /** User's unique identifier */
    userID: string;

    /** User's phone number in E.164 format */
    phoneNumber: string;

    /** ISO timestamp of last login */
    lastLoginAt: string;
  };

  /** Group IDs the user was auto-joined to from pending invites (only for new users) */
  joinedGroups?: string[];
}

// ═════════════════════════════════════════════════════════════════════════════
// USER ENDPOINTS
// ═════════════════════════════════════════════════════════════════════════════

/**
 * POST /users/check-phones - Check which phone numbers are registered
 *
 * Request body for checking phone number registration status.
 */
export interface CheckPhonesRequest {
  /** Array of phone numbers to check in E.164 format */
  phoneNumbers: string[];
}

/**
 * POST /users/check-phones - Success Response
 *
 * Returns separate lists of registered and unregistered phone numbers.
 */
export interface CheckPhonesResponse {
  /** Registered users with their userID and phoneNumber */
  registered: Array<{
    userID: string;
    phoneNumber: string;
  }>;

  /** Phone numbers that are not registered */
  unregistered: string[];
}

// ═════════════════════════════════════════════════════════════════════════════
// GROUP ENDPOINTS
// ═════════════════════════════════════════════════════════════════════════════

/**
 * POST /groups - Create new group
 *
 * Request body for creating a new group.
 * Creator is automatically added to members if not included.
 */
export interface CreateGroupRequest {
  /** Group name (1-100 characters) */
  name: string;

  /** Array of member phone numbers in E.164 format (1-50 members) */
  memberPhoneNumbers: string[];
}

/**
 * POST /groups - Success Response
 *
 * Returns the created group with populated member details.
 */
export interface CreateGroupResponse {
  /** Unique group identifier */
  groupID: string;

  /** Group name */
  name: string;

  /** User ID of group creator */
  createdBy: string;

  /** Array of members with populated phone numbers */
  members: GroupMember[];

  /** Array of pending invites for unregistered phone numbers */
  pendingInvites: PendingInvite[];

  /** ISO timestamp when group was created */
  createdAt: string;

  /** ISO timestamp when group was last updated */
  updatedAt: string;
}

/**
 * GET /groups - List all groups for authenticated user
 *
 * Returns array of groups where user is a member.
 */
export interface GroupListResponse {
  /** Array of groups (empty array if user has no groups) */
  groups: Group[];
}

/**
 * GET /groups/:id - Get single group details
 *
 * Returns single group with full member details.
 * Same structure as CreateGroupResponse.
 */
export type GroupDetailResponse = Group;

/**
 * PUT /groups/:id/members - Add or remove members
 *
 * Request body for updating group membership.
 */
export interface UpdateMembersRequest {
  /** Action to perform */
  action: 'add' | 'remove';

  /** Array of phone numbers to add or remove */
  phoneNumbers: string[];
}

/**
 * PUT /groups/:id/members - Success Response
 *
 * Returns updated group with new member list.
 */
export type UpdateMembersResponse = Group;

/**
 * DELETE /groups/:id/members/:userId - Leave group
 *
 * Success response when user leaves a group.
 * If last member leaves, group is automatically deleted.
 */
export interface LeaveGroupResponse {
  /** Always true on success */
  success: true;

  /** Optional message (e.g., "Group deleted" if last member) */
  message?: string;
}

// ═════════════════════════════════════════════════════════════════════════════
// MESSAGE ENDPOINTS
// ═════════════════════════════════════════════════════════════════════════════

/**
 * POST /messages/upload - Get presigned S3 upload URL
 *
 * Request body for obtaining upload URL (Step 1 of 3-call audio upload flow).
 */
export interface UploadUrlRequest {
  /** Group to send message to */
  groupID: string;
}

/**
 * POST /messages/upload - Success Response
 *
 * Returns presigned S3 PUT URL for direct audio upload.
 * Client should PUT audio file to uploadUrl, then call POST /messages.
 */
export interface UploadUrlResponse {
  /** Presigned S3 PUT URL (15-minute expiration) */
  uploadUrl: string;

  /** Message ID to use when creating message record */
  messageID: string;

  /** URL expiration time in seconds (900 = 15 minutes) */
  expiresIn: number;
}

/**
 * POST /messages - Create message record after S3 upload
 *
 * Request body for creating message in database (Step 3 of 3-call audio upload flow).
 * Client must upload audio to S3 first using uploadUrl from POST /messages/upload.
 */
export interface CreateMessageRequest {
  /** Group to send message to */
  groupID: string;

  /** Message ID from POST /messages/upload response */
  messageID: string;

  /** Audio duration in seconds (1-300 seconds) */
  duration: number;

  /** Optional transcript from on-device speech recognition */
  transcript?: ITranscript | null;
}

/**
 * POST /messages - Success Response
 *
 * Returns created message with presigned GET URL for playback.
 * Also triggers push notifications to group members.
 */
export interface CreateMessageResponse {
  /** Created message with audioUrl for playback */
  message: VoiceMessage;
}

/**
 * GET /groups/:groupId/messages - List all messages in group
 *
 * Returns all messages in chronological order (oldest first).
 * Excludes expired messages (expiresAt < now).
 */
export interface MessagesListResponse {
  /** Array of messages (empty array if no messages) */
  messages: VoiceMessage[];
}

/**
 * GET /groups/:groupId/unheard - Get unheard messages for Play All
 *
 * Returns messages not played by authenticated user, in chronological order.
 * This is the "Play All" feature - client plays messages sequentially.
 */
export interface PlayAllResponse {
  /** Array of unheard messages (empty array if all played) */
  messages: VoiceMessage[];
}

/**
 * PUT /messages/:id/played - Mark message as played
 *
 * No request body needed.
 * Adds authenticated user to message's playedBy array.
 */
export interface MarkPlayedResponse {
  /** Always true on success */
  success: true;
}

// ═════════════════════════════════════════════════════════════════════════════
// NOTIFICATION ENDPOINTS (Post-MVP, Task #27)
// ═════════════════════════════════════════════════════════════════════════════

/**
 * POST /notifications/register - Register device for push notifications
 *
 * Request body for registering device token.
 * Called after successful authentication.
 */
export interface RegisterDeviceRequest {
  /** APNs device token (iOS) or FCM token (Android) */
  deviceToken: string;

  /** Device platform */
  platform: 'ios' | 'android';
}

/**
 * POST /notifications/register - Success Response
 *
 * Confirms device token registration.
 */
export interface RegisterDeviceResponse {
  /** Always true on success */
  success: true;

  /** Confirmation message */
  message: string;
}
