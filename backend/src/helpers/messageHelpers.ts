import { IVoiceMessage } from '../models/VoiceMessage';
import { User } from '../models/User';
import { generatePresignedGetUrl } from '../services/s3';

/**
 * Message Response Interface
 *
 * Standard format for message objects returned to clients.
 * Includes presigned GET URL for audio playback and sender details.
 */
export interface MessageResponse {
  messageID: string;
  groupID: string;
  senderID: string;
  senderPhoneNumber: string;
  duration: number;
  timestamp: string;
  expiresAt: string;
  playedBy: string[];
  audioUrl: string;
}

/**
 * Format Message with Audio URL
 *
 * Converts a VoiceMessage document into a client-friendly response object.
 * Generates presigned GET URL for audio playback and populates sender details.
 *
 * @param message - VoiceMessage document from database
 * @param senderPhoneNumber - Phone number of the message sender
 * @returns Promise resolving to formatted message response
 *
 * @example
 * ```typescript
 * const message = await VoiceMessage.findOne({ messageID });
 * const senderPhone = await User.findOne({ userID: message.senderID }).select('phoneNumber');
 * const response = await formatMessageWithAudioUrl(message, senderPhone.phoneNumber);
 * res.json({ message: response });
 * ```
 */
export async function formatMessageWithAudioUrl(
  message: IVoiceMessage,
  senderPhoneNumber: string
): Promise<MessageResponse> {
  // Generate presigned GET URL for audio playback
  const audioUrl = await generatePresignedGetUrl(message.audioKey);

  // DEBUG: Log presigned URL details
  try {
    const url = new URL(audioUrl);
    console.log('🔍 Generated presigned URL for message:', {
      messageID: message.messageID,
      audioKey: message.audioKey,
      urlLength: audioUrl.length,
      protocol: url.protocol,
      hostname: url.hostname,
      pathname: url.pathname,
      queryParams: Array.from(url.searchParams.entries()).map(([key, value]) => ({
        key,
        value: value.substring(0, 50) + (value.length > 50 ? '...' : '')
      })),
      fullUrl: audioUrl.substring(0, 200) + '...'
    });
  } catch (err) {
    console.error('Failed to parse presigned URL:', err);
  }

  return {
    messageID: message.messageID,
    groupID: message.groupID,
    senderID: message.senderID,
    senderPhoneNumber,
    duration: message.duration,
    timestamp: message.timestamp.toISOString(),
    expiresAt: message.expiresAt.toISOString(),
    playedBy: message.playedBy,
    audioUrl,
  };
}

/**
 * Format Multiple Messages with Audio URLs
 *
 * Batch processes multiple messages to generate presigned URLs and populate sender details.
 * Optimized with batch user lookup to minimize database queries.
 *
 * @param messages - Array of VoiceMessage documents
 * @returns Promise resolving to array of formatted message responses
 *
 * @example
 * ```typescript
 * const messages = await VoiceMessage.find({ groupID }).sort({ timestamp: -1 });
 * const formattedMessages = await formatMessagesWithAudioUrls(messages);
 * res.json({ messages: formattedMessages });
 * ```
 */
export async function formatMessagesWithAudioUrls(
  messages: IVoiceMessage[]
): Promise<MessageResponse[]> {
  if (messages.length === 0) {
    return [];
  }

  // Step 1: Collect all unique sender IDs
  const senderIds = [...new Set(messages.map((msg) => msg.senderID))];

  // Step 2: Batch fetch all sender phone numbers
  const senders = await User.find({
    userID: { $in: senderIds },
  }).select('userID phoneNumber');

  // Step 3: Create a map for fast lookup (senderID -> phoneNumber)
  const senderMap = new Map<string, string>();
  senders.forEach((sender: any) => {
    senderMap.set(sender.userID, sender.phoneNumber);
  });

  // Step 4: Format all messages with presigned URLs in parallel
  const formattedMessages = await Promise.all(
    messages.map(async (message) => {
      const senderPhoneNumber = senderMap.get(message.senderID) || 'Unknown';
      return formatMessageWithAudioUrl(message, senderPhoneNumber);
    })
  );

  return formattedMessages;
}
