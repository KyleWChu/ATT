/**
 * HomeScreen - Placeholder Home Screen
 *
 * Temporary screen for post-authentication navigation (Task #43).
 * This will be replaced by GroupListScreen in Task #46.
 *
 * Features:
 * - Display authenticated user info
 * - Logout button
 * - Placeholder message for future screens
 *
 * TODO: Task #46 will replace this with GroupListScreen
 */

import React from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import {
  Card,
  Title,
  Paragraph,
  Button,
  Text,
  Divider,
} from 'react-native-paper';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useAuthStore } from '../stores/authStore';

// ═════════════════════════════════════════════════════════════════════════════
// HOME SCREEN COMPONENT
// ═════════════════════════════════════════════════════════════════════════════

export default function HomeScreen() {
  // ─────────────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────────────

  const { user, logout, isLoading } = useAuthStore();

  // ─────────────────────────────────────────────────────────────────────────
  // HANDLERS
  // ─────────────────────────────────────────────────────────────────────────

  const handleLogout = async () => {
    try {
      await logout();
      console.log('[HomeScreen] User logged out successfully');
    } catch (error) {
      console.error('[HomeScreen] Logout failed:', error);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Welcome Card */}
      <Card style={styles.card}>
        <Card.Content>
          <View style={styles.titleContainer}>
            <Title style={styles.title}>Welcome!</Title>
            <MaterialCommunityIcons name="party-popper" size={24} color="#6200ee" style={styles.titleIcon} />
          </View>
          <Paragraph style={styles.subtitle}>
            You are successfully logged in.
          </Paragraph>

          <Divider style={styles.divider} />

          {/* User Info */}
          {user && (
            <View style={styles.userInfo}>
              <Text style={styles.label}>Phone Number:</Text>
              <Text style={styles.value}>{user.phoneNumber}</Text>

              <Text style={styles.label}>User ID:</Text>
              <Text style={styles.valueSmall}>{user.userID}</Text>
            </View>
          )}

          <Divider style={styles.divider} />

          {/* Logout Button */}
          <Button
            mode="contained"
            onPress={handleLogout}
            loading={isLoading}
            disabled={isLoading}
            style={styles.button}
            icon="logout"
          >
            Logout
          </Button>
        </Card.Content>
      </Card>

      {/* Info Card */}
      <Card style={styles.infoCard}>
        <Card.Content>
          <View style={styles.infoTitleContainer}>
            <MaterialCommunityIcons name="note-text" size={20} color="#333" style={styles.infoTitleIcon} />
            <Title style={styles.infoTitle}>Placeholder Screen</Title>
          </View>
          <Paragraph style={styles.infoParagraph}>
            This is a temporary home screen created for Task #43.
          </Paragraph>
          <Paragraph style={styles.infoParagraph}>
            <Text style={styles.bold}>Next Steps:</Text>
          </Paragraph>
          <Text style={styles.nextSteps}>
            • Task #44: Setup React Navigation{'\n'}
            • Task #45: Create group store{'\n'}
            • Task #46: Create GroupListScreen (will replace this screen){'\n'}
            • Task #47: Create CreateGroupScreen{'\n'}
            • Task #48: Create GroupChatScreen
          </Text>
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// STYLES
// ═════════════════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  content: {
    padding: 20,
  },
  card: {
    elevation: 4,
    borderRadius: 12,
    marginBottom: 16,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  titleIcon: {
    marginLeft: 8,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#666',
    marginBottom: 16,
  },
  divider: {
    marginVertical: 16,
  },
  userInfo: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    marginBottom: 4,
  },
  value: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  valueSmall: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#333',
  },
  button: {
    marginTop: 8,
  },
  infoCard: {
    elevation: 2,
    borderRadius: 12,
    backgroundColor: '#fff9e6',
  },
  infoTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 0,
  },
  infoTitleIcon: {
    marginRight: 8,
  },
  infoParagraph: {
    fontSize: 14,
    marginBottom: 8,
    lineHeight: 20,
  },
  bold: {
    fontWeight: 'bold',
  },
  nextSteps: {
    fontSize: 13,
    lineHeight: 22,
    color: '#555',
    marginTop: 8,
  },
});
