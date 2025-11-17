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

  // ═══════════════════════════════════════════════════════════════════════════
  // Backend fields not needed in mobile MVP:
  // ═══════════════════════════════════════════════════════════════════════════
  // - audioKey: string
  //     S3 object key (e.g., "audio/{groupID}/{messageID}.m4a")
  //     Internal backend field for S3 operations
  //     Mobile uses audioUrl (presigned URL) instead
  //
  // - transcript: ITranscript | null
  //     Voice-to-text transcription (Post-MVP feature)
  //     Structure: { text: string, status: 'pending' | 'completed' | 'failed', processedAt: Date }
  //     Will be needed when implementing transcription feature
  //     Currently always null in backend
  }
