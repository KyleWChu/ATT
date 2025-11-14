import jwt from 'jsonwebtoken';
import { config } from '../config';

/**
 * JWT Configuration Constants
 *
 * Business logic constants that define JWT behavior.
 * These are constants (not env variables) because they're product decisions,
 * not infrastructure configuration.
 */
const JWT_EXPIRATION = '7d'; // 7 days - industry standard for consumer apps without refresh tokens
const JWT_ALGORITHM = 'HS256'; // HMAC with SHA-256

/**
 * JWT Payload Interface
 *
 * Defines the structure of data stored in our JWT tokens.
 * We keep this minimal for security and token size - only store the userID.
 * Other user data (like phone number) can be fetched from the database when needed.
 */
export interface JWTPayload {
  /** User's unique identifier (UUID) */
  userID: string;
}

/**
 * JWT Service
 *
 * Handles creation and verification of JWT tokens for user authentication.
 * Uses HS256 algorithm (HMAC with SHA-256) for signing.
 *
 * Security Notes:
 * - Tokens expire after 7 days (industry standard for consumer apps without refresh tokens)
 * - Secret rotation is post-MVP (will use AWS Secrets Manager)
 * - Tokens contain minimal data (only userID) to reduce exposure if compromised
 */

/**
 * Sign JWT Token
 *
 * Creates a signed JWT token containing the user's ID.
 * The token is signed with the JWT_SECRET from config and will expire
 * after the time specified in JWT_EXPIRATION (default: 7 days).
 *
 * @param payload - The JWT payload containing userID
 * @returns Signed JWT token string
 * @throws {Error} If JWT signing fails
 *
 * @example
 * ```typescript
 * const token = signToken({ userID: 'uuid-here' });
 * // Send token to client in response
 * res.json({ token });
 * ```
 */
export function signToken(payload: JWTPayload): string {
  try {
    const token = jwt.sign(payload, config.jwt.secret, {
      expiresIn: JWT_EXPIRATION,
      algorithm: JWT_ALGORITHM,
    });

    return token;
  } catch (error) {
    console.error('❌ JWT signing failed:', error);
    throw new Error('Failed to generate authentication token');
  }
}

/**
 * Verify JWT Token
 *
 * Verifies a JWT token's signature and expiration, then returns the decoded payload.
 * This function will throw an error if the token is invalid, expired, or malformed.
 *
 * @param token - The JWT token string to verify
 * @returns Decoded JWT payload containing userID
 * @throws {Error} If token is invalid, expired, or verification fails
 *
 * Error cases:
 * - Token is expired: "Token has expired"
 * - Token is malformed: "Invalid token format"
 * - Token signature invalid: "Invalid token signature"
 * - Any other error: "Token verification failed"
 *
 * @example
 * ```typescript
 * try {
 *   const payload = verifyToken(token);
 *   console.log(`Authenticated user: ${payload.userID}`);
 *   // Fetch user from database using payload.userID
 * } catch (error) {
 *   console.error('Authentication failed:', error);
 *   // Handle unauthorized access
 * }
 * ```
 */
export function verifyToken(token: string): JWTPayload {
  try {
    const decoded = jwt.verify(token, config.jwt.secret, {
      algorithms: [JWT_ALGORITHM],
    }) as JWTPayload;

    return decoded;
  } catch (error) {
    // Provide specific error messages for different failure cases
    if (error instanceof jwt.TokenExpiredError) {
      throw new Error('Token has expired');
    } else if (error instanceof jwt.JsonWebTokenError) {
      throw new Error('Invalid token signature');
    } else if (error instanceof jwt.NotBeforeError) {
      throw new Error('Token not yet valid');
    } else {
      console.error('❌ JWT verification failed:', error);
      throw new Error('Token verification failed');
    }
  }
}

/**
 * Decode JWT Token (Without Verification)
 *
 * Decodes a JWT token without verifying its signature.
 * ⚠️ WARNING: Use this ONLY for debugging or logging purposes.
 * NEVER use this for authentication - always use verifyToken() instead.
 *
 * @param token - The JWT token string to decode
 * @returns Decoded JWT payload or null if malformed
 *
 * @example
 * ```typescript
 * // For debugging only
 * const payload = decodeToken(token);
 * console.log('Token contains userID:', payload?.userID);
 * ```
 */
export function decodeToken(token: string): JWTPayload | null {
  try {
    const decoded = jwt.decode(token) as JWTPayload;
    return decoded;
  } catch (error) {
    console.error('❌ JWT decode failed:', error);
    return null;
  }
}
