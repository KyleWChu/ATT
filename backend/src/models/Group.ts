import { Schema, model, Document } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

/**
 * Group Model
 *
 * Represents a messaging group where users can send voice messages.
 * Groups have a simple structure with equal permissions for all members (no admin role in MVP).
 */

/**
 * Group Member Interface
 * Represents a member of a group with join timestamp
 */
export interface IGroupMember {
  userID: string; // Reference to User.userID
  joinedAt: Date;
}

/**
 * Group Document Interface
 * TypeScript interface for Group model
 */
export interface IGroup extends Document {
  groupID: string;
  name: string;
  createdBy: string; // User.userID who created the group
  members: IGroupMember[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Group Schema Definition
 */
const GroupSchema = new Schema<IGroup>(
  {
    groupID: {
      type: String,
      required: true,
      unique: true,
      default: () => uuidv4(),
      immutable: true, // Cannot be changed after creation
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    createdBy: {
      type: String,
      required: true,
      // Reference to User.userID (not _id)
    },
    members: [
      {
        userID: {
          type: String,
          required: true,
          // Reference to User.userID (not _id)
        },
        joinedAt: {
          type: Date,
          required: true,
          default: Date.now,
        },
      },
    ],
  },
  {
    timestamps: true, // Automatically manages createdAt and updatedAt
    collection: 'groups',
  }
);

/**
 * Indexes for efficient queries
 */
// groupID is already unique indexed by Mongoose

// Index for finding all groups a user belongs to
// This is critical for GET /groups endpoint
GroupSchema.index({ 'members.userID': 1 });

/**
 * Group Model Export
 */
export const Group = model<IGroup>('Group', GroupSchema);
