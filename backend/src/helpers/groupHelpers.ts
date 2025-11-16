import { User } from '../models/User';
import { IGroup } from '../models/Group';

/**
 * User Select Type
 * Type for user documents with only userID and phoneNumber fields.
 */
export interface UserSelectType {
  userID: string;
  phoneNumber: string;
}

/**
 * Populate Member Phone Numbers
 *
 * Fetches phone numbers for a list of user IDs and returns a Map for fast lookup.
 * This is a common operation when building group responses with member details.
 *
 * @param userIds - Array of user IDs to fetch phone numbers for
 * @returns Map of userID -> phoneNumber
 *
 * @example
 * ```typescript
 * const userIds = group.members.map(m => m.userID);
 * const phoneMap = await populateMemberPhoneNumbers(userIds);
 * const phoneNumber = phoneMap.get(userId) || 'Unknown';
 * ```
 */
export async function populateMemberPhoneNumbers(
  userIds: string[]
): Promise<Map<string, string>> {
  // Batch fetch all user details (userID + phoneNumber)
  const users = await User.find({
    userID: { $in: userIds },
  }).select('userID phoneNumber');

  // Create a map for fast lookup (userID -> phoneNumber)
  const userMap = new Map<string, string>();
  users.forEach((user: UserSelectType) => {
    userMap.set(user.userID, user.phoneNumber);
  });

  return userMap;
}

/**
 * Check if User is Member of Group
 *
 * Verifies whether a given user ID is a member of the specified group.
 * This is used for authorization checks before allowing group operations.
 *
 * @param group - The group document to check
 * @param userId - The user ID to check for membership
 * @returns true if user is a member, false otherwise
 *
 * @example
 * ```typescript
 * if (!isUserMemberOfGroup(group, userId)) {
 *   return res.status(404).json({ error: 'NotFound', message: 'Group not found' });
 * }
 * ```
 */
export function isUserMemberOfGroup(group: IGroup, userId: string): boolean {
  return group.members.some((member) => member.userID === userId);
}

/**
 * Validation Result for Registered Phone Numbers
 *
 * Discriminated union type for phone number validation results.
 */
export type ValidatePhoneNumbersResult =
  | {
      valid: true;
      users: UserSelectType[];
      uniquePhoneNumbers: string[];
    }
  | {
      valid: false;
      unregisteredPhoneNumbers: string[];
      uniquePhoneNumbers: string[];
    };

/**
 * Validate Phone Numbers Are Registered
 *
 * Checks that all provided phone numbers correspond to registered users.
 * Returns either the list of valid users or the list of unregistered phone numbers.
 * This implements all-or-nothing validation for group operations.
 *
 * @param phoneNumbers - Array of phone numbers to validate
 * @returns Validation result with either users or unregistered phone numbers
 *
 * @example
 * ```typescript
 * const result = await validatePhoneNumbersRegistered(['+1234567890']);
 * if (!result.valid) {
 *   return res.status(404).json({
 *     error: 'NotFound',
 *     message: `Unregistered: ${result.unregisteredPhoneNumbers.join(', ')}`
 *   });
 * }
 * // Use result.users for registered users
 * ```
 */
export async function validatePhoneNumbersRegistered(
  phoneNumbers: string[]
): Promise<ValidatePhoneNumbersResult> {
  // Remove duplicate phone numbers (case-insensitive)
  const uniquePhoneNumbers = [...new Set(phoneNumbers.map((p) => p.trim()))];

  // Look up all phone numbers in User collection
  const users = await User.find({
    phoneNumber: { $in: uniquePhoneNumbers },
  }).select('userID phoneNumber');

  // Check if all phone numbers are registered
  const foundPhoneNumbers = new Set(users.map((u: UserSelectType) => u.phoneNumber));
  const unregisteredPhoneNumbers = uniquePhoneNumbers.filter(
    (phone) => !foundPhoneNumbers.has(phone)
  );

  if (unregisteredPhoneNumbers.length > 0) {
    return {
      valid: false,
      unregisteredPhoneNumbers,
      uniquePhoneNumbers,
    };
  }

  return {
    valid: true,
    users: users as UserSelectType[],
    uniquePhoneNumbers,
  };
}
