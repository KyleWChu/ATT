/**
 * Application Constants
 *
 * These are business logic constants that define core app behavior.
 * They should NOT be environment variables as they define what the app IS,
 * not where/how it runs.
 */

/**
 * Maximum duration for voice messages in seconds
 * @constant {number} 300 seconds = 5 minutes
 */
export const AUDIO_MAX_DURATION_SECONDS = 300;

/**
 * Message expiration time in hours
 * @constant {number} 48 hours = 2 days
 */
export const MESSAGE_EXPIRATION_HOURS = 48;

/**
 * S3 presigned PUT URL expiration time in seconds
 * @constant {number} 900 seconds = 15 minutes
 * Used for uploading audio files from mobile clients
 */
export const S3_PRESIGNED_PUT_EXPIRY_SECONDS = 900;

/**
 * S3 presigned GET URL expiration time in seconds
 * @constant {number} 3600 seconds = 60 minutes
 * Used for downloading/playing audio files
 */
export const S3_PRESIGNED_GET_EXPIRY_SECONDS = 3600;
