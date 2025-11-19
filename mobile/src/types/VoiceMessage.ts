/**
 * VoiceMessage Type Definition
 *
 * Represents a voice message sent to a group.
 * Messages automatically expire after 48 hours (managed by backend TTL index).
 *
 * Fields match backend VoiceMessage model (src/models/VoiceMessage.ts)
 * with additional populated fields from API responses.
 */

/**
 * Transcript Interface
 *
 * Voice-to-text transcription of a voice message.
 * Generated on-device using iOS Speech framework during recording.
 */
export interface ITranscript {
  /** Transcribed text content */
  text: string;

  /** Transcription status */
  status: 'pending' | 'completed' | 'failed';

  /** ISO timestamp when transcription was processed */
  processedAt: string;
}

/**
 * VoiceMessage Interface
 *
 * Core voice message data returned from the backend API.
 * Dates are ISO strings as received from API responses.
 */
export interface VoiceMessage {
  /** Unique message identifier (UUID) */
  messageID: string;

  /** Group this message belongs to (UUID) */
  groupID: string;

  /** User who sent the message (UUID) */
  senderID: string;

  /** Phone number of sender (populated from User) */
  senderPhoneNumber: string;

  /** Presigned S3 GET URL for audio playback (expires after 1 hour) */
  audioUrl: string;

  /** Duration of audio in seconds (1-300 seconds, max 5 minutes) */
  duration: number;

  /** Array of user IDs who have played this message */
  playedBy: string[];

  /** ISO timestamp when message was sent */
  timestamp: string;

  /** ISO timestamp when message will expire (timestamp + 48 hours) */
  expiresAt: string;

  /** ISO timestamp when message record was created */
  createdAt: string;

  /** Voice-to-text transcription (generated on-device during recording) */
  transcript: ITranscript | null;

  // ═══════════════════════════════════════════════════════════════════════════
  // Backend fields not needed in mobile:
  // ═══════════════════════════════════════════════════════════════════════════
  // - audioKey: string
  //     S3 object key (e.g., "audio/{groupID}/{messageID}.m4a")
  //     Internal backend field for S3 operations
  //     Mobile uses audioUrl (presigned URL) instead
}
