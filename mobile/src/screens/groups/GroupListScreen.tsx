/**
 * GroupListScreen - Display User's Groups
 *
 * Task #46: Create GroupListScreen (1.5 hours)
 *
 * Features:
 * - Display groups in FlatList with group name, member count, unheard badge
 * - Pull-to-refresh to reload groups
 * - FAB (Floating Action Button) to create new group
 * - Navigate to GroupChatScreen on group tap
 * - Empty state when user has no groups
 * - Loading states and error handling
 *
 * Dependencies:
 * - Group store (Task #45)
 * - React Navigation
 */

import React, { useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Text,
  Badge,
  ActivityIndicator,
  FAB,
  Divider,
  IconButton,
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useGroupStore } from '../../stores/groupStore';
import { useAuthStore } from '../../stores/authStore';
import { Group } from '../../types';
import type { MainStackParamList } from '../../navigation/AppNavigator';

type GroupListNavigationProp = StackNavigationProp<MainStackParamList, 'GroupList'>;

// ═════════════════════════════════════════════════════════════════════════════
// GROUP LIST SCREEN COMPONENT
// ═════════════════════════════════════════════════════════════════════════════

export default function GroupListScreen() {
  // ─────────────────────────────────────────────────────────────────────────
  // NAVIGATION
  // ─────────────────────────────────────────────────────────────────────────

  const navigation = useNavigation<GroupListNavigationProp>();

  // ─────────────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────────────

  const { groups, isLoading, error, fetchGroups, setCurrentGroup } = useGroupStore();
  const { user } = useAuthStore();

  // ─────────────────────────────────────────────────────────────────────────
  // EFFECTS
  // ─────────────────────────────────────────────────────────────────────────

  // Fetch groups on mount
  useEffect(() => {
    console.log('[GroupListScreen] Mounting, fetching groups...');
    fetchGroups();
  }, []);

  // ─────────────────────────────────────────────────────────────────────────
  // HANDLERS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Handle pull-to-refresh
   */
  const handleRefresh = useCallback(async () => {
    console.log('[GroupListScreen] Refreshing groups...');
    await fetchGroups();
  }, [fetchGroups]);

  /**
   * Handle group item press - Navigate to GroupChatScreen
   */
  const handleGroupPress = useCallback((group: Group) => {
    console.log('[GroupListScreen] Group pressed:', group.groupID);
    setCurrentGroup(group);
    navigation.navigate('GroupChat', { groupId: group.groupID });
  }, [setCurrentGroup, navigation]);

  /**
   * Handle FAB press - Navigate to CreateGroupScreen
   */
  const handleCreateGroup = useCallback(() => {
    console.log('[GroupListScreen] Create group pressed');
    navigation.navigate('CreateGroup');
  }, [navigation]);

  /**
   * Handle profile button press - Navigate to ProfileScreen
   */
  const handleProfile = useCallback(() => {
    console.log('[GroupListScreen] Profile pressed');
    navigation.navigate('Profile');
  }, [navigation]);

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER HELPERS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Render single group item
   */
  const renderGroupItem = useCallback(({ item: group }: { item: Group }) => {
    const memberCount = group.members.length;
    const unheardCount = group.unheardCount || 0;

    return (
      <>
        <TouchableOpacity
          style={styles.groupItem}
          onPress={() => handleGroupPress(group)}
          activeOpacity={0.7}
        >
          <View style={styles.groupItemContent}>
            {/* Group Name and Member Count */}
            <View style={styles.groupItemLeft}>
              <Text style={styles.groupName} numberOfLines={1}>
                {group.name}
              </Text>
              <Text style={styles.memberCount}>
                {memberCount} {memberCount === 1 ? 'member' : 'members'}
              </Text>
            </View>

            {/* Unheard Badge */}
            {unheardCount > 0 && (
              <View style={styles.groupItemRight}>
                <Badge size={24} style={styles.unheardBadge}>
                  {unheardCount}
                </Badge>
              </View>
            )}
          </View>
        </TouchableOpacity>
        <Divider />
      </>
    );
  }, [handleGroupPress]);

  /**
   * Render empty state
   */
  const renderEmptyState = useCallback(() => {
    // Don't show empty state while loading
    if (isLoading && groups.length === 0) {
      return null;
    }

    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyStateTitle}>No groups yet</Text>
        <Text style={styles.emptyStateText}>
          Create your first group to start sending voice messages!
        </Text>
      </View>
    );
  }, [isLoading, groups.length]);

  /**
   * Render error state
   */
  const renderError = useCallback(() => {
    if (!error) return null;

    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }, [error]);

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView testID="home-screen" style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Groups</Text>
        <IconButton
          icon="account-circle"
          size={28}
          iconColor="#ffffff"
          onPress={handleProfile}
          style={styles.profileButton}
        />
      </View>

      {/* Error Display */}
      {renderError()}

      {/* Groups List */}
      <FlatList
        testID="group-list-flatlist"
        data={groups}
        renderItem={renderGroupItem}
        keyExtractor={(group) => group.groupID}
        contentContainerStyle={[
          styles.listContent,
          groups.length === 0 && styles.listContentEmpty,
        ]}
        ListEmptyComponent={renderEmptyState}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={handleRefresh}
            colors={['#6200ee']} // Android
            tintColor="#6200ee" // iOS
          />
        }
        // Add bottom padding so FAB doesn't overlap last item
        ListFooterComponent={<View style={styles.listFooter} />}
      />

      {/* Floating Action Button - Create Group */}
      <FAB
        testID="create-group-button"
        icon="plus"
        label="New Group"
        style={styles.fab}
        onPress={handleCreateGroup}
      />
    </SafeAreaView>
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

  // ───────────────────────────────────────────────────────────────────────
  // HEADER
  // ───────────────────────────────────────────────────────────────────────

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#6200ee',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  profileButton: {
    margin: 0,
  },

  // ───────────────────────────────────────────────────────────────────────
  // ERROR
  // ───────────────────────────────────────────────────────────────────────

  errorContainer: {
    backgroundColor: '#ffebee',
    padding: 12,
    marginHorizontal: 16,
    marginTop: 12,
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
  // LIST
  // ───────────────────────────────────────────────────────────────────────

  listContent: {
    flexGrow: 1,
  },
  listContentEmpty: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  listFooter: {
    height: 80, // Space for FAB
  },

  // ───────────────────────────────────────────────────────────────────────
  // GROUP ITEM
  // ───────────────────────────────────────────────────────────────────────

  groupItem: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  groupItemContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  groupItemLeft: {
    flex: 1,
    marginRight: 12,
  },
  groupName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  memberCount: {
    fontSize: 14,
    color: '#666',
  },
  groupItemRight: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  unheardBadge: {
    backgroundColor: '#6200ee',
  },

  // ───────────────────────────────────────────────────────────────────────
  // EMPTY STATE
  // ───────────────────────────────────────────────────────────────────────

  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingBottom: 100, // Account for FAB
  },
  emptyStateTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
    textAlign: 'center',
  },
  emptyStateText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
  },

  // ───────────────────────────────────────────────────────────────────────
  // FAB
  // ───────────────────────────────────────────────────────────────────────

  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    backgroundColor: '#6200ee',
  },
});
