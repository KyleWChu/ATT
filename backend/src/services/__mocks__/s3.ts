/**
 * S3 Service Mock
 *
 * Mocks AWS S3 SDK for testing.
 * Focuses on testing our application logic, not Amazon's S3 implementation.
 */

/**
 * Mock S3 client initialization
 * No-op for tests since we don't need real S3
 */
export function initializeS3Client(): void {
  // No-op in tests
}

/**
 * Generate S3 Key
 *
 * Real implementation - no mocking needed as it's just string manipulation
 */
export function generateS3Key(groupID: string, messageID: string): string {
  return `audio/${groupID}/${messageID}.m4a`;
}

/**
 * Mock generatePresignedPutUrl
 *
 * Returns a fake presigned URL for upload testing
 */
export async function generatePresignedPutUrl(key: string): Promise<string> {
  return `https://mock-s3-bucket.s3.us-east-1.amazonaws.com/${key}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=900`;
}

/**
 * Mock generatePresignedGetUrl
 *
 * Returns a fake presigned URL for download/playback testing
 */
export async function generatePresignedGetUrl(key: string): Promise<string> {
  return `https://mock-s3-bucket.s3.us-east-1.amazonaws.com/${key}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=3600`;
}

/**
 * Mock verifyS3ObjectExists
 *
 * Always returns true in tests - assumes upload was successful
 * This allows us to test our message creation logic without actual S3 uploads
 */
export async function verifyS3ObjectExists(_key: string): Promise<boolean> {
  return true;
}

/**
 * Mock extractS3KeyFromUrl
 *
 * Real implementation - no mocking needed as it's just string parsing
 */
export function extractS3KeyFromUrl(url: string): string {
  try {
    const parsedUrl = new URL(url);
    const key = parsedUrl.pathname.substring(1);
    return key.split('?')[0];
  } catch (error) {
    throw new Error('Invalid S3 URL format');
  }
}
