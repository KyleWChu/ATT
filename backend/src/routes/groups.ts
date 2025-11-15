import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth';
import { Group } from '../models/Group';
import { User } from '../models/User';
// Import type declarations to ensure TypeScript recognizes extended Request type
import '../types/express';

const router = Router();

/**
 * Request Body Schema for POST /groups
 *
 * Validates group creation request with name and member phone numbers.
 */
const CreateGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Group name is required')
    .max(100, 'Group name must be 100 characters or less'),
  memberPhoneNumbers: z
    .array(z.string())
    .min(1, 'At least one member phone number is required')
    .max(50, 'Maximum 50 members allowed per group'),
});

/**
 * Success Response Interface for POST /groups
 *
 * Returns the created group with populated member details.
 */
interface CreateGroupSuccessResponse {
  groupID: string;
  name: string;
  createdBy: string;
  members: Array<{
    userID: string;
    phoneNumber: string;
    joinedAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

/**
 * Error Response Interface
 *
 * Standard error response format for group creation failures.
 */
interface GroupErrorResponse {
  error: string;
  message: string;
  unregisteredPhoneNumbers?: string[];
}

/**
 * User Select Type
 *
 * Type for user documents with only userID and phoneNumber fields.
 */
interface UserSelectType {
  userID: string;
  phoneNumber: string;
}

/**
 * POST /groups
 *
 * Creates a new group with the authenticated user as creator.
 * Validates that all member phone numbers are registered users.
 * Automatically adds the creator to the members list.
 *
 * Flow:
 * 1. Validate request body (name, memberPhoneNumbers)
 * 2. Validate group name (1-100 chars, trimmed)
 * 3. Look up all member phone numbers in database
 * 4. Return error if any phone numbers are not registered
 * 5. Auto-add creator to members if not already included
 * 6. Create group in database
 * 7. Return group with populated member details
 *
 * Request Body:
 * ```json
 * {
 *   "name": "My Group",
 *   "memberPhoneNumbers": ["+1234567890", "+9876543210"]
 * }
 * ```
 *
 * Success Response (201):
 * ```json
 * {
 *   "groupID": "uuid",
 *   "name": "My Group",
 *   "createdBy": "creator-user-id",
 *   "members": [
 *     {
 *       "userID": "uuid",
 *       "phoneNumber": "+1234567890",
 *       "joinedAt": "2025-11-15T..."
 *     }
 *   ],
 *   "createdAt": "2025-11-15T...",
 *   "updatedAt": "2025-11-15T..."
 * }
 * ```
 *
 * Error Responses:
 * - 400 Bad Request: Invalid request body, validation errors
 * - 404 Not Found: One or more phone numbers are not registered
 * - 500 Internal Server Error: Database error
 *
 * Security:
 * - Requires valid JWT token (authMiddleware)
 * - Creator is automatically added to members
 * - All member phone numbers must be registered users
 */
router.post(
  '/groups',
  authMiddleware,
  async (req: Request, res: Response<CreateGroupSuccessResponse | GroupErrorResponse>) => {
    try {
      // Step 1: Validate request body with Zod
      const parseResult = CreateGroupSchema.safeParse(req.body);

      if (!parseResult.success) {
        // Extract first validation error for user-friendly message
        const firstError = parseResult.error.errors[0];
        console.error('❌ Group creation validation failed:', {
          timestamp: new Date().toISOString(),
          userId: req.userId,
          error: firstError,
        });

        res.status(400).json({
          error: 'BadRequest',
          message: firstError.message,
        });
        return;
      }

      const { name, memberPhoneNumbers } = parseResult.data;
      const creatorUserId = req.userId!; // Guaranteed by authMiddleware

      // Step 2: Remove duplicate phone numbers (case-insensitive)
      const uniquePhoneNumbers = [...new Set(memberPhoneNumbers.map((p: string) => p.trim()))];

      // Step 3: Look up all member phone numbers in database
      const users = await User.find({
        phoneNumber: { $in: uniquePhoneNumbers },
      }).select('userID phoneNumber');

      // Step 4: Check if all phone numbers are registered
      const foundPhoneNumbers = new Set(users.map((u: UserSelectType) => u.phoneNumber));
      const unregisteredPhoneNumbers = uniquePhoneNumbers.filter(
        (phone: string) => !foundPhoneNumbers.has(phone)
      );

      if (unregisteredPhoneNumbers.length > 0) {
        console.error('❌ Group creation failed: Unregistered phone numbers', {
          timestamp: new Date().toISOString(),
          userId: creatorUserId,
          unregisteredPhoneNumbers,
        });

        res.status(404).json({
          error: 'NotFound',
          message: `The following phone numbers are not registered: ${unregisteredPhoneNumbers.join(', ')}. Ask them to sign up first.`,
          unregisteredPhoneNumbers,
        });
        return;
      }

      // Step 5: Get creator user to auto-add to members
      const creator = await User.findOne({ userID: creatorUserId }).select('userID phoneNumber');

      if (!creator) {
        // This should never happen (authMiddleware validates userId exists)
        console.error('❌ Group creation failed: Creator not found', {
          timestamp: new Date().toISOString(),
          userId: creatorUserId,
        });

        res.status(500).json({
          error: 'InternalServerError',
          message: 'User not found',
        });
        return;
      }

      // Step 6: Build members array (auto-add creator if not already included)
      const memberUserIds = new Set(users.map((u: UserSelectType) => u.userID));
      const allMembers = [...users];

      // Add creator if not already in members
      if (!memberUserIds.has(creator.userID)) {
        allMembers.push(creator);
      }

      // Convert to members array format (userID + joinedAt)
      const now = new Date();
      const members = allMembers.map((user: UserSelectType) => ({
        userID: user.userID,
        joinedAt: now,
      }));

      // Step 7: Create group in database
      const group = await Group.create({
        name,
        createdBy: creatorUserId,
        members,
      });

      console.log('✅ Group created:', {
        timestamp: new Date().toISOString(),
        groupID: group.groupID,
        name: group.name,
        createdBy: creatorUserId,
        memberCount: members.length,
      });

      // Step 8: Build response with populated member details
      const response: CreateGroupSuccessResponse = {
        groupID: group.groupID,
        name: group.name,
        createdBy: group.createdBy,
        members: allMembers.map((user: UserSelectType) => ({
          userID: user.userID,
          phoneNumber: user.phoneNumber,
          joinedAt: now.toISOString(),
        })),
        createdAt: group.createdAt.toISOString(),
        updatedAt: group.updatedAt.toISOString(),
      };

      res.status(201).json(response);
    } catch (error) {
      // Catch any unexpected errors
      console.error('❌ Group creation error:', {
        timestamp: new Date().toISOString(),
        userId: req.userId,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      });

      res.status(500).json({
        error: 'InternalServerError',
        message: 'Failed to create group. Please try again.',
      });
    }
  }
);

export default router;
