/**
 * ProfileScreen - User Profile
 *
 * Simple profile screen showing user information and allowing display name editing.
 *
 * Features:
 * - Display user's phone number (read-only)
 * - Edit display name (optional)
 * - Save changes to local storage
 * - Logout button
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  TextInput,
  Button,
  Text,
  Card,
  Title,
  IconButton,
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useAuthStore } from '../stores/authStore';
import type { MainStackParamList } from '../navigation/AppNavigator';

type ProfileScreenNavigationProp = StackNavigationProp<MainStackParamList, 'Profile'>;

// ═════════════════════════════════════════════════════════════════════════════
// PROFILE SCREEN COMPONENT
// ═════════════════════════════════════════════════════════════════════════════

export default function ProfileScreen() {
  // ─────────────────────────────────────────────────────────────────────────
  // NAVIGATION
  // ─────────────────────────────────────────────────────────────────────────

  const navigation = useNavigation<ProfileScreenNavigationProp>();

  // ─────────────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────────────

  const { user, updateDisplayName, logout } = useAuthStore();
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // ─────────────────────────────────────────────────────────────────────────
  // EFFECTS
  // ─────────────────────────────────────────────────────────────────────────

  // Update displayName when user changes
  useEffect(() => {
    if (user?.displayName !== undefined) {
      setDisplayName(user.displayName);
    }
  }, [user?.displayName]);

  // Track changes
  useEffect(() => {
    const originalName = user?.displayName || '';
    setHasChanges(displayName.trim() !== originalName);
  }, [displayName, user?.displayName]);

  // ─────────────────────────────────────────────────────────────────────────
  // HANDLERS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Handle save button press
   */
  const handleSave = async () => {
    if (!hasChanges) return;

    setIsSaving(true);
    try {
      await updateDisplayName(displayName.trim());
      console.log('[ProfileScreen] Display name updated');
      // Navigate back after successful save
      navigation.goBack();
    } catch (error) {
      console.error('[ProfileScreen] Failed to update display name:', error);
    } finally {
      setIsSaving(false);
    }
  };

  /**
   * Handle back button press
   */
  const handleBack = () => {
    navigation.goBack();
  };

  /**
   * Handle logout
   */
  const handleLogout = async () => {
    await logout();
  };

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  if (!user) {
    return null;
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header */}
        <View style={styles.header}>
          <IconButton
            icon="arrow-left"
            size={24}
            onPress={handleBack}
            iconColor="#ffffff"
          />
          <Text style={styles.headerTitle}>Profile</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Profile Card */}
          <Card style={styles.card}>
            <Card.Content>
              {/* Phone Number (Read-only) */}
              <View style={styles.section}>
                <Text style={styles.label}>Phone Number</Text>
                <TextInput
                  value={user.phoneNumber}
                  mode="outlined"
                  disabled
                  style={styles.input}
                  left={<TextInput.Icon icon="phone" />}
                />
                <Text style={styles.helperText}>Your phone number cannot be changed</Text>
              </View>

              {/* Display Name */}
              <View style={styles.section}>
                <Text style={styles.label}>Display Name (Optional)</Text>
                <TextInput
                  label="Display Name"
                  placeholder="Enter your name"
                  value={displayName}
                  onChangeText={setDisplayName}
                  mode="outlined"
                  disabled={isSaving}
                  maxLength={50}
                  style={styles.input}
                  left={<TextInput.Icon icon="account" />}
                />
                <Text style={styles.helperText}>
                  This name will be visible to other group members
                </Text>
              </View>

              {/* Save Button */}
              {hasChanges && (
                <Button
                  mode="contained"
                  onPress={handleSave}
                  loading={isSaving}
                  disabled={isSaving}
                  style={styles.saveButton}
                  contentStyle={styles.saveButtonContent}
                >
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </Button>
              )}
            </Card.Content>
          </Card>

          {/* Logout Button */}
          <Button
            mode="outlined"
            onPress={handleLogout}
            style={styles.logoutButton}
            textColor="#c62828"
          >
            Logout
          </Button>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: '#6200ee',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  headerSpacer: {
    width: 48, // Match IconButton width for centering
  },
  scrollContent: {
    flexGrow: 1,
    padding: 20,
  },
  card: {
    elevation: 4,
    borderRadius: 12,
    marginBottom: 20,
  },
  section: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    marginBottom: 4,
  },
  helperText: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  saveButton: {
    marginTop: 12,
  },
  saveButtonContent: {
    paddingVertical: 6,
  },
  logoutButton: {
    borderColor: '#c62828',
    marginTop: 12,
  },
});
