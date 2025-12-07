import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth';
import { User } from '../models/User';

const router = Router();

/**
 * Maximum number of device tokens allowed per user
 * When this limit is reached, the oldest token (by lastUsed) will be removed
 */
const MAX_TOKENS_PER_USER = 5;

/**
 * Request Body Schema for POST /notifications/register
 *
 * Validates device token registration request.
 */
const RegisterDeviceSchema = z.object({
  deviceToken: z.string().trim().min(1, 'Device token is required'),
  platform: z.enum(['ios', 'android'], {
    errorMap: () => ({ message: 'Platform must be either "ios" or "android"' }),
  }),
});

/**
 * Success Response for POST /notifications/register
 */
interface RegisterDeviceResponse {
  success: true;
  message: string;
}

/**
 * Error Response
 */
interface ErrorResponse {
  error: string;
  message: string;
}

/**
 * POST /notifications/register
 *
 * Register device token for push notifications.
 * Stores the device token in the user's deviceTokens array.
 * Deduplicates tokens and updates lastUsed timestamp.
 *
 * Request Body:
 * ```json
 * {
 *   "deviceToken": "fcm-token-or-apns-token",
 *   "platform": "ios"
 * }
 * ```
 *
 * Success Response (200):
 * ```json
 * {
 *   "success": true,
 *   "message": "Device registered successfully"
 * }
 * ```
 *
 * Error Responses:
 * - 400 Bad Request: Invalid request body
 * - 401 Unauthorized: Missing or invalid token
 * - 404 Not Found: User not found
 * - 500 Internal Server Error: Database error
 */
router.post(
  '/notifications/register',
  authMiddleware,
  async (req: Request, res: Response<RegisterDeviceResponse | ErrorResponse>) => {
    try {
      // Validate request body
      const parseResult = RegisterDeviceSchema.safeParse(req.body);

      if (!parseResult.success) {
        const firstError = parseResult.error.errors[0];
        res.status(400).json({
          error: 'BadRequest',
          message: firstError.message,
        });
        return;
      }

      const { deviceToken, platform } = parseResult.data;
      const userId = req.userId!; // Set by authMiddleware

      // Find user
      const user = await User.findOne({ userID: userId });

      if (!user) {
        res.status(404).json({
          error: 'NotFound',
          message: 'User not found',
        });
        return;
      }

      // Check if token already exists
      const existingTokenIndex = user.deviceTokens.findIndex((t) => t.token === deviceToken);

      if (existingTokenIndex >= 0) {
        // Token exists - update lastUsed timestamp
        user.deviceTokens[existingTokenIndex].lastUsed = new Date();
        console.log('✅ Device token updated (already registered):', {
          timestamp: new Date().toISOString(),
          userId,
          platform,
          tokenPreview: deviceToken.substring(0, 20) + '...',
        });
      } else {
        // New token - check if we need to enforce token limit
        if (user.deviceTokens.length >= MAX_TOKENS_PER_USER) {
          // Find oldest token without mutating the array during iteration
          const sortedTokens = [...user.deviceTokens].sort(
            (a, b) => a.lastUsed.getTime() - b.lastUsed.getTime()
          );
          const oldestToken = sortedTokens[0];

          // Remove oldest token from the array
          const oldestIndex = user.deviceTokens.findIndex((t) => t.token === oldestToken.token);
          if (oldestIndex >= 0) {
            user.deviceTokens.splice(oldestIndex, 1);
          }

          console.log('⚠️  Maximum tokens reached, removed oldest token:', {
            timestamp: new Date().toISOString(),
            userId,
            removedTokenPreview: oldestToken.token.substring(0, 20) + '...',
            lastUsed: oldestToken.lastUsed,
          });
        }

        // Add new token to array
        user.deviceTokens.push({
          token: deviceToken,
          platform,
          registeredAt: new Date(),
          lastUsed: new Date(),
        });
        console.log('✅ New device token registered:', {
          timestamp: new Date().toISOString(),
          userId,
          platform,
          tokenPreview: deviceToken.substring(0, 20) + '...',
          totalTokens: user.deviceTokens.length,
        });
      }

      // Save user with updated tokens
      await user.save();

      res.status(200).json({
        success: true,
        message: 'Device registered successfully',
      });
    } catch (error) {
      console.error('❌ Register device error:', {
        timestamp: new Date().toISOString(),
        userId: req.userId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      res.status(500).json({
        error: 'InternalServerError',
        message: 'Failed to register device. Please try again.',
      });
    }
  }
);

export default router;
