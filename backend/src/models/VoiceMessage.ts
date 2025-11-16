import { Schema, model, Document } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { MESSAGE_EXPIRATION_HOURS, AUDIO_MAX_DURATION_SECONDS } from '../constants';

/**
 * VoiceMessage Model
 *
 * Represents a voice message sent to a group.
 * Messages automatically expire after 48 hours (TTL index).
 */

/**
 * Transcript Interface (Post-MVP)
 * Placeholder for future transcription feature
 */
export interface ITranscript {
  text: string;
  status: 'pending' | 'completed' | 'failed';
  processedAt: Date;
}

/**
 * VoiceMessage Document Interface
 * TypeScript interface for VoiceMessage model
 */
export interface IVoiceMessage extends Document {
  messageID: string;
  groupID: string; // Reference to Group.groupID
  senderID: string; // Reference to User.userID
  audioKey: string; // S3 key (e.g., audio/{groupID}/{messageID}.m4a)
  duration: number; // Duration in seconds
  timestamp: Date; // When message was created
  expiresAt: Date; // When message should be deleted (timestamp + 48 hours)
  transcript: ITranscript | null; // null for MVP, future-proofed
  playedBy: string[]; // Array of User.userID who have played this message
  createdAt: Date;
}

/**
 * VoiceMessage Schema Definition
 */
const VoiceMessageSchema = new Schema<IVoiceMessage>(
  {
    messageID: {
      type: String,
      required: true,
      unique: true,
      default: () => uuidv4(),
      immutable: true, // Cannot be changed after creation
    },
    groupID: {
      type: String,
      required: true,
      // Reference to Group.groupID (not _id)
    },
    senderID: {
      type: String,
      required: true,
      // Reference to User.userID (not _id)
    },
    audioKey: {
      type: String,
      required: true,
    },
    duration: {
      type: Number,
      required: true,
      min: 1,
      max: AUDIO_MAX_DURATION_SECONDS, // 300 seconds (5 minutes)
    },
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
      default: () => {
        const now = new Date();
        return new Date(now.getTime() + MESSAGE_EXPIRATION_HOURS * 60 * 60 * 1000); // 48 hours from now
      },
    },
    transcript: {
      type: Schema.Types.Mixed, // Can be null or ITranscript object
      default: null, // MVP: no transcription
    },
    playedBy: {
      type: [String], // Array of User.userID
      default: [],
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false }, // Only track createdAt, not updatedAt
    collection: 'voicemessages',
  }
);

/**
 * Indexes for efficient queries
 */
// messageID is already unique indexed by Mongoose

// TTL Index: Automatically delete messages when expiresAt is reached
// MongoDB checks every 60 seconds and deletes expired documents
VoiceMessageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Compound Index: Get messages in a group chronologically
// Used by: GET /groups/:groupId/messages
// Query: Message.find({ groupID: "abc" }).sort({ timestamp: 1 })
VoiceMessageSchema.index({ groupID: 1, timestamp: 1 });

// Compound Index: Get unheard messages for a user in a group
// Used by: GET /groups/:groupId/unheard (Play All feature)
// Query: Message.find({ groupID: "abc", playedBy: { $ne: userID } })
VoiceMessageSchema.index({ groupID: 1, playedBy: 1 });

/**
 * VoiceMessage Model Export
 */
export const VoiceMessage = model<IVoiceMessage>('VoiceMessage', VoiceMessageSchema);
