import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Readable } from 'stream';
import { config } from '../config';
import { S3_PRESIGNED_PUT_EXPIRY_SECONDS, S3_PRESIGNED_GET_EXPIRY_SECONDS } from '../constants';

/**
 * S3 Service
 *
 * Handles AWS S3 operations for audio file storage.
 * - Generates presigned PUT URLs for uploading audio files (15-min expiry)
 * - Generates presigned GET URLs for playing audio files (60-min expiry)
 * - Manages S3 key generation with organized structure: audio/{groupID}/{messageID}.m4a
 *
 * Security Notes:
 * - Presigned URLs expire automatically (PUT: 15min, GET: 60min)
 * - Private bucket - no public access
 * - Audio files stored with server-side encryption (AES256)
 * - URLs are temporary and cannot be shared indefinitely
 */

/**
 * S3 Client Instance
 *
 * Singleton instance of the AWS S3 client.
 * Initialized once when this module is first imported.
 */
let s3Client: S3Client | null = null;

/**
 * Audio File Extension
 * iOS default format: AAC audio in MP4 container (.m4a)
 */
const AUDIO_FILE_EXTENSION = '.m4a';

/**
 * Audio Content Type
 * MIME type for .m4a files (AAC audio in MP4 container)
 */
const AUDIO_CONTENT_TYPE = 'audio/mp4';

/**
 * Initialize S3 Client
 *
 * Creates and configures the AWS S3 client with credentials from config.
 * This function is called automatically when the module is first imported.
 *
 * @throws {Error} If S3 client initialization fails
 */
export function initializeS3Client(): void {
  if (s3Client) {
    // Already initialized, skip
    return;
  }

  try {
    // Create S3 client with credentials from environment
    // CRITICAL: Disable checksum validation to fix iOS playback issues
    // The AWS SDK v3 adds checksum headers that break react-native-track-player
    s3Client = new S3Client({
      region: config.aws.region,
      credentials: {
        accessKeyId: config.aws.accessKeyId,
        secretAccessKey: config.aws.secretAccessKey,
      },
      // Disable all checksum features
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      // Force virtual-hosted-style URLs
      forcePathStyle: false,
    });

    console.log('✅ AWS S3 client initialized successfully');
    console.log(`   Region: ${config.aws.region}`);
    console.log(`   Bucket: ${config.s3.bucketName}`);
  } catch (error) {
    console.error('❌ Failed to initialize AWS S3 client:', error);
    throw new Error('S3 client initialization failed. Check your AWS credentials.');
  }
}

/**
 * Get S3 Client Instance
 *
 * Returns the initialized S3 client instance.
 * Ensures the client is initialized before returning.
 *
 * @returns The S3 client instance
 * @throws {Error} If S3 client is not initialized
 */
function getS3Client(): S3Client {
  if (!s3Client) {
    throw new Error('S3 client is not initialized. Call initializeS3Client() first.');
  }
  return s3Client;
}

/**
 * Generate S3 Key
 *
 * Creates an S3 key with organized structure: audio/{groupID}/{messageID}.m4a
 * This structure allows for easy management and potential future features like
 * deleting all messages in a group.
 *
 * @param groupID - The group ID (UUID)
 * @param messageID - The message ID (UUID)
 * @returns S3 key string (e.g., "audio/abc-123/def-456.m4a")
 *
 * @example
 * ```typescript
 * const key = generateS3Key('group-123', 'msg-456');
 * // Returns: "audio/group-123/msg-456.m4a"
 * ```
 */
export function generateS3Key(groupID: string, messageID: string): string {
  return `audio/${groupID}/${messageID}${AUDIO_FILE_EXTENSION}`;
}

/**
 * Generate Presigned PUT URL
 *
 * Creates a presigned URL that allows the mobile client to upload an audio file
 * directly to S3. The URL expires after 15 minutes for security.
 *
 * The client should:
 * 1. Request this presigned URL from the backend
 * 2. Use HTTP PUT to upload the audio file to the returned URL
 * 3. Send the S3 key to the backend to create a message record
 *
 * @param key - The S3 key where the file will be stored
 * @returns Promise resolving to the presigned PUT URL
 * @throws {Error} If URL generation fails
 *
 * @example
 * ```typescript
 * const key = generateS3Key(groupID, messageID);
 * const uploadUrl = await generatePresignedPutUrl(key);
 * // Client uploads file to uploadUrl using HTTP PUT
 * res.json({ uploadUrl, key });
 * ```
 */
export async function generatePresignedPutUrl(key: string): Promise<string> {
  try {
    const client = getS3Client();

    // Create PutObject command with necessary parameters
    const command = new PutObjectCommand({
      Bucket: config.s3.bucketName,
      Key: key,
      ContentType: AUDIO_CONTENT_TYPE,
      // Server-side encryption (AES256) - configured at bucket level
    });

    // Generate presigned URL with 15-minute expiration
    const presignedUrl = await getSignedUrl(client, command, {
      expiresIn: S3_PRESIGNED_PUT_EXPIRY_SECONDS,
    });

    return presignedUrl;
  } catch (error) {
    console.error('❌ Failed to generate presigned PUT URL:', error);
    throw new Error('Failed to generate upload URL');
  }
}

/**
 * Generate Presigned GET URL
 *
 * Creates a presigned URL that allows the mobile client to download/play an audio file
 * from S3. The URL expires after 60 minutes to prevent indefinite sharing.
 *
 * The backend should:
 * 1. Convert stored S3 keys to presigned GET URLs when returning messages
 * 2. Return these URLs in API responses (GET /groups/:groupId/messages, etc.)
 *
 * The client can then use these URLs directly to play audio.
 *
 * @param key - The S3 key of the file to download
 * @returns Promise resolving to the presigned GET URL
 * @throws {Error} If URL generation fails
 *
 * @example
 * ```typescript
 * // When returning messages to client:
 * const messages = await VoiceMessage.find({ groupID });
 * const messagesWithUrls = await Promise.all(
 *   messages.map(async (msg) => ({
 *     ...msg.toJSON(),
 *     audioUrl: await generatePresignedGetUrl(msg.audioKey),
 *   }))
 * );
 * res.json(messagesWithUrls);
 * ```
 */
export async function generatePresignedGetUrl(key: string): Promise<string> {
  try {
    const client = getS3Client();

    // Create GetObject command
    // CRITICAL: ChecksumMode must not be set to avoid adding x-amz-checksum-mode header
    const command = new GetObjectCommand({
      Bucket: config.s3.bucketName,
      Key: key,
      // Explicitly omit ChecksumMode to prevent checksum headers in presigned URL
    });

    // Generate presigned URL with 60-minute expiration
    // Use unhoistableHeaders to keep AWS params out of the signature
    // This prevents iOS from needing to send these headers
    const presignedUrl = await getSignedUrl(client, command, {
      expiresIn: S3_PRESIGNED_GET_EXPIRY_SECONDS,
      // Explicitly set which headers to sign (minimal set)
      signableHeaders: new Set(['host']),
      // Move AWS-specific headers out of signature requirements
      unhoistableHeaders: new Set(['x-amz-checksum-mode', 'x-id']),
    });

    return presignedUrl;
  } catch (error) {
    console.error('❌ Failed to generate presigned GET URL:', error);
    throw new Error('Failed to generate download URL');
  }
}

/**
 * Verify S3 Object Exists
 *
 * Checks if an audio file exists in S3 at the specified key.
 * This is used to validate that a file was successfully uploaded before creating a message record.
 *
 * @param key - The S3 key to check
 * @returns Promise resolving to true if file exists, false otherwise
 *
 * @example
 * ```typescript
 * const key = generateS3Key(groupID, messageID);
 * const exists = await verifyS3ObjectExists(key);
 * if (!exists) {
 *   return res.status(404).json({ error: 'AudioNotFound', message: 'Audio file not found - please re-upload' });
 * }
 * ```
 */
export async function verifyS3ObjectExists(key: string): Promise<boolean> {
  try {
    const client = getS3Client();

    // Create HeadObject command to check if object exists
    const command = new HeadObjectCommand({
      Bucket: config.s3.bucketName,
      Key: key,
    });

    // Execute the command - throws error if object doesn't exist
    await client.send(command);
    return true;
  } catch (error: any) {
    // Check if error is NoSuchKey (object doesn't exist)
    if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
      return false;
    }

    // Other errors (permissions, network, etc.) should be logged and re-thrown
    console.error('❌ Failed to verify S3 object existence:', error);
    throw new Error('Failed to verify audio file');
  }
}

/**
 * Download S3 Object as Stream
 *
 * Downloads an audio file from S3 and returns it as a readable stream.
 * This is used by the audio proxy endpoint to stream audio to clients.
 * Supports HTTP Range requests for seeking and buffering.
 *
 * @param key - The S3 key of the file to download
 * @param range - Optional HTTP Range header value (e.g., "bytes=0-1023")
 * @returns Promise resolving to an object with the stream and metadata
 * @throws {Error} If download fails or object doesn't exist
 *
 * @example
 * ```typescript
 * // Full file download
 * const { stream, contentType, contentLength } = await downloadS3Object(audioKey);
 * stream.pipe(res);
 *
 * // Range request (partial content)
 * const { stream, contentType, contentLength, contentRange } = await downloadS3Object(audioKey, 'bytes=0-1023');
 * res.status(206); // Partial Content
 * res.setHeader('Content-Range', contentRange);
 * stream.pipe(res);
 * ```
 */
export async function downloadS3Object(
  key: string,
  range?: string
): Promise<{
  stream: any;
  contentType: string;
  contentLength: number;
  contentRange?: string;
  isPartial: boolean;
}> {
  try {
    const client = getS3Client();

    // Create GetObject command with optional Range parameter
    const command = new GetObjectCommand({
      Bucket: config.s3.bucketName,
      Key: key,
      Range: range, // S3 Range header (e.g., "bytes=0-1023")
    });

    // Execute the command
    const response = await client.send(command);

    // Extract stream and metadata
    const stream = response.Body;
    const contentType = response.ContentType || 'audio/mp4';
    const contentLength = response.ContentLength || 0;
    const contentRange = response.ContentRange; // e.g., "bytes 0-1023/175270"
    const isPartial = !!range;

    // Validate stream exists
    if (!stream) {
      throw new Error('No stream returned from S3');
    }

    // Validate stream is readable (either Node.js Readable or AWS SDK async iterable)
    const isReadable = stream instanceof Readable;
    const isAsyncIterable = typeof (stream as any)[Symbol.asyncIterator] === 'function';

    if (!isReadable && !isAsyncIterable) {
      throw new Error('Invalid stream type returned from S3');
    }

    return {
      stream,
      contentType,
      contentLength,
      contentRange,
      isPartial,
    };
  } catch (error: any) {
    // Check if error is NoSuchKey (object doesn't exist)
    if (error.name === 'NoSuchKey' || error.$metadata?.httpStatusCode === 404) {
      throw new Error('Audio file not found in S3');
    }

    console.error('❌ Failed to download S3 object:', error);
    throw new Error('Failed to download audio file');
  }
}

/**
 * Extract S3 Key from URL (Helper for future use)
 *
 * Extracts the S3 key from a full S3 URL or presigned URL.
 * This is useful if you ever need to parse URLs stored in the database.
 *
 * @param url - The S3 URL (either standard or presigned)
 * @returns The S3 key
 *
 * @example
 * ```typescript
 * const url = 'https://bucket.s3.region.amazonaws.com/audio/group-123/msg-456.m4a';
 * const key = extractS3KeyFromUrl(url);
 * // Returns: "audio/group-123/msg-456.m4a"
 * ```
 */
export function extractS3KeyFromUrl(url: string): string {
  try {
    const parsedUrl = new URL(url);
    // Remove leading slash
    const key = parsedUrl.pathname.substring(1);
    // Remove query parameters (if presigned URL)
    return key.split('?')[0];
  } catch (error) {
    console.error('❌ Failed to extract S3 key from URL:', error);
    throw new Error('Invalid S3 URL format');
  }
}

// Auto-initialize S3 client when this module is imported
initializeS3Client();
