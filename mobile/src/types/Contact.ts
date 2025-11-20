/**
 * Contact Type Definition
 *
 * Represents a contact from the device's address book.
 * Used for the contact picker when adding members to groups.
 */

/**
 * Phone number from a device contact
 */
export interface ContactPhoneNumber {
  /** Phone number string (may not be E.164 formatted) */
  number: string;
  /** Label like "mobile", "home", "work", etc. */
  label: string;
}

/**
 * Device Contact Interface
 *
 * Simplified contact data from react-native-contacts.
 * Only includes fields needed for the contact picker.
 */
export interface Contact {
  /** Unique identifier for the contact on device */
  recordID: string;

  /** Contact's first/given name */
  givenName: string;

  /** Contact's last/family name */
  familyName: string;

  /** Array of phone numbers associated with contact */
  phoneNumbers: ContactPhoneNumber[];
}

/**
 * Selected contact with extracted phone number
 */
export interface SelectedContact {
  /** Contact's record ID */
  recordID: string;

  /** Display name (givenName + familyName) */
  displayName: string;

  /** Extracted phone number in E.164 format */
  phoneNumber: string;
}
