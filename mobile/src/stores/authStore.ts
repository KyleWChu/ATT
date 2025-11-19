/**
 * Auth Store (Zustand)
 *
 * Global state management for authentication with persistence.
 *
 * Features:
 * - Loads stored auth state on app start
 * - Persists auth state to SecureStore on login
 * - Clears all data on logout (SecureStore + AsyncStorage)
 * - Handles 401 errors by auto-logging out
 * - Loading states for async operations
 *
 * Implemented in Task #41
 */

import { create } from 'zustand';
import { User } from '../types';
import { storage } from '../services/storage';
import { authService } from '../services/auth';

// ═════════════════════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═════════════════════════════════════════════════════════════════════════════

interface AuthState {
  // ─────────────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────────────

  /** Current authenticated user (null if not logged in) */
  user: User | null;

  /** JWT token from backend (null if not logged in) */
  token: string | null;

  /** Quick check if user is authenticated */
  isAuthenticated: boolean;

  /** Loading state for async operations (login, logout, load) */
  isLoading: boolean;

  /** Error message from last failed operation (null if no error) */
  error: string | null;

  // ─────────────────────────────────────────────────────────────────────────
  // ACTIONS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Load stored authentication state from SecureStore
   * Call this on app startup to restore user session
   * @returns true if auth state was restored, false otherwise
   */
  loadStoredAuth: () => Promise<boolean>;

  /**
   * Login user after successful authentication
   * Saves user and token to SecureStore and updates state
   * @param user - User object from backend
   * @param token - JWT token from backend
   */
  login: (user: User, token: string) => Promise<void>;

  /**
   * Logout user and clear all stored data
   * Clears SecureStore, AsyncStorage, Firebase session, and resets state
   */
  logout: () => Promise<void>;

  /**
   * Clear error message
   */
  clearError: () => void;

  /**
   * Update user's display name
   * Saves to local storage only (not synced with backend)
   * @param displayName - New display name (can be empty string)
   */
  updateDisplayName: (displayName: string) => Promise<void>;

  /**
   * Handle 401 Unauthorized errors by auto-logging out
   * Called by API interceptor when token is expired/invalid
   */
  handleUnauthorized: () => Promise<void>;
}

// ═════════════════════════════════════════════════════════════════════════════
// AUTH STORE
// ═════════════════════════════════════════════════════════════════════════════

export const useAuthStore = create<AuthState>((set, get) => ({
  // ─────────────────────────────────────────────────────────────────────────
  // INITIAL STATE
  // ─────────────────────────────────────────────────────────────────────────

  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,

  // ─────────────────────────────────────────────────────────────────────────
  // ACTIONS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Load stored authentication state from SecureStore
   *
   * Called on app startup to restore user session.
   * If token and user are found, updates state to authenticated.
   */
  loadStoredAuth: async (): Promise<boolean> => {
    set({ isLoading: true, error: null });

    try {
      console.log('[Auth Store] Loading stored auth state...');

      // Load token and user from SecureStore in parallel
      const [token, user] = await Promise.all([
        storage.loadToken(),
        storage.loadUserData(),
      ]);

      // Check if both token and user exist
      if (token && user) {
        console.log('[Auth Store] Auth state restored for user:', user.userID);
        set({
          user,
          token,
          isAuthenticated: true,
          isLoading: false,
        });
        return true;
      } else {
        console.log('[Auth Store] No stored auth state found');
        set({ isLoading: false });
        return false;
      }
    } catch (error: any) {
      console.error('[Auth Store] Failed to load stored auth:', error);
      set({
        error: 'Failed to restore session',
        isLoading: false,
      });
      return false;
    }
  },

  /**
   * Login user after successful authentication
   *
   * Saves user and token to SecureStore, then updates state.
   * Call this after authService.verifyCode() succeeds.
   */
  login: async (user: User, token: string): Promise<void> => {
    set({ isLoading: true, error: null });

    try {
      console.log('[Auth Store] Logging in user:', user.userID);

      // Save to SecureStore in parallel
      await Promise.all([
        storage.saveToken(token),
        storage.saveUserData(user),
      ]);

      // Update state
      set({
        user,
        token,
        isAuthenticated: true,
        isLoading: false,
      });

      console.log('[Auth Store] Login successful');
    } catch (error: any) {
      console.error('[Auth Store] Failed to save auth state:', error);
      set({
        error: 'Failed to save login session',
        isLoading: false,
      });
      throw error;
    }
  },

  /**
   * Logout user and clear all stored data
   *
   * Clears:
   * - SecureStore (JWT token, user data)
   * - AsyncStorage (cached groups, preferences)
   * - Firebase session
   * - Auth store state
   */
  logout: async (): Promise<void> => {
    set({ isLoading: true, error: null });

    try {
      console.log('[Auth Store] Logging out user...');

      // Clear all storage and Firebase session in parallel
      await Promise.all([
        storage.clearAll(), // Clears SecureStore + AsyncStorage
        authService.signOut(), // Sign out from Firebase
      ]);

      // Reset state
      set({
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
      });

      console.log('[Auth Store] Logout successful');
    } catch (error: any) {
      console.error('[Auth Store] Logout failed:', error);
      // Still reset state even if storage clear fails
      set({
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
        error: 'Logout completed with errors',
      });
    }
  },

  /**
   * Clear error message
   */
  clearError: (): void => {
    set({ error: null });
  },

  /**
   * Update user's display name
   *
   * Updates local user data and persists to storage.
   * Note: This is client-side only and not synced with backend.
   */
  updateDisplayName: async (displayName: string): Promise<void> => {
    const { user } = get();
    if (!user) {
      console.error('[Auth Store] Cannot update display name: no user logged in');
      return;
    }

    try {
      console.log('[Auth Store] Updating display name:', displayName);

      // Update user object
      const updatedUser = { ...user, displayName };

      // Save to storage
      await storage.saveUserData(updatedUser);

      // Update state
      set({ user: updatedUser });

      console.log('[Auth Store] Display name updated successfully');
    } catch (error: any) {
      console.error('[Auth Store] Failed to update display name:', error);
      throw error;
    }
  },

  /**
   * Handle 401 Unauthorized errors by auto-logging out
   *
   * Called by API interceptor when backend returns 401.
   * Indicates token is expired or invalid.
   */
  handleUnauthorized: async (): Promise<void> => {
    console.warn('[Auth Store] Unauthorized - logging out');
    await get().logout();
  },
}));
