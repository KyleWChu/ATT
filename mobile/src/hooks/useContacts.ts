/**
 * useContacts Hook
 *
 * Provides access to device contacts with permission handling.
 * Uses just-in-time permission request pattern.
 */

import { useState, useCallback } from 'react';
import { Alert, Linking, Platform } from 'react-native';
import Contacts from 'react-native-contacts';
import type { Contact } from '../types/Contact';
import { getContactDisplayName, extractBestPhoneNumber } from '../utils/phoneUtils';

interface UseContactsReturn {
  /** Whether contacts are currently loading */
  isLoading: boolean;
  /** Current permission status */
  permissionStatus: 'undetermined' | 'authorized' | 'denied';
  /** Request permission and fetch contacts */
  requestAndFetch: () => Promise<Contact[]>;
  /** Search contacts by name or phone number */
  searchContacts: (contacts: Contact[], query: string) => Contact[];
}

export function useContacts(): UseContactsReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<'undetermined' | 'authorized' | 'denied'>('undetermined');

  /**
   * Request contacts permission (just-in-time)
   */
  const requestPermission = useCallback(async (): Promise<boolean> => {
    try {
      const status = await Contacts.checkPermission();

      if (status === 'authorized') {
        setPermissionStatus('authorized');
        return true;
      }

      if (status === 'denied') {
        // Show alert to open settings
        Alert.alert(
          'Contacts Access Required',
          'Please enable contacts access in Settings to add friends from your contacts.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Open Settings',
              onPress: () => {
                if (Platform.OS === 'ios') {
                  Linking.openURL('app-settings:');
                }
              }
            },
          ]
        );
        setPermissionStatus('denied');
        return false;
      }

      // Status is 'undefined' - need to request
      const newStatus = await Contacts.requestPermission();
      const granted = newStatus === 'authorized';
      setPermissionStatus(granted ? 'authorized' : 'denied');
      return granted;
    } catch (error) {
      console.error('[useContacts] Permission error:', error);
      setPermissionStatus('denied');
      return false;
    }
  }, []);

  /**
   * Fetch all contacts from device
   */
  const fetchContacts = useCallback(async (): Promise<Contact[]> => {
    try {
      const contacts = await Contacts.getAll();

      // Map to our Contact type and filter out contacts without phone numbers
      const mappedContacts: Contact[] = contacts
        .filter((c) => c.phoneNumbers && c.phoneNumbers.length > 0)
        .map((c) => ({
          recordID: c.recordID,
          givenName: c.givenName || '',
          familyName: c.familyName || '',
          phoneNumbers: c.phoneNumbers.map((p) => ({
            number: p.number,
            label: p.label || 'phone',
          })),
        }))
        // Sort by name
        .sort((a, b) => {
          const nameA = getContactDisplayName(a).toLowerCase();
          const nameB = getContactDisplayName(b).toLowerCase();
          return nameA.localeCompare(nameB);
        });

      console.log(`[useContacts] Fetched ${mappedContacts.length} contacts with phone numbers`);
      return mappedContacts;
    } catch (error) {
      console.error('[useContacts] Fetch error:', error);
      return [];
    }
  }, []);

  /**
   * Request permission and fetch contacts (main entry point)
   */
  const requestAndFetch = useCallback(async (): Promise<Contact[]> => {
    setIsLoading(true);
    try {
      const hasPermission = await requestPermission();
      if (!hasPermission) {
        return [];
      }
      return await fetchContacts();
    } finally {
      setIsLoading(false);
    }
  }, [requestPermission, fetchContacts]);

  /**
   * Search contacts by name or phone number
   */
  const searchContacts = useCallback((contacts: Contact[], query: string): Contact[] => {
    if (!query.trim()) {
      return [];
    }

    const lowerQuery = query.toLowerCase().trim();

    return contacts.filter((contact) => {
      // Match by name
      const displayName = getContactDisplayName(contact).toLowerCase();
      if (displayName.includes(lowerQuery)) {
        return true;
      }

      // Match by phone number (strip non-digits for comparison)
      const queryDigits = lowerQuery.replace(/\D/g, '');
      if (queryDigits.length >= 3) {
        return contact.phoneNumbers.some((p) => {
          const phoneDigits = p.number.replace(/\D/g, '');
          return phoneDigits.includes(queryDigits);
        });
      }

      return false;
    });
  }, []);

  return {
    isLoading,
    permissionStatus,
    requestAndFetch,
    searchContacts,
  };
}

// TODO: Future enhancement - Add invite flow for unregistered contacts
// When user selects a contact that isn't registered, offer to send SMS invite
