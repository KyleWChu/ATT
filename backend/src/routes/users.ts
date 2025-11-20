import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth';
import { User } from '../models/User';

const router = Router();

/**
 * Request Body Schema for POST /users/check-phones
 *
 * Validates phone numbers array for checking registration status.
 */
const CheckPhonesSchema = z.object({
  phoneNumbers: z
    .array(z.string().trim().min(1))
    .min(1, 'At least one phone number is required')
    .max(50, 'Maximum 50 phone numbers allowed'),
});

/**
 * User Select Type for check-phones response
 */
interface UserPhoneInfo {
  userID: string;
  phoneNumber: string;
}

/**
 * Success Response for POST /users/check-phones
 */
interface CheckPhonesResponse {
  registered: UserPhoneInfo[];
  unregistered: string[];
}

/**
 * Error Response
 */
interface ErrorResponse {
  error: string;
  message: string;
}

/**
 * POST /users/check-phones
 *
 * Check which phone numbers are registered in the app.
 * Returns separate lists of registered and unregistered numbers.
 *
 * Request Body:
 * ```json
 * {
 *   "phoneNumbers": ["+1234567890", "+0987654321"]
 * }
 * ```
 *
 * Success Response (200):
 * ```json
 * {
 *   "registered": [
 *     { "userID": "uuid", "phoneNumber": "+1234567890" }
 *   ],
 *   "unregistered": ["+0987654321"]
 * }
 * ```
 *
 * Error Responses:
 * - 400 Bad Request: Invalid phone numbers array
 * - 401 Unauthorized: Missing or invalid token
 */
router.post(
  '/users/check-phones',
  authMiddleware,
  async (req: AuthenticatedRequest, res: Response<CheckPhonesResponse | ErrorResponse>) => {
    try {
      // Validate request body
      const parseResult = CheckPhonesSchema.safeParse(req.body);

      if (!parseResult.success) {
        const firstError = parseResult.error.errors[0];
        res.status(400).json({
          error: 'BadRequest',
          message: firstError.message,
        });
        return;
      }

      const { phoneNumbers } = parseResult.data;

      // Remove duplicates and normalize
      const uniquePhoneNumbers = [...new Set(phoneNumbers.map((p) => p.trim()))];

      // Look up all phone numbers in User collection
      const users = await User.find({
        phoneNumber: { $in: uniquePhoneNumbers },
      }).select('userID phoneNumber');

      // Separate registered and unregistered
      const foundPhoneNumbers = new Set(users.map((u) => u.phoneNumber));
      const registered: UserPhoneInfo[] = users.map((u) => ({
        userID: u.userID,
        phoneNumber: u.phoneNumber,
      }));
      const unregistered = uniquePhoneNumbers.filter((phone) => !foundPhoneNumbers.has(phone));

      console.log('✅ Phone check completed:', {
        timestamp: new Date().toISOString(),
        requestedBy: req.userId,
        total: uniquePhoneNumbers.length,
        registered: registered.length,
        unregistered: unregistered.length,
      });

      res.status(200).json({
        registered,
        unregistered,
      });
    } catch (error) {
      console.error('❌ Check phones error:', {
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      res.status(500).json({
        error: 'InternalServerError',
        message: 'Failed to check phone numbers. Please try again.',
      });
    }
  }
);

export default router;
