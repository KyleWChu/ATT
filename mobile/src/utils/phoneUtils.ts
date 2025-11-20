/**
 * Phone Number Utilities
 *
 * Helper functions for extracting and normalizing phone numbers
 * from device contacts to E.164 format.
 */

import type { Contact, ContactPhoneNumber } from '../types/Contact';

/**
 * Extract the best phone number from a contact
 * Priority: mobile > main > home > work > first available
 */
export function extractBestPhoneNumber(contact: Contact): string | null {
  if (!contact.phoneNumbers || contact.phoneNumbers.length === 0) {
    return null;
  }

  // Priority order for phone labels
  const priorityLabels = ['mobile', 'main', 'iPhone', 'home', 'work'];

  // Try to find by priority
  for (const label of priorityLabels) {
    const phone = contact.phoneNumbers.find(
      (p) => p.label?.toLowerCase() === label.toLowerCase()
    );
    if (phone) {
      return normalizePhoneNumber(phone.number);
    }
  }

  // Fall back to first number
  return normalizePhoneNumber(contact.phoneNumbers[0].number);
}

/**
 * Normalize a phone number to E.164 format
 * Strips all non-digit characters except leading +
 * Adds + prefix if missing and looks like a full number
 */
export function normalizePhoneNumber(phone: string): string {
  // Remove all non-digit characters except +
  let cleaned = phone.replace(/[^\d+]/g, '');

  // If it doesn't start with +, assume US number and add +1
  // This is a simplification - full implementation would use libphonenumber
  if (!cleaned.startsWith('+')) {
    // If 10 digits, assume US
    if (cleaned.length === 10) {
      cleaned = '+1' + cleaned;
    } else if (cleaned.length === 11 && cleaned.startsWith('1')) {
      cleaned = '+' + cleaned;
    } else {
      // Just add + and hope for the best
      cleaned = '+' + cleaned;
    }
  }

  return cleaned;
}

/**
 * Validate phone number is in E.164 format
 */
export function isValidE164(phone: string): boolean {
  const e164Regex = /^\+[1-9]\d{9,14}$/;
  return e164Regex.test(phone);
}

/**
 * Get display name from contact
 */
export function getContactDisplayName(contact: Contact): string {
  const parts = [contact.givenName, contact.familyName].filter(Boolean);
  return parts.join(' ').trim() || 'Unknown';
}

/**
 * Format phone number for display (simplified)
 */
export function formatPhoneForDisplay(phone: string): string {
  // Basic US formatting: +1 (234) 567-8901
  if (phone.startsWith('+1') && phone.length === 12) {
    const digits = phone.slice(2);
    return `+1 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return phone;
}
