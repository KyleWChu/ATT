/// <reference path="../types/express.d.ts" />
import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth';
import { Group, IGroupMember } from '../models/Group';
import { User } from '../models/User';
import { VoiceMessage } from '../models/VoiceMessage';
import { PendingInvite } from '../models/PendingInvite';
import {
  populateMemberPhoneNumbers,
  isUserMemberOfGroup,
  validatePhoneNumbersRegistered,
  UserSelectType,
} from '../helpers/groupHelpers';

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
 * Pending Invite Info for responses
 */
interface PendingInviteInfo {
  phoneNumber: string;
  invitedBy: string;
  createdAt: string;
}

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
  pendingInvites: PendingInviteInfo[];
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

      // Step 2-4: Check which phone numbers are registered
      // Remove duplicates and normalize
      const uniquePhoneNumbers = [...new Set(memberPhoneNumbers.map((p) => p.trim()))];

      // Look up all phone numbers in User collection
      const registeredUsers = await User.find({
        phoneNumber: { $in: uniquePhoneNumbers },
      }).select('userID phoneNumber');

      // Separate registered and unregistered
      const foundPhoneNumbers = new Set(registeredUsers.map((u) => u.phoneNumber));
      const unregisteredPhoneNumbers = uniquePhoneNumbers.filter(
        (phone) => !foundPhoneNumbers.has(phone)
      );

      const users = registeredUsers as UserSelectType[];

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

      // Step 8: Create PendingInvites for unregistered phone numbers
      const pendingInvites: PendingInviteInfo[] = [];
      if (unregisteredPhoneNumbers.length > 0) {
        const invitePromises = unregisteredPhoneNumbers.map(async (phoneNumber) => {
          try {
            // Use upsert to handle re-invites after expiry
            const invite = await PendingInvite.findOneAndUpdate(
              { groupID: group.groupID, phoneNumber },
              {
                groupID: group.groupID,
                phoneNumber,
                invitedBy: creatorUserId,
                expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
              },
              { upsert: true, new: true, setDefaultsOnInsert: true }
            );
            return {
              phoneNumber: invite.phoneNumber,
              invitedBy: invite.invitedBy,
              createdAt: invite.createdAt.toISOString(),
            };
          } catch (error) {
            console.error('❌ Failed to create pending invite:', {
              timestamp: new Date().toISOString(),
              groupID: group.groupID,
              phoneNumber,
              error: error instanceof Error ? error.message : 'Unknown error',
            });
            return null;
          }
        });

        const inviteResults = await Promise.all(invitePromises);
        pendingInvites.push(
          ...inviteResults.filter((invite): invite is PendingInviteInfo => invite !== null)
        );
      }

      console.log('✅ Group created:', {
        timestamp: new Date().toISOString(),
        groupID: group.groupID,
        name: group.name,
        createdBy: creatorUserId,
        memberCount: members.length,
        pendingInviteCount: pendingInvites.length,
      });

      // Step 9: Build response with populated member details and pending invites
      const response: CreateGroupSuccessResponse = {
        groupID: group.groupID,
        name: group.name,
        createdBy: group.createdBy,
        members: allMembers.map((user: UserSelectType) => ({
          userID: user.userID,
          phoneNumber: user.phoneNumber,
          joinedAt: now.toISOString(),
        })),
        pendingInvites,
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

/**
 * Success Response Interface for GET /groups
 *
 * Returns a list of groups where the user is a member.
 */
interface GetGroupsSuccessResponse {
  groups: Array<{
    groupID: string;
    name: string;
    createdBy: string;
    members: Array<{
      userID: string;
      phoneNumber: string;
    }>;
    pendingInvites: PendingInviteInfo[];
    unheardCount: number;
    createdAt: string;
    updatedAt: string;
  }>;
}

/**
 * GET /groups
 *
 * Returns all groups where the authenticated user is a member.
 * Groups are sorted by creation date (newest first).
 * Member details (phone numbers) are populated for each group.
 *
 * Flow:
 * 1. Find all groups where user is a member (using members.userID index)
 * 2. Sort by createdAt descending (newest first)
 * 3. For each group, calculate unheard message count for authenticated user
 * 4. Populate member phone numbers for all groups
 * 5. Return array of groups with member details and unheard counts
 *
 * Success Response (200):
 * ```json
 * {
 *   "groups": [
 *     {
 *       "groupID": "uuid",
 *       "name": "My Group",
 *       "createdBy": "creator-user-id",
 *       "members": [
 *         {
 *           "userID": "uuid",
 *           "phoneNumber": "+1234567890"
 *         }
 *       ],
 *       "unheardCount": 3,
 *       "createdAt": "2025-11-15T...",
 *       "updatedAt": "2025-11-15T..."
 *     }
 *   ]
 * }
 * ```
 *
 * Error Responses:
 * - 401 Unauthorized: Invalid or missing JWT token (handled by authMiddleware)
 * - 500 Internal Server Error: Database error
 *
 * Security:
 * - Requires valid JWT token (authMiddleware)
 * - Only returns groups where user is a member
 * - Phone numbers are only visible for group members
 *
 * Performance:
 * - Uses indexed query on members.userID for fast lookup
 * - Efficient batch lookup of user phone numbers
 * - Uses indexed query on VoiceMessage (groupID + playedBy) for unheard count
 *
 * Future Enhancements:
 * - Add lastMessageTimestamp field (timestamp of most recent message)
 * - Add pagination support if user has many groups
 */
router.get(
  '/groups',
  authMiddleware,
  async (req: Request, res: Response<GetGroupsSuccessResponse | GroupErrorResponse>) => {
    try {
      const userId = req.userId!; // Guaranteed by authMiddleware

      // Step 1: Find all groups where user is a member
      // Uses indexed query on members.userID for performance
      const groups = await Group.find({
        'members.userID': userId,
      }).sort({ createdAt: -1 }); // Sort by newest first

      // Step 2: If no groups found, return empty array
      if (groups.length === 0) {
        console.log('✅ Groups list retrieved (empty):', {
          timestamp: new Date().toISOString(),
          userId,
          groupCount: 0,
        });

        res.status(200).json({
          groups: [],
        });
        return;
      }

      // Step 3: Collect all unique member userIDs across all groups
      const allMemberUserIds = new Set<string>();
      groups.forEach((group) => {
        group.members.forEach((member) => {
          allMemberUserIds.add(member.userID);
        });
      });

      // Step 4: Populate phone numbers for all members
      const userMap = await populateMemberPhoneNumbers(Array.from(allMemberUserIds));

      // Step 5: Calculate unheard message count for each group
      // Query: Messages where groupID matches, not expired, and userId NOT in playedBy array
      const now = new Date();
      const groupIds = groups.map((g) => g.groupID);

      const unheardCountsPromises = groups.map(async (group) => {
        const count = await VoiceMessage.countDocuments({
          groupID: group.groupID,
          expiresAt: { $gt: now }, // Not expired
          playedBy: { $ne: userId }, // User has NOT played this message
          senderID: { $ne: userId }, // Exclude user's own messages (matches Play All behavior)
        });
        return { groupID: group.groupID, unheardCount: count };
      });

      const unheardCountsResults = await Promise.all(unheardCountsPromises);
      const unheardCountsMap = new Map(
        unheardCountsResults.map((result) => [result.groupID, result.unheardCount])
      );

      // Step 5b: Fetch pending invites for all groups
      const allPendingInvites = await PendingInvite.find({
        groupID: { $in: groupIds },
      });

      // Group pending invites by groupID
      const pendingInvitesMap = new Map<string, PendingInviteInfo[]>();
      allPendingInvites.forEach((invite) => {
        const existing = pendingInvitesMap.get(invite.groupID) || [];
        existing.push({
          phoneNumber: invite.phoneNumber,
          invitedBy: invite.invitedBy,
          createdAt: invite.createdAt.toISOString(),
        });
        pendingInvitesMap.set(invite.groupID, existing);
      });

      // Step 6: Build response with populated member details, pending invites, and unheard counts
      const response: GetGroupsSuccessResponse = {
        groups: groups.map((group) => ({
          groupID: group.groupID,
          name: group.name,
          createdBy: group.createdBy,
          members: group.members.map((member) => ({
            userID: member.userID,
            phoneNumber: userMap.get(member.userID) || 'Unknown', // Fallback for data integrity issues
          })),
          pendingInvites: pendingInvitesMap.get(group.groupID) || [],
          unheardCount: unheardCountsMap.get(group.groupID) || 0,
          createdAt: group.createdAt.toISOString(),
          updatedAt: group.updatedAt.toISOString(),
        })),
      };

      console.log('✅ Groups list retrieved:', {
        timestamp: new Date().toISOString(),
        userId,
        groupCount: groups.length,
      });

      res.status(200).json(response);
    } catch (error) {
      // Catch any unexpected errors
      console.error('❌ Get groups error:', {
        timestamp: new Date().toISOString(),
        userId: req.userId,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      });

      res.status(500).json({
        error: 'InternalServerError',
        message: 'Failed to retrieve groups. Please try again.',
      });
    }
  }
);

/**
 * Success Response Interface for GET /groups/:id
 *
 * Returns a single group with populated member details.
 */
interface GetGroupByIdSuccessResponse {
  groupID: string;
  name: string;
  createdBy: string;
  members: Array<{
    userID: string;
    phoneNumber: string;
  }>;
  pendingInvites: PendingInviteInfo[];
  createdAt: string;
  updatedAt: string;
}

/**
 * GET /groups/:id
 *
 * Returns a single group by ID, only if the authenticated user is a member.
 * Member details (phone numbers) are populated.
 *
 * Flow:
 * 1. Extract groupID from URL parameter
 * 2. Find group by groupID in database
 * 3. Verify group exists AND user is a member (return 404 for both cases)
 * 4. Batch fetch member phone numbers
 * 5. Return group with populated member details
 *
 * URL Parameter:
 * - id: The groupID (UUID) of the group to retrieve
 *
 * Success Response (200):
 * ```json
 * {
 *   "groupID": "uuid",
 *   "name": "My Group",
 *   "createdBy": "creator-user-id",
 *   "members": [
 *     {
 *       "userID": "uuid",
 *       "phoneNumber": "+1234567890"
 *     }
 *   ],
 *   "createdAt": "2025-11-15T...",
 *   "updatedAt": "2025-11-15T..."
 * }
 * ```
 *
 * Error Responses:
 * - 401 Unauthorized: Invalid or missing JWT token (handled by authMiddleware)
 * - 404 Not Found: Group does not exist OR user is not a member
 * - 500 Internal Server Error: Database error
 *
 * Security:
 * - Requires valid JWT token (authMiddleware)
 * - Only returns group if user is a member
 * - Returns 404 for both non-existent groups and unauthorized access (privacy-first design)
 * - Phone numbers are only visible to group members
 *
 * Performance:
 * - Uses indexed query on groupID for fast lookup
 * - Efficient batch lookup of user phone numbers
 *
 * Privacy Design:
 * - Returns 404 instead of 403 to avoid leaking group existence
 * - Users cannot determine if a group exists unless they are a member
 */
router.get(
  '/groups/:id',
  authMiddleware,
  async (req: Request, res: Response<GetGroupByIdSuccessResponse | GroupErrorResponse>) => {
    try {
      const userId = req.userId!; // Guaranteed by authMiddleware
      const { id: groupID } = req.params;

      // Step 1: Find group by groupID
      const group = await Group.findOne({ groupID });

      // Step 2: Check if group exists
      if (!group) {
        console.error('❌ Get group by ID failed: Group not found', {
          timestamp: new Date().toISOString(),
          userId,
          groupID,
        });

        res.status(404).json({
          error: 'NotFound',
          message: 'Group not found',
        });
        return;
      }

      // Step 3: Verify user is a member of the group
      if (!isUserMemberOfGroup(group, userId)) {
        console.error('❌ Get group by ID failed: User is not a member', {
          timestamp: new Date().toISOString(),
          userId,
          groupID,
        });

        // Return 404 instead of 403 to avoid leaking group existence
        res.status(404).json({
          error: 'NotFound',
          message: 'Group not found',
        });
        return;
      }

      // Step 4: Collect all member userIDs
      const memberUserIds = group.members.map((member) => member.userID);

      // Step 5-6: Populate phone numbers for all members
      const userMap = await populateMemberPhoneNumbers(memberUserIds);

      // Step 6b: Fetch pending invites for this group
      const pendingInviteDocs = await PendingInvite.find({ groupID: group.groupID });
      const pendingInvites: PendingInviteInfo[] = pendingInviteDocs.map((invite) => ({
        phoneNumber: invite.phoneNumber,
        invitedBy: invite.invitedBy,
        createdAt: invite.createdAt.toISOString(),
      }));

      // Step 7: Build response with populated member details and pending invites
      const response: GetGroupByIdSuccessResponse = {
        groupID: group.groupID,
        name: group.name,
        createdBy: group.createdBy,
        members: group.members.map((member) => ({
          userID: member.userID,
          phoneNumber: userMap.get(member.userID) || 'Unknown', // Fallback for data integrity issues
        })),
        pendingInvites,
        createdAt: group.createdAt.toISOString(),
        updatedAt: group.updatedAt.toISOString(),
      };

      console.log('✅ Group retrieved:', {
        timestamp: new Date().toISOString(),
        userId,
        groupID: group.groupID,
        memberCount: group.members.length,
      });

      res.status(200).json(response);
    } catch (error) {
      // Catch any unexpected errors
      console.error('❌ Get group by ID error:', {
        timestamp: new Date().toISOString(),
        userId: req.userId,
        groupID: req.params.id,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      });

      res.status(500).json({
        error: 'InternalServerError',
        message: 'Failed to retrieve group. Please try again.',
      });
    }
  }
);

/**
 * Request Body Schema for PUT /groups/:id/members
 *
 * Validates request to add members to an existing group.
 */
const UpdateMembersSchema = z.object({
  phoneNumbers: z
    .array(z.string())
    .min(1, 'At least one phone number is required')
    .max(50, 'Maximum 50 phone numbers allowed per request'),
});

/**
 * Success Response Interface for PUT /groups/:id/members
 *
 * Returns the updated group with all members (including newly added).
 */
interface UpdateMembersSuccessResponse {
  groupID: string;
  name: string;
  createdBy: string;
  members: Array<{
    userID: string;
    phoneNumber: string;
    joinedAt: string;
  }>;
  pendingInvites: PendingInviteInfo[];
  createdAt: string;
  updatedAt: string;
}

/**
 * PUT /groups/:id/members
 *
 * Adds new members to an existing group by phone number.
 * Only existing group members can add new members.
 * All phone numbers must be registered users (all-or-nothing validation).
 * Adding already-existing members is idempotent (no error, no duplicate).
 *
 * Flow:
 * 1. Validate request body (phoneNumbers array)
 * 2. Find group by ID and verify it exists
 * 3. Verify requesting user is a member of the group
 * 4. Look up all phone numbers in User collection
 * 5. Return 404 if any phone numbers are not registered
 * 6. Filter out users who are already members (idempotent)
 * 7. Add new members with current timestamp
 * 8. Save group and return updated group with populated member details
 *
 * Request Body:
 * ```json
 * {
 *   "phoneNumbers": ["+1234567890", "+9876543210"]
 * }
 * ```
 *
 * Success Response (200):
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
 * - 400 Bad Request: Invalid request body
 * - 404 Not Found: Group doesn't exist OR user not a member OR unregistered phone numbers
 * - 500 Internal Server Error: Database error
 *
 * Security:
 * - Requires valid JWT token (authMiddleware)
 * - Only group members can add new members
 * - All phone numbers must be registered users
 * - Returns 404 for unauthorized access (privacy-first design)
 */
router.put(
  '/groups/:id/members',
  authMiddleware,
  async (req: Request, res: Response<UpdateMembersSuccessResponse | GroupErrorResponse>) => {
    try {
      const userId = req.userId!; // Guaranteed by authMiddleware
      const { id: groupID } = req.params;

      // Step 1: Validate request body with Zod
      const parseResult = UpdateMembersSchema.safeParse(req.body);

      if (!parseResult.success) {
        const firstError = parseResult.error.errors[0];
        console.error('❌ Update members validation failed:', {
          timestamp: new Date().toISOString(),
          userId,
          groupID,
          error: firstError,
        });

        res.status(400).json({
          error: 'BadRequest',
          message: firstError.message,
        });
        return;
      }

      const { phoneNumbers } = parseResult.data;

      // Step 2: Find group by groupID
      const group = await Group.findOne({ groupID });

      if (!group) {
        console.error('❌ Update members failed: Group not found', {
          timestamp: new Date().toISOString(),
          userId,
          groupID,
        });

        res.status(404).json({
          error: 'NotFound',
          message: 'Group not found',
        });
        return;
      }

      // Step 3: Verify requesting user is a member of the group
      if (!isUserMemberOfGroup(group, userId)) {
        console.error('❌ Update members failed: User is not a member', {
          timestamp: new Date().toISOString(),
          userId,
          groupID,
        });

        // Return 404 instead of 403 to avoid leaking group existence
        res.status(404).json({
          error: 'NotFound',
          message: 'Group not found',
        });
        return;
      }

      // Step 4-6: Check which phone numbers are registered
      // Remove duplicates and normalize
      const uniquePhoneNumbers = [...new Set(phoneNumbers.map((p) => p.trim()))];

      // Look up all phone numbers in User collection
      const registeredUsers = await User.find({
        phoneNumber: { $in: uniquePhoneNumbers },
      }).select('userID phoneNumber');

      // Separate registered and unregistered
      const foundPhoneNumbers = new Set(registeredUsers.map((u) => u.phoneNumber));
      const unregisteredPhoneNumbers = uniquePhoneNumbers.filter(
        (phone) => !foundPhoneNumbers.has(phone)
      );

      const users = registeredUsers as UserSelectType[];

      // Step 7: Filter out users who are already members (idempotent)
      const existingMemberIds = new Set(group.members.map((m: IGroupMember) => m.userID));
      const newUsers = users.filter((u: UserSelectType) => !existingMemberIds.has(u.userID));

      // Step 7b: Create PendingInvites for unregistered phone numbers
      const newPendingInvites: PendingInviteInfo[] = [];
      if (unregisteredPhoneNumbers.length > 0) {
        const invitePromises = unregisteredPhoneNumbers.map(async (phoneNumber) => {
          try {
            const invite = await PendingInvite.findOneAndUpdate(
              { groupID: group.groupID, phoneNumber },
              {
                groupID: group.groupID,
                phoneNumber,
                invitedBy: userId,
                expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
              },
              { upsert: true, new: true, setDefaultsOnInsert: true }
            );
            return {
              phoneNumber: invite.phoneNumber,
              invitedBy: invite.invitedBy,
              createdAt: invite.createdAt.toISOString(),
            };
          } catch (error) {
            console.error('❌ Failed to create pending invite:', {
              timestamp: new Date().toISOString(),
              groupID: group.groupID,
              phoneNumber,
              error: error instanceof Error ? error.message : 'Unknown error',
            });
            return null;
          }
        });

        const inviteResults = await Promise.all(invitePromises);
        newPendingInvites.push(
          ...inviteResults.filter((invite): invite is PendingInviteInfo => invite !== null)
        );
      }

      // If no new users to add, return early with current group state (but may have new pending invites)
      if (newUsers.length === 0 && newPendingInvites.length === 0) {
        console.log('✅ Update members: No new members or invites to add', {
          timestamp: new Date().toISOString(),
          userId,
          groupID,
        });

        // Build response with current members and pending invites
        const allMemberIds = group.members.map((m: IGroupMember) => m.userID);
        const userMap = await populateMemberPhoneNumbers(allMemberIds);
        const existingInvites = await PendingInvite.find({ groupID: group.groupID });

        const response: UpdateMembersSuccessResponse = {
          groupID: group.groupID,
          name: group.name,
          createdBy: group.createdBy,
          members: group.members.map((member: IGroupMember) => ({
            userID: member.userID,
            phoneNumber: userMap.get(member.userID) || 'Unknown',
            joinedAt: member.joinedAt.toISOString(),
          })),
          pendingInvites: existingInvites.map((invite) => ({
            phoneNumber: invite.phoneNumber,
            invitedBy: invite.invitedBy,
            createdAt: invite.createdAt.toISOString(),
          })),
          createdAt: group.createdAt.toISOString(),
          updatedAt: group.updatedAt.toISOString(),
        };

        res.status(200).json(response);
        return;
      }

      // Step 8: Add new members with current timestamp
      const now = new Date();
      const newMembers = newUsers.map((user: UserSelectType) => ({
        userID: user.userID,
        joinedAt: now,
      }));

      group.members.push(...newMembers);

      // Step 9: Save updated group
      await group.save();

      console.log('✅ Members added to group:', {
        timestamp: new Date().toISOString(),
        userId,
        groupID: group.groupID,
        newMembersCount: newMembers.length,
        newPendingInvitesCount: newPendingInvites.length,
        totalMembersCount: group.members.length,
      });

      // Step 10: Build response with populated member details and all pending invites
      const allMemberIds = group.members.map((m: IGroupMember) => m.userID);
      const userMap = await populateMemberPhoneNumbers(allMemberIds);

      // Get all pending invites for this group (including newly created ones)
      const allPendingInvites = await PendingInvite.find({ groupID: group.groupID });

      const response: UpdateMembersSuccessResponse = {
        groupID: group.groupID,
        name: group.name,
        createdBy: group.createdBy,
        members: group.members.map((member: IGroupMember) => ({
          userID: member.userID,
          phoneNumber: userMap.get(member.userID) || 'Unknown',
          joinedAt: member.joinedAt.toISOString(),
        })),
        pendingInvites: allPendingInvites.map((invite) => ({
          phoneNumber: invite.phoneNumber,
          invitedBy: invite.invitedBy,
          createdAt: invite.createdAt.toISOString(),
        })),
        createdAt: group.createdAt.toISOString(),
        updatedAt: group.updatedAt.toISOString(),
      };

      res.status(200).json(response);
    } catch (error) {
      // Catch any unexpected errors
      console.error('❌ Update members error:', {
        timestamp: new Date().toISOString(),
        userId: req.userId,
        groupID: req.params.id,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      });

      res.status(500).json({
        error: 'InternalServerError',
        message: 'Failed to update group members. Please try again.',
      });
    }
  }
);

/**
 * Success Response Interface for DELETE /groups/:id/members/:userId
 *
 * Returns a success message with the removed user ID or group deletion confirmation.
 */
interface RemoveMemberSuccessResponse {
  message: string;
  userId?: string;
  groupId?: string;
}

/**
 * DELETE /groups/:id/members/:userId
 *
 * Removes a member from a group.
 * Any group member can remove any other member (including themselves).
 * If the last member is removed, the entire group is deleted.
 *
 * Flow:
 * 1. Extract groupID and userID from URL parameters
 * 2. Find group by ID and verify it exists
 * 3. Verify requesting user is a member of the group
 * 4. Check if the user to remove is actually a member
 * 5. Remove the member from the members array
 * 6. If members array is now empty → delete the entire group
 * 7. Otherwise save the updated group
 * 8. Return success message
 *
 * URL Parameters:
 * - id: The groupID (UUID)
 * - userId: The userID to remove from the group
 *
 * Success Response (200):
 * ```json
 * {
 *   "message": "Member removed successfully",
 *   "userId": "user-id-123"
 * }
 * ```
 *
 * OR if last member removed:
 * ```json
 * {
 *   "message": "Group deleted (last member removed)",
 *   "groupId": "group-id-123"
 * }
 * ```
 *
 * Error Responses:
 * - 404 Not Found: Group doesn't exist OR requesting user not a member OR user to remove not found
 * - 500 Internal Server Error: Database error
 *
 * Security:
 * - Requires valid JWT token (authMiddleware)
 * - Only group members can remove members
 * - Any member can remove any member (including themselves)
 * - Returns 404 for unauthorized access (privacy-first design)
 *
 * Special Cases:
 * - Removing last member deletes the entire group
 * - Removing yourself (self-removal) is allowed
 * - Group creator has no special privileges
 */
router.delete(
  '/groups/:id/members/:userId',
  authMiddleware,
  async (req: Request, res: Response<RemoveMemberSuccessResponse | GroupErrorResponse>) => {
    try {
      const requestingUserId = req.userId!; // Guaranteed by authMiddleware
      const { id: groupID, userId: userIdToRemove } = req.params;

      // Step 1: Find group by groupID
      const group = await Group.findOne({ groupID });

      if (!group) {
        console.error('❌ Remove member failed: Group not found', {
          timestamp: new Date().toISOString(),
          requestingUserId,
          groupID,
        });

        res.status(404).json({
          error: 'NotFound',
          message: 'Group not found',
        });
        return;
      }

      // Step 2: Verify requesting user is a member of the group
      if (!isUserMemberOfGroup(group, requestingUserId)) {
        console.error('❌ Remove member failed: Requesting user is not a member', {
          timestamp: new Date().toISOString(),
          requestingUserId,
          groupID,
        });

        // Return 404 instead of 403 to avoid leaking group existence
        res.status(404).json({
          error: 'NotFound',
          message: 'Group not found',
        });
        return;
      }

      // Step 3: Check if the user to remove is actually a member
      const memberIndex = group.members.findIndex((member: IGroupMember) => member.userID === userIdToRemove);

      if (memberIndex === -1) {
        console.error('❌ Remove member failed: User to remove is not a member', {
          timestamp: new Date().toISOString(),
          requestingUserId,
          groupID,
          userIdToRemove,
        });

        res.status(404).json({
          error: 'NotFound',
          message: 'User is not a member of this group',
        });
        return;
      }

      // Step 4: Remove the member from the array
      group.members.splice(memberIndex, 1);

      // Step 5: Check if this was the last member
      if (group.members.length === 0) {
        // Delete the entire group
        await Group.deleteOne({ groupID });

        console.log('✅ Group deleted (last member removed):', {
          timestamp: new Date().toISOString(),
          requestingUserId,
          groupID,
          removedUserId: userIdToRemove,
        });

        res.status(200).json({
          message: 'Group deleted (last member removed)',
          groupId: groupID,
        });
        return;
      }

      // Step 6: Save the updated group
      await group.save();

      console.log('✅ Member removed from group:', {
        timestamp: new Date().toISOString(),
        requestingUserId,
        groupID,
        removedUserId: userIdToRemove,
        remainingMembersCount: group.members.length,
      });

      res.status(200).json({
        message: 'Member removed successfully',
        userId: userIdToRemove,
      });
    } catch (error) {
      // Catch any unexpected errors
      console.error('❌ Remove member error:', {
        timestamp: new Date().toISOString(),
        requestingUserId: req.userId,
        groupID: req.params.id,
        userIdToRemove: req.params.userId,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      });

      res.status(500).json({
        error: 'InternalServerError',
        message: 'Failed to remove member. Please try again.',
      });
    }
  }
);

export default router;
