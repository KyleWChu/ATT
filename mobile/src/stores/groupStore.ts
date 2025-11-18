/**
 * Group Store (Zustand)
 *
 * Global state management for groups with persistence.
 *
 * Features:
 * - Fetches and caches user's groups
 * - Creates new groups
 * - Manages currently selected group
 * - Loading states for async operations
 * - Error handling
 *
 * Implemented in Task #45
 */

import { create } from 'zustand';
import { Group } from '../types';
import { api } from '../services/api';

// ═════════════════════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═════════════════════════════════════════════════════════════════════════════

interface GroupState {
  // ─────────────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────────────

  /** List of groups where user is a member */
  groups: Group[];

  /** Currently selected group (for navigation to chat screen) */
  currentGroup: Group | null;

  /** Loading state for async operations */
  isLoading: boolean;

  /** Error message from last failed operation (null if no error) */
  error: string | null;

  // ─────────────────────────────────────────────────────────────────────────
  // ACTIONS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Fetch all groups for authenticated user
   * Calls GET /groups and updates groups array
   * @returns true if successful, false otherwise
   */
  fetchGroups: () => Promise<boolean>;

  /**
   * Create a new group
   * Calls POST /groups and adds to groups array
   * @param name - Group name
   * @param memberPhoneNumbers - Array of member phone numbers (E.164 format)
   * @returns Created group or null if failed
   */
  createGroup: (name: string, memberPhoneNumbers: string[]) => Promise<Group | null>;

  /**
   * Set currently selected group
   * Used when navigating to GroupChatScreen
   * @param group - Group to select (or null to clear)
   */
  setCurrentGroup: (group: Group | null) => void;

  /**
   * Clear error message
   */
  clearError: () => void;

  /**
   * Clear all group data (called on logout)
   */
  clearGroups: () => void;
}

// ═════════════════════════════════════════════════════════════════════════════
// GROUP STORE
// ═════════════════════════════════════════════════════════════════════════════

export const useGroupStore = create<GroupState>((set, get) => ({
  // ─────────────────────────────────────────────────────────────────────────
  // INITIAL STATE
  // ─────────────────────────────────────────────────────────────────────────

  groups: [],
  currentGroup: null,
  isLoading: false,
  error: null,

  // ─────────────────────────────────────────────────────────────────────────
  // ACTIONS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Fetch all groups for authenticated user
   *
   * Called on:
   * - App startup (after auth)
   * - Pull-to-refresh on GroupListScreen
   * - After creating a new group
   */
  fetchGroups: async (): Promise<boolean> => {
    set({ isLoading: true, error: null });

    try {
      console.log('[Group Store] Fetching groups...');

      const response = await api.groups.listGroups();

      console.log('[Group Store] Groups fetched:', response.groups.length);

      set({
        groups: response.groups,
        isLoading: false,
      });

      return true;
    } catch (error: any) {
      console.error('[Group Store] Failed to fetch groups:', error);

      set({
        error: error.message || 'Failed to load groups',
        isLoading: false,
      });

      return false;
    }
  },

  /**
   * Create a new group
   *
   * Called from CreateGroupScreen after user submits form.
   * On success, adds group to local state and navigates back.
   */
  createGroup: async (
    name: string,
    memberPhoneNumbers: string[]
  ): Promise<Group | null> => {
    set({ isLoading: true, error: null });

    try {
      console.log('[Group Store] Creating group:', { name, memberCount: memberPhoneNumbers.length });

      const createdGroup = await api.groups.createGroup(name, memberPhoneNumbers);

      console.log('[Group Store] Group created:', createdGroup.groupID);

      // Add to local groups array (with unheardCount: 0 since it's new)
      const newGroup: Group = {
        ...createdGroup,
        unheardCount: 0, // New group has no messages yet
      };

      set((state) => ({
        groups: [newGroup, ...state.groups], // Add to start (newest first)
        isLoading: false,
      }));

      return newGroup;
    } catch (error: any) {
      console.error('[Group Store] Failed to create group:', error);

      // Extract user-friendly error message
      let errorMessage = 'Failed to create group';

      if (error.message) {
        errorMessage = error.message;
      }

      // Handle unregistered phone numbers error
      if (error.unregisteredPhoneNumbers && error.unregisteredPhoneNumbers.length > 0) {
        errorMessage = `The following phone numbers are not registered: ${error.unregisteredPhoneNumbers.join(', ')}. Ask them to sign up first.`;
      }

      set({
        error: errorMessage,
        isLoading: false,
      });

      return null;
    }
  },

  /**
   * Set currently selected group
   *
   * Called when user taps on a group in GroupListScreen.
   * The selected group is used by GroupChatScreen.
   */
  setCurrentGroup: (group: Group | null): void => {
    console.log('[Group Store] Setting current group:', group?.groupID || 'null');
    set({ currentGroup: group });
  },

  /**
   * Clear error message
   */
  clearError: (): void => {
    set({ error: null });
  },

  /**
   * Clear all group data
   *
   * Called when user logs out.
   * Resets store to initial state.
   */
  clearGroups: (): void => {
    console.log('[Group Store] Clearing all groups');
    set({
      groups: [],
      currentGroup: null,
      isLoading: false,
      error: null,
    });
  },
}));
