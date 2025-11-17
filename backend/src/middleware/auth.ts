/// <reference path="../types/express.d.ts" />
import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../services/jwt';
import { config } from '../config';

/**
 * Auth Middleware Error Response
 *
 * Standard error response format for authentication failures.
 * The 'error' field provides a programmatic error category,
 * while 'message' gives human-readable details.
 */
interface AuthErrorResponse {
  error: 'Unauthorized';
  message: string;
}

/**
 * Authentication Middleware
 *
 * Protects routes by verifying JWT tokens from the Authorization header.
 * Extracts and verifies the JWT token, then attaches the userId to the request object.
 *
 * Expected header format: `Authorization: Bearer <token>`
 *
 * @param req - Express request object
 * @param res - Express response object
 * @param next - Express next function
 *
 * Success: Attaches `req.userId` and calls `next()`
 * Failure: Returns 401 with error message
 *
 * Error responses:
 * - No Authorization header: 401 + "No authorization header provided"
 * - Invalid format: 401 + "Invalid authorization header format"
 * - Token expired: 401 + "Token has expired"
 * - Token invalid: 401 + "Invalid token"
 *
 * Security Notes:
 * - All authentication failures return 401 Unauthorized
 * - Error messages are intentionally generic to avoid leaking implementation details
 * - Failures are logged server-side (CloudWatch) with timestamps for debugging
 * - Tokens are NEVER logged to prevent credential exposure
 *
 * Development & Test Mode:
 * - In development and test modes, accepts test tokens "test-user-1", "test-user-2", "test-user-3"
 * - These map to test users created by the seed script (scripts/seed-test-data.ts)
 * - IMPORTANT: This bypass is automatically disabled in production (NODE_ENV !== 'development' && NODE_ENV !== 'test')
 *
 * @example
 * ```typescript
 * // Protect a route
 * router.post('/messages', authMiddleware, async (req, res) => {
 *   const userId = req.userId; // Guaranteed to exist after middleware
 *   // ... handle request
 * });
 * ```
 *
 * TODO (Post-MVP): Implement structured logging with AWS CloudWatch Insights
 * - Add log aggregation for failed auth attempts
 * - Set up alerts for suspicious patterns (brute force attacks, etc.)
 * - Implement log retention policies
 * - Consider adding request IDs for trace correlation
 */
export async function authMiddleware(
  req: Request,
  res: Response<AuthErrorResponse>,
  next: NextFunction
): Promise<void> {
  try {
    // Extract Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      console.error('❌ Authentication failed: No authorization header provided', {
        timestamp: new Date().toISOString(),
        path: req.path,
        method: req.method,
      });
      res.status(401).json({
        error: 'Unauthorized',
        message: 'No authorization header provided',
      });
      return;
    }

    // Verify header format: "Bearer <token>"
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      console.error('❌ Authentication failed: Invalid authorization header format', {
        timestamp: new Date().toISOString(),
        path: req.path,
        method: req.method,
      });
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid authorization header format. Expected: Bearer <token>',
      });
      return;
    }

    const token = parts[1];

    // ⚠️ DEVELOPMENT & TEST ONLY: Test token bypass
    // This allows testing without Firebase authentication
    // CRITICAL: Only works when NODE_ENV=development or NODE_ENV=test
    if ((config.server.nodeEnv === 'development' || config.server.nodeEnv === 'test') && token.startsWith('test-user-')) {
      const testUserMap: Record<string, string> = {
        'test-user-1': 'test-user-id-1',
        'test-user-2': 'test-user-id-2',
        'test-user-3': 'test-user-id-3',
      };

      const userId = testUserMap[token];
      if (userId) {
        console.log('🧪 DEV MODE: Using test user:', { userId, testToken: token });
        req.userId = userId;
        next();
        return;
      }
    }

    // Verify JWT token and extract payload
    const payload = verifyToken(token);

    // Attach userId to request object for downstream handlers
    req.userId = payload.userID;

    // Authentication successful - proceed to route handler
    next();
  } catch (error) {
    // Handle JWT verification errors
    if (error instanceof Error) {
      // Log the error type (but NOT the token) for debugging
      console.error('❌ Authentication failed: JWT verification error', {
        timestamp: new Date().toISOString(),
        path: req.path,
        method: req.method,
        errorType: error.constructor.name,
        errorMessage: error.message,
      });

      // Map specific JWT errors to user-friendly messages
      let userMessage = 'Invalid token';
      if (error.message.includes('expired')) {
        userMessage = 'Token has expired';
      } else if (error.message.includes('not yet valid')) {
        userMessage = 'Token not yet valid';
      }

      res.status(401).json({
        error: 'Unauthorized',
        message: userMessage,
      });
      return;
    }

    // Unexpected error type
    console.error('❌ Authentication failed: Unexpected error', {
      timestamp: new Date().toISOString(),
      path: req.path,
      method: req.method,
      error,
    });
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Authentication failed',
    });
  }
}
