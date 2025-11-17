/**
 * Storage Service
 *
 * Secure storage for JWT tokens and other sensitive data using expo-secure-store.
 *
 * TODO: Implement in Task #38
 */

import * as SecureStore from 'expo-secure-store';

const JWT_TOKEN_KEY = 'jwt_token';
const USER_DATA_KEY = 'user_data';

export const storage = {
  // Save JWT token securely
  saveToken: async (token: string): Promise<void> => {
    await SecureStore.setItemAsync(JWT_TOKEN_KEY, token);
  },

  // Load JWT token
  loadToken: async (): Promise<string | null> => {
    return await SecureStore.getItemAsync(JWT_TOKEN_KEY);
  },

  // Delete JWT token (on logout)
  deleteToken: async (): Promise<void> => {
    await SecureStore.deleteItemAsync(JWT_TOKEN_KEY);
  },

  // Save user data
  saveUserData: async (userData: string): Promise<void> => {
    await SecureStore.setItemAsync(USER_DATA_KEY, userData);
  },

  // Load user data
  loadUserData: async (): Promise<string | null> => {
    return await SecureStore.getItemAsync(USER_DATA_KEY);
  },
};
