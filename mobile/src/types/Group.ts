/**
 * Group Type Definitions
 *
 * Represents a messaging group where users can send voice messages.
 * Groups have equal permissions for all members (no admin role in MVP).
 *
 * Fields match backend Group model (src/models/Group.ts).
 */

/**
 * Group Member Interface
 *
 * Represents a member of a group with their user details and join timestamp.
 * Populated from backend with user phone number included.
 */
export interface GroupMember {
  /** User's unique identifier (UUID) */
  userID: string;

  /** User's phone number in E.164 format (e.g., +1234567890) */
  phoneNumber: string;

  /** ISO timestamp when user joined the group */
  joinedAt: string;
}

/**
 * Pending Invite Interface
 *
 * Represents an invitation to join a group for an unregistered phone number.
 * When the user signs up, they are automatically added to the group.
 */
export interface PendingInvite {
  /** Phone number of the invited person in E.164 format */
  phoneNumber: string;

  /** User ID of the person who sent the invite */
  invitedBy: string;

  /** ISO timestamp when the invite was created */
  createdAt: string;
}

/**
 * Group Interface
 *
 * Core group data returned from the backend API.
 * Dates are ISO strings as received from API responses.
 */
export interface Group {
  /** Unique group identifier (UUID) */
  groupID: string;

  /** Group name set by creator */
  name: string;

  /** User ID of the group creator */
  createdBy: string;

  /** Array of group members with populated user details */
  members: GroupMember[];

  /** Array of pending invites for unregistered phone numbers */
  pendingInvites?: PendingInvite[];

  /** Number of unheard messages in this group for the current user (only returned by GET /groups) */
  unheardCount?: number;

  /** ISO timestamp when group was created */
  createdAt: string;

  /** ISO timestamp when group was last updated */
  updatedAt: string;

  // ═══════════════════════════════════════════════════════════════════════════
  // Potential future enhancement fields (not in backend yet):
  // ═══════════════════════════════════════════════════════════════════════════
  // - lastMessageTimestamp?: string
  //     ISO timestamp of the most recent message in the group
  //     Useful for sorting groups by activity
  //     Could be added to GET /groups response
  //     Currently not returned by backend
  //
  // - lastMessagePreview?: string
  //     Text preview of last message (e.g., "Voice message from +1234567890")
  //     Could enhance group list UI
  //     Would require backend enhancement
}
