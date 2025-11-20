/**
 * CreateGroupScreen - Create New Group
 *
 * Task #47: Create CreateGroupScreen (1 hour)
 *
 * Features:
 * - Group name input with validation (1-100 characters)
 * - Phone number input with "Add" button to build member list
 * - Display added phone numbers as removable chips
 * - E.164 phone validation (+1234567890)
 * - Create button with validation
 * - Navigate back on success
 * - Error handling (inline + alerts for unregistered users)
 *
 * Dependencies:
 * - Group store (Task #45)
 * - React Navigation
 */

import React, { useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  TextInput,
  Button,
  Text,
  Chip,
  HelperText,
  Title,
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useGroupStore } from '../../stores/groupStore';
import type { MainStackParamList } from '../../navigation/AppNavigator';

type CreateGroupNavigationProp = StackNavigationProp<MainStackParamList, 'CreateGroup'>;

// ═════════════════════════════════════════════════════════════════════════════
// CREATE GROUP SCREEN COMPONENT
// ═════════════════════════════════════════════════════════════════════════════

export default function CreateGroupScreen() {
  // ─────────────────────────────────────────────────────────────────────────
  // NAVIGATION
  // ─────────────────────────────────────────────────────────────────────────

  const navigation = useNavigation<CreateGroupNavigationProp>();

  // ─────────────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────────────

  const { createGroup, isLoading, error, clearError } = useGroupStore();

  const [groupName, setGroupName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [memberPhones, setMemberPhones] = useState<string[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);

  // ─────────────────────────────────────────────────────────────────────────
  // VALIDATION
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Validate phone number format (E.164)
   * Must start with + and have 10-15 digits
   */
  const validatePhoneNumber = (phone: string): boolean => {
    // E.164 format: +[country code][number]
    // Example: +1234567890 (minimum 10 digits, max 15)
    const e164Regex = /^\+[1-9]\d{9,14}$/;
    return e164Regex.test(phone);
  };

  /**
   * Validate group name
   */
  const validateGroupName = (name: string): boolean => {
    return name.trim().length >= 1 && name.trim().length <= 100;
  };

  // ─────────────────────────────────────────────────────────────────────────
  // HANDLERS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Handle group name change
   */
  const handleGroupNameChange = useCallback((text: string) => {
    setGroupName(text);
    setValidationError(null);
    clearError();
  }, [clearError]);

  /**
   * Handle phone input change
   */
  const handlePhoneInputChange = useCallback((text: string) => {
    setPhoneInput(text);
    setValidationError(null);
  }, []);

  /**
   * Handle "Add" button press - Add phone to member list
   */
  const handleAddPhone = useCallback(() => {
    const trimmedPhone = phoneInput.trim();

    // Validate phone format
    if (!validatePhoneNumber(trimmedPhone)) {
      setValidationError('Invalid phone number. Format: +1234567890');
      return;
    }

    // Check if phone already added
    if (memberPhones.includes(trimmedPhone)) {
      setValidationError('This phone number is already added');
      return;
    }

    // Add to list
    setMemberPhones([...memberPhones, trimmedPhone]);
    setPhoneInput(''); // Clear input
    setValidationError(null);

    console.log('[CreateGroupScreen] Added phone:', trimmedPhone);
  }, [phoneInput, memberPhones]);

  /**
   * Handle chip remove - Remove phone from member list
   */
  const handleRemovePhone = useCallback((phoneToRemove: string) => {
    setMemberPhones(memberPhones.filter((phone) => phone !== phoneToRemove));
    console.log('[CreateGroupScreen] Removed phone:', phoneToRemove);
  }, [memberPhones]);

  /**
   * Open native SMS composer with invite message
   */
  const openSmsInvite = useCallback((phoneNumber: string, groupName: string) => {
    const message = `Join me on After the Tone! Download the app to join our group "${groupName}": https://afterthetone.app/invite`;
    const smsUrl = Platform.OS === 'ios'
      ? `sms:${phoneNumber}&body=${encodeURIComponent(message)}`
      : `sms:${phoneNumber}?body=${encodeURIComponent(message)}`;

    Linking.openURL(smsUrl).catch((err) => {
      console.error('[CreateGroupScreen] Failed to open SMS:', err);
      Alert.alert('Error', 'Could not open SMS app');
    });
  }, []);

  /**
   * Handle "Create Group" button press
   */
  const handleCreateGroup = useCallback(async () => {
    // Clear previous errors
    setValidationError(null);
    clearError();

    // Validate group name
    const trimmedName = groupName.trim();
    if (!validateGroupName(trimmedName)) {
      setValidationError('Group name must be 1-100 characters');
      return;
    }

    // Validate at least one member
    if (memberPhones.length === 0) {
      setValidationError('Add at least one member');
      return;
    }

    console.log('[CreateGroupScreen] Creating group:', {
      name: trimmedName,
      memberCount: memberPhones.length,
    });

    // Call store to create group
    const createdGroup = await createGroup(trimmedName, memberPhones);

    if (createdGroup) {
      console.log('[CreateGroupScreen] Group created successfully');

      // Check for pending invites (unregistered users)
      const pendingInvites = createdGroup.pendingInvites || [];

      if (pendingInvites.length > 0) {
        // Show alert to send SMS invites
        const phoneNumbers = pendingInvites.map((invite) => invite.phoneNumber);
        const phoneList = phoneNumbers.join(', ');

        Alert.alert(
          'Send Invites?',
          `The following numbers aren't registered yet:\n\n${phoneList}\n\nWould you like to send them a text invite?`,
          [
            {
              text: 'Skip',
              style: 'cancel',
              onPress: () => navigation.goBack(),
            },
            {
              text: 'Send Invites',
              onPress: () => {
                // Open SMS for each unregistered number
                // For multiple numbers, we'll open for the first one
                // User can come back and send more from group details
                if (phoneNumbers.length === 1) {
                  openSmsInvite(phoneNumbers[0], trimmedName);
                } else {
                  // For multiple, open SMS with all numbers (comma-separated)
                  const allNumbers = phoneNumbers.join(',');
                  openSmsInvite(allNumbers, trimmedName);
                }
                navigation.goBack();
              },
            },
          ]
        );
      } else {
        // No pending invites, just navigate back
        navigation.goBack();
      }
    } else {
      console.log('[CreateGroupScreen] Group creation failed (error displayed by store)');
    }
  }, [groupName, memberPhones, createGroup, clearError, navigation, openSmsInvite]);

  /**
   * Handle cancel button press
   */
  const handleCancel = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  // ─────────────────────────────────────────────────────────────────────────
  // DERIVED STATE
  // ─────────────────────────────────────────────────────────────────────────

  const hasGroupNameError = groupName.length > 0 && !validateGroupName(groupName);
  const hasPhoneInputError = phoneInput.length > 0 && !validatePhoneNumber(phoneInput);
  const canCreate = groupName.trim().length > 0 && memberPhones.length > 0 && !isLoading;

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
        {/* Header */}
        <View style={styles.header}>
          <Title style={styles.title}>Create New Group</Title>
        </View>

        {/* Group Name Input */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Group Name</Text>
          <TextInput
            label="Group Name"
            placeholder="e.g., Family, Friends, Work"
            value={groupName}
            onChangeText={handleGroupNameChange}
            mode="outlined"
            disabled={isLoading}
            error={hasGroupNameError}
            maxLength={100}
            style={styles.input}
          />
          {hasGroupNameError && (
            <HelperText type="error" visible={hasGroupNameError}>
              Group name must be 1-100 characters
            </HelperText>
          )}
        </View>

        {/* Add Members Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Add Members</Text>

          {/* Phone Input with Add Button */}
          <View style={styles.phoneInputRow}>
            <TextInput
              label="Phone Number"
              placeholder="+1234567890"
              value={phoneInput}
              onChangeText={handlePhoneInputChange}
              keyboardType="phone-pad"
              autoCapitalize="none"
              autoComplete="tel"
              mode="outlined"
              disabled={isLoading}
              error={hasPhoneInputError}
              style={styles.phoneInput}
              left={<TextInput.Icon icon="phone" />}
            />
            <Button
              mode="contained"
              onPress={handleAddPhone}
              disabled={isLoading || !phoneInput.trim()}
              style={styles.addButton}
              contentStyle={styles.addButtonContent}
            >
              Add
            </Button>
          </View>

          {/* Phone Validation Error */}
          {hasPhoneInputError && (
            <HelperText type="error" visible={hasPhoneInputError}>
              Format: +[country code][number] (e.g., +1234567890)
            </HelperText>
          )}

          {/* Member Chips */}
          {memberPhones.length > 0 && (
            <View style={styles.chipsContainer}>
              <Text style={styles.chipsLabel}>
                Members ({memberPhones.length}):
              </Text>
              <View style={styles.chipsWrapper}>
                {memberPhones.map((phone) => (
                  <Chip
                    key={phone}
                    onClose={() => handleRemovePhone(phone)}
                    style={styles.chip}
                    textStyle={styles.chipText}
                  >
                    {phone}
                  </Chip>
                ))}
              </View>
            </View>
          )}
        </View>

        {/* Validation Error */}
        {validationError && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{validationError}</Text>
          </View>
        )}

        {/* API Error */}
        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actions}>
          <Button
            mode="outlined"
            onPress={handleCancel}
            disabled={isLoading}
            style={styles.cancelButton}
          >
            Cancel
          </Button>
          <Button
            mode="contained"
            onPress={handleCreateGroup}
            loading={isLoading}
            disabled={!canCreate}
            style={styles.createButton}
          >
            {isLoading ? 'Creating...' : 'Create Group'}
          </Button>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// STYLES
// ═════════════════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContent: {
    flexGrow: 1,
    padding: 20,
  },

  // ───────────────────────────────────────────────────────────────────────
  // HEADER
  // ───────────────────────────────────────────────────────────────────────

  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
  },

  // ───────────────────────────────────────────────────────────────────────
  // SECTIONS
  // ───────────────────────────────────────────────────────────────────────

  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },

  // ───────────────────────────────────────────────────────────────────────
  // INPUTS
  // ───────────────────────────────────────────────────────────────────────

  input: {
    marginBottom: 4,
  },
  phoneInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  phoneInput: {
    flex: 1,
    marginBottom: 4,
  },
  addButton: {
    marginTop: 8,
  },
  addButtonContent: {
    height: 48,
  },

  // ───────────────────────────────────────────────────────────────────────
  // CHIPS
  // ───────────────────────────────────────────────────────────────────────

  chipsContainer: {
    marginTop: 16,
  },
  chipsLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  chipsWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: '#e3f2fd',
    marginBottom: 8,
  },
  chipText: {
    fontSize: 13,
    fontFamily: 'monospace',
  },

  // ───────────────────────────────────────────────────────────────────────
  // ERROR
  // ───────────────────────────────────────────────────────────────────────

  errorContainer: {
    backgroundColor: '#ffebee',
    padding: 12,
    marginBottom: 16,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#c62828',
  },
  errorText: {
    fontSize: 14,
    color: '#c62828',
    lineHeight: 20,
  },

  // ───────────────────────────────────────────────────────────────────────
  // ACTIONS
  // ───────────────────────────────────────────────────────────────────────

  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  cancelButton: {
    flex: 1,
  },
  createButton: {
    flex: 1,
  },
});
