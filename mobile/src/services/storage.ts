/**
 * Storage Service
 *
 * Two-tier storage strategy:
 * - SecureStore (expo-secure-store): JWT tokens and sensitive data (~2KB limit, hardware-encrypted)
 * - AsyncStorage: Cached data and non-sensitive preferences (no size limit, faster)
 *
 * Implemented in Task #38
 */

import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User, Group } from '../types';

// ═════════════════════════════════════════════════════════════════════════════
// SECURE STORE KEYS (Sensitive Data - Hardware Encrypted)
// ═════════════════════════════════════════════════════════════════════════════

const JWT_TOKEN_KEY = 'jwt_token';
const USER_DATA_KEY = 'user_data';

// ═════════════════════════════════════════════════════════════════════════════
// ASYNC STORAGE KEYS (Non-Sensitive Data - Faster, Larger Storage)
// ═════════════════════════════════════════════════════════════════════════════

const CACHED_GROUPS_KEY = '@afterthetone:cached_groups';
const LAST_VIEWED_GROUP_KEY = '@afterthetone:last_viewed_group';
const USER_PREFERENCES_KEY = '@afterthetone:user_preferences';

// ═════════════════════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═════════════════════════════════════════════════════════════════════════════

export interface UserPreferences {
  /** Last viewed group ID for quick navigation */
  lastViewedGroupId?: string;

  /** User's preferred app settings (future: theme, notifications, etc.) */
  enableNotifications?: boolean;

  /** Timestamp of last cache update */
  lastCacheUpdate?: string;
}

// ═════════════════════════════════════════════════════════════════════════════
// STORAGE SERVICE
// ═════════════════════════════════════════════════════════════════════════════

export const storage = {
  // ───────────────────────────────────────────────────────────────────────────
  // SECURE STORE - JWT TOKEN
  // ───────────────────────────────────────────────────────────────────────────

  /**
   * Save JWT token securely (hardware-encrypted)
   * @param token - JWT token from backend (7-day expiration)
   */
  saveToken: async (token: string): Promise<void> => {
    await SecureStore.setItemAsync(JWT_TOKEN_KEY, token);
  },

  /**
   * Load JWT token from secure storage
   * @returns JWT token or null if not found
   */
  loadToken: async (): Promise<string | null> => {
    return await SecureStore.getItemAsync(JWT_TOKEN_KEY);
  },

  /**
   * Delete JWT token (called on logout or 401 errors)
   */
  deleteToken: async (): Promise<void> => {
    await SecureStore.deleteItemAsync(JWT_TOKEN_KEY);
  },

  // ───────────────────────────────────────────────────────────────────────────
  // SECURE STORE - USER DATA
  // ───────────────────────────────────────────────────────────────────────────

  /**
   * Save user data securely (hardware-encrypted)
   * @param user - User object from backend
   */
  saveUserData: async (user: User): Promise<void> => {
    const userData = JSON.stringify(user);
    await SecureStore.setItemAsync(USER_DATA_KEY, userData);
  },

  /**
   * Load user data from secure storage
   * @returns User object or null if not found
   */
  loadUserData: async (): Promise<User | null> => {
    const userData = await SecureStore.getItemAsync(USER_DATA_KEY);
    if (!userData) return null;

    try {
      return JSON.parse(userData) as User;
    } catch (error) {
      console.error('Failed to parse user data:', error);
      return null;
    }
  },

  /**
   * Delete user data (called on logout)
   */
  deleteUserData: async (): Promise<void> => {
    await SecureStore.deleteItemAsync(USER_DATA_KEY);
  },

  // ───────────────────────────────────────────────────────────────────────────
  // ASYNC STORAGE - CACHED GROUPS (Non-Sensitive)
  // ───────────────────────────────────────────────────────────────────────────

  /**
   * Cache group list for offline access and faster loading
   * @param groups - Array of groups from GET /groups endpoint
   */
  saveCachedGroups: async (groups: Group[]): Promise<void> => {
    try {
      const groupsData = JSON.stringify(groups);
      await AsyncStorage.setItem(CACHED_GROUPS_KEY, groupsData);
    } catch (error) {
      console.error('Failed to cache groups:', error);
    }
  },

  /**
   * Load cached group list
   * @returns Array of groups or null if cache miss
   */
  loadCachedGroups: async (): Promise<Group[] | null> => {
    try {
      const groupsData = await AsyncStorage.getItem(CACHED_GROUPS_KEY);
      if (!groupsData) return null;
      return JSON.parse(groupsData) as Group[];
    } catch (error) {
      console.error('Failed to load cached groups:', error);
      return null;
    }
  },

  /**
   * Clear cached groups (called on logout or cache invalidation)
   */
  clearCachedGroups: async (): Promise<void> => {
    try {
      await AsyncStorage.removeItem(CACHED_GROUPS_KEY);
    } catch (error) {
      console.error('Failed to clear cached groups:', error);
    }
  },

  // ───────────────────────────────────────────────────────────────────────────
  // ASYNC STORAGE - USER PREFERENCES (Non-Sensitive)
  // ───────────────────────────────────────────────────────────────────────────

  /**
   * Save user preferences (app settings, last viewed group, etc.)
   * @param preferences - UserPreferences object
   */
  savePreferences: async (preferences: UserPreferences): Promise<void> => {
    try {
      const preferencesData = JSON.stringify(preferences);
      await AsyncStorage.setItem(USER_PREFERENCES_KEY, preferencesData);
    } catch (error) {
      console.error('Failed to save preferences:', error);
    }
  },

  /**
   * Load user preferences
   * @returns UserPreferences object or default values if not found
   */
  loadPreferences: async (): Promise<UserPreferences> => {
    try {
      const preferencesData = await AsyncStorage.getItem(USER_PREFERENCES_KEY);
      if (!preferencesData) {
        return { enableNotifications: true }; // Default preferences
      }
      return JSON.parse(preferencesData) as UserPreferences;
    } catch (error) {
      console.error('Failed to load preferences:', error);
      return { enableNotifications: true };
    }
  },

  /**
   * Update last viewed group ID for quick navigation
   * @param groupId - Group ID to save
   */
  saveLastViewedGroup: async (groupId: string): Promise<void> => {
    try {
      const preferences = await storage.loadPreferences();
      preferences.lastViewedGroupId = groupId;
      await storage.savePreferences(preferences);
    } catch (error) {
      console.error('Failed to save last viewed group:', error);
    }
  },

  /**
   * Clear all user preferences (called on logout)
   */
  clearPreferences: async (): Promise<void> => {
    try {
      await AsyncStorage.removeItem(USER_PREFERENCES_KEY);
    } catch (error) {
      console.error('Failed to clear preferences:', error);
    }
  },

  // ───────────────────────────────────────────────────────────────────────────
  // UTILITY - CLEAR ALL DATA
  // ───────────────────────────────────────────────────────────────────────────

  /**
   * Clear all stored data (SecureStore + AsyncStorage)
   * Called on logout to ensure clean state
   */
  clearAll: async (): Promise<void> => {
    await Promise.all([
      storage.deleteToken(),
      storage.deleteUserData(),
      storage.clearCachedGroups(),
      storage.clearPreferences(),
    ]);
  },
};
