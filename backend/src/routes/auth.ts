import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { verifyIdToken } from '../services/firebase';
import { signToken } from '../services/jwt';
import { User } from '../models/User';

const router = Router();

/**
 * Request Body Schema for POST /auth
 *
 * Validates that the client sends a valid Firebase ID token.
 */
const AuthRequestSchema = z.object({
  firebaseToken: z.string().min(1, 'Firebase token is required'),
});

/**
 * Success Response Interface
 *
 * Defines the structure of the successful authentication response.
 */
interface AuthSuccessResponse {
  token: string;
  user: {
    userID: string;
    phoneNumber: string;
    lastLoginAt: string;
  };
}

/**
 * Error Response Interface
 *
 * Standard error response format for authentication failures.
 */
interface AuthErrorResponse {
  error: string;
  message: string;
}

/**
 * POST /auth
 *
 * Authenticates a user by verifying their Firebase ID token and exchanging it
 * for a JWT token that can be used for subsequent API requests.
 *
 * Flow:
 * 1. Validate request body (firebaseToken required)
 * 2. Verify Firebase ID token with Firebase Admin SDK
 * 3. Extract Firebase UID and phone number from token
 * 4. Find existing user by Firebase UID OR create new user
 * 5. Update lastLoginAt timestamp (and phone if changed)
 * 6. Generate JWT token for our API
 * 7. Return JWT token and user data
 *
 * Request Body:
 * ```json
 * {
 *   "firebaseToken": "firebase-id-token-from-client"
 * }
 * ```
 *
 * Success Response (200):
 * ```json
 * {
 *   "token": "our-jwt-token",
 *   "user": {
 *     "userID": "uuid",
 *     "phoneNumber": "+1234567890",
 *     "lastLoginAt": "2025-11-14T..."
 *   }
 * }
 * ```
 *
 * Error Responses:
 * - 400 Bad Request: Missing/invalid firebaseToken or phone number not in token
 * - 401 Unauthorized: Firebase token verification failed
 * - 500 Internal Server Error: Database or JWT generation error
 */
router.post('/auth', async (req: Request, res: Response<AuthSuccessResponse | AuthErrorResponse>) => {
  try {
    // Step 1: Validate request body with Zod
    const parseResult = AuthRequestSchema.safeParse(req.body);

    if (!parseResult.success) {
      // Extract first validation error for user-friendly message
      const firstError = parseResult.error.errors[0];
      console.error('❌ Auth validation failed:', {
        timestamp: new Date().toISOString(),
        error: firstError,
      });

      res.status(400).json({
        error: 'BadRequest',
        message: firstError.message,
      });
      return;
    }

    const { firebaseToken } = parseResult.data;

    // Step 2: Verify Firebase ID token
    let firebaseUser;
    try {
      firebaseUser = await verifyIdToken(firebaseToken);
    } catch (error) {
      console.error('❌ Firebase token verification failed:', {
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid Firebase token',
      });
      return;
    }

    // Step 3: Validate phone number exists (edge case handling)
    if (!firebaseUser.phoneNumber || firebaseUser.phoneNumber.trim() === '') {
      console.error('❌ Phone number missing from Firebase token:', {
        timestamp: new Date().toISOString(),
        uid: firebaseUser.uid,
      });

      res.status(400).json({
        error: 'BadRequest',
        message: 'Phone number required. Please use phone authentication.',
      });
      return;
    }

    // Step 4: Find existing user OR create new user
    // Lookup by Firebase UID (primary key) to prevent phone number recycling issues
    let user = await User.findOne({ firebaseUID: firebaseUser.uid });

    if (!user) {
      // New user - create account
      user = await User.create({
        firebaseUID: firebaseUser.uid,
        phoneNumber: firebaseUser.phoneNumber,
        deviceTokens: [],
        lastLoginAt: new Date(),
      });

      console.log('✅ New user created:', {
        timestamp: new Date().toISOString(),
        userID: user.userID,
        firebaseUID: firebaseUser.uid,
      });
    } else {
      // Existing user - update lastLoginAt and phone number (in case it changed)
      user.lastLoginAt = new Date();
      user.phoneNumber = firebaseUser.phoneNumber;
      await user.save();

      console.log('✅ User authenticated:', {
        timestamp: new Date().toISOString(),
        userID: user.userID,
        firebaseUID: firebaseUser.uid,
      });
    }

    // Step 5: Generate JWT token
    const token = signToken({ userID: user.userID });

    // Step 6: Return success response
    res.status(200).json({
      token,
      user: {
        userID: user.userID,
        phoneNumber: user.phoneNumber,
        lastLoginAt: user.lastLoginAt.toISOString(),
      },
    });
  } catch (error) {
    // Catch any unexpected errors
    console.error('❌ Auth endpoint error:', {
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });

    res.status(500).json({
      error: 'InternalServerError',
      message: 'Authentication failed. Please try again.',
    });
  }
});

export default router;
