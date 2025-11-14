import { Schema, model, Document } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

/**
 * User Model
 *
 * Represents a registered user in the system.
 * Users are identified by Firebase UID (primary) and phone number (secondary).
 * Each user is also assigned an internal UUID for our API.
 */

/**
 * Device Token Interface
 * Stores push notification tokens for user's devices
 */
export interface IDeviceToken {
  token: string;
  platform: 'ios' | 'android';
  registeredAt: Date;
  lastUsed: Date;
}

/**
 * User Document Interface
 * TypeScript interface for User model
 */
export interface IUser extends Document {
  userID: string;
  firebaseUID: string;
  phoneNumber: string;
  deviceTokens: IDeviceToken[];
  lastLoginAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * User Schema Definition
 */
const UserSchema = new Schema<IUser>(
  {
    userID: {
      type: String,
      required: true,
      unique: true,
      default: () => uuidv4(),
      immutable: true, // Cannot be changed after creation
    },
    firebaseUID: {
      type: String,
      required: true,
      unique: true,
      immutable: true, // Firebase UID never changes
    },
    phoneNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    deviceTokens: [
      {
        token: {
          type: String,
          required: true,
        },
        platform: {
          type: String,
          required: true,
          enum: ['ios', 'android'],
        },
        registeredAt: {
          type: Date,
          required: true,
          default: Date.now,
        },
        lastUsed: {
          type: Date,
          required: true,
          default: Date.now,
        },
      },
    ],
    lastLoginAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    timestamps: true, // Automatically manages createdAt and updatedAt
    collection: 'users',
  }
);

/**
 * Indexes for efficient queries
 */
// userID is already unique indexed by Mongoose
// firebaseUID is already unique indexed by Mongoose (primary lookup)
// phoneNumber is already unique indexed by Mongoose (secondary lookup)

/**
 * User Model Export
 */
export const User = model<IUser>('User', UserSchema);
