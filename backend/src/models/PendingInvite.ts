import { Schema, model, Document } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

/**
 * PendingInvite Model
 *
 * Represents an invitation to join a group for an unregistered phone number.
 * When the user signs up with this phone number, they are automatically added
 * to the group. Invites expire after 7 days via TTL index.
 */

/**
 * PendingInvite Document Interface
 * TypeScript interface for PendingInvite model
 */
export interface IPendingInvite extends Document {
  inviteID: string;
  groupID: string; // Reference to Group.groupID
  phoneNumber: string; // Phone number in E.164 format
  invitedBy: string; // User.userID who sent the invite
  createdAt: Date;
  expiresAt: Date;
}

/**
 * PendingInvite Schema Definition
 */
const PendingInviteSchema = new Schema<IPendingInvite>(
  {
    inviteID: {
      type: String,
      required: true,
      unique: true,
      default: () => uuidv4(),
      immutable: true,
    },
    groupID: {
      type: String,
      required: true,
      // Reference to Group.groupID
    },
    phoneNumber: {
      type: String,
      required: true,
      trim: true,
      // E.164 format (e.g., +1234567890)
    },
    invitedBy: {
      type: String,
      required: true,
      // Reference to User.userID
    },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
    },
  },
  {
    timestamps: true,
    collection: 'pending_invites',
  }
);

/**
 * Indexes for efficient queries
 */
// inviteID is already unique indexed by Mongoose

// Compound index for unique constraint: one active invite per phone/group
PendingInviteSchema.index({ groupID: 1, phoneNumber: 1 }, { unique: true });

// Index for finding all pending invites for a phone number (used during signup)
PendingInviteSchema.index({ phoneNumber: 1 });

// TTL index for automatic expiration after 7 days
PendingInviteSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/**
 * PendingInvite Model Export
 */
export const PendingInvite = model<IPendingInvite>('PendingInvite', PendingInviteSchema);
