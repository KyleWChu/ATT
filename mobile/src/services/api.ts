/**
 * API Client Service
 *
 * Axios-based API client for communicating with the backend.
 * Handles authentication, error handling, and retry logic.
 *
 * Features:
 * - Automatic JWT token attachment via request interceptor
 * - Error parsing and retry logic for network failures
 * - Comprehensive API methods for all backend endpoints
 *
 * Implemented in Task #39
 */

import axios, { AxiosError, AxiosInstance } from 'axios';
import * as FileSystem from 'expo-file-system/legacy';
import { config } from '../config/env';
import { storage } from './storage';
import type {
  // Auth
  AuthRequest,
  AuthResponse,
  // Groups
  CreateGroupRequest,
  CreateGroupResponse,
  GroupListResponse,
  GroupDetailResponse,
  UpdateMembersRequest,
  UpdateMembersResponse,
  LeaveGroupResponse,
  // Messages
  UploadUrlRequest,
  UploadUrlResponse,
  CreateMessageRequest,
  CreateMessageResponse,
  MessagesListResponse,
  PlayAllResponse,
  MarkPlayedResponse,
  // Notifications
  RegisterDeviceRequest,
  RegisterDeviceResponse,
  // Common
  ErrorResponse,
} from '../types/api';
import type { ITranscript } from '../types/VoiceMessage';

// ═════════════════════════════════════════════════════════════════════════════
// AXIOS INSTANCE CONFIGURATION
// ═════════════════════════════════════════════════════════════════════════════

const apiClient: AxiosInstance = axios.create({
  baseURL: config.apiBaseUrl,
  timeout: 15000, // 15 second timeout
  headers: {
    'Content-Type': 'application/json',
  },
});

// ═════════════════════════════════════════════════════════════════════════════
// UNAUTHORIZED HANDLER (Registered by App.tsx on startup)
// ═════════════════════════════════════════════════════════════════════════════

let unauthorizedHandler: (() => void) | null = null;

/**
 * Register a callback to handle 401 Unauthorized errors
 * Call this from App.tsx on startup to connect auth store logout
 *
 * @example
 * // In App.tsx
 * import { registerUnauthorizedHandler } from './services/api';
 * import { useAuthStore } from './stores/authStore';
 *
 * useEffect(() => {
 *   registerUnauthorizedHandler(() => {
 *     useAuthStore.getState().handleUnauthorized();
 *   });
 * }, []);
 */
export const registerUnauthorizedHandler = (handler: () => void): void => {
  unauthorizedHandler = handler;
};

// ═════════════════════════════════════════════════════════════════════════════
// REQUEST INTERCEPTOR - Auto-attach JWT token
// ═════════════════════════════════════════════════════════════════════════════

apiClient.interceptors.request.use(
  async (config) => {
    // Load JWT token from secure storage
    const token = await storage.loadToken();

    // Attach token to Authorization header if available
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Log request in development mode
    if (__DEV__) {
      console.log(`[API Request] ${config.method?.toUpperCase()} ${config.url}`);
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// ═════════════════════════════════════════════════════════════════════════════
// RESPONSE INTERCEPTOR - Error handling and logging
// ═════════════════════════════════════════════════════════════════════════════

apiClient.interceptors.response.use(
  (response) => {
    // Log successful responses in development mode
    if (__DEV__) {
      console.log(`[API Response] ${response.config.method?.toUpperCase()} ${response.config.url} - ${response.status}`);
    }
    return response;
  },
  (error: AxiosError<ErrorResponse>) => {
    // Log errors in development mode
    if (__DEV__) {
      console.error('[API Error]', error.response?.data || error.message);
    }

    // Handle specific error cases
    if (error.response) {
      // Backend returned an error response
      const errorData = error.response.data;
      const status = error.response.status;

      // 401 Unauthorized - Token expired or invalid
      if (status === 401) {
        console.warn('Authentication failed - token may be expired');
        // Trigger logout via registered handler (if set)
        if (unauthorizedHandler) {
          unauthorizedHandler();
        }
      }

      // Return structured error
      return Promise.reject({
        message: errorData?.message || 'An error occurred',
        error: errorData?.error || 'UnknownError',
        status,
        originalError: error,
      });
    } else if (error.request) {
      // Network error - no response received
      return Promise.reject({
        message: 'Network error - please check your connection',
        error: 'NetworkError',
        status: 0,
        originalError: error,
      });
    } else {
      // Something else went wrong
      return Promise.reject({
        message: error.message || 'An unexpected error occurred',
        error: 'UnknownError',
        status: 0,
        originalError: error,
      });
    }
  }
);

// ═════════════════════════════════════════════════════════════════════════════
// UTILITY - RETRY LOGIC FOR NETWORK FAILURES
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Retry a request with exponential backoff
 * Only retries on network failures (not 4xx/5xx errors from backend)
 */
async function retryRequest<T>(
  requestFn: () => Promise<T>,
  maxRetries: number = 2,
  initialDelay: number = 1000
): Promise<T> {
  let lastError: any;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await requestFn();
    } catch (error: any) {
      lastError = error;

      // Only retry on network errors, not backend errors
      if (error.error !== 'NetworkError' || attempt === maxRetries) {
        throw error;
      }

      // Exponential backoff: 1s, 2s, 4s
      const delay = initialDelay * Math.pow(2, attempt);
      console.log(`[API Retry] Attempt ${attempt + 1}/${maxRetries} failed, retrying in ${delay}ms...`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

// ═════════════════════════════════════════════════════════════════════════════
// API METHODS - AUTHENTICATION
// ═════════════════════════════════════════════════════════════════════════════

export const authApi = {
  /**
   * POST /auth - Exchange Firebase ID token for JWT
   * @param firebaseToken - Firebase ID token from Firebase Auth
   * @returns JWT token and user data
   */
  authenticate: async (firebaseToken: string): Promise<AuthResponse> => {
    const response = await retryRequest(async () => {
      return await apiClient.post<AuthResponse>('/auth', {
        firebaseToken,
      } as AuthRequest);
    });
    return response.data;
  },

  /**
   * POST /auth - Authenticate with test token (development only)
   * Bypasses Firebase authentication by sending test token in Authorization header
   * Backend must be in development/test mode to accept test tokens
   * @param testToken - Test token (e.g., 'test-user-1', 'test-user-2')
   * @returns JWT token and user data
   */
  authenticateWithTestToken: async (testToken: string): Promise<AuthResponse> => {
    const response = await retryRequest(async () => {
      return await apiClient.post<AuthResponse>(
        '/auth',
        {}, // Empty body
        {
          headers: {
            Authorization: testToken, // Send test token in header
          },
        }
      );
    });
    return response.data;
  },
};

// ═════════════════════════════════════════════════════════════════════════════
// API METHODS - GROUPS
// ═════════════════════════════════════════════════════════════════════════════

export const groupsApi = {
  /**
   * GET /groups - List all groups for authenticated user
   * @returns Array of groups where user is a member
   */
  listGroups: async (): Promise<GroupListResponse> => {
    const response = await retryRequest(async () => {
      return await apiClient.get<GroupListResponse>('/groups');
    });
    return response.data;
  },

  /**
   * POST /groups - Create new group
   * @param name - Group name
   * @param memberPhoneNumbers - Array of member phone numbers (E.164 format)
   * @returns Created group with populated members
   */
  createGroup: async (
    name: string,
    memberPhoneNumbers: string[]
  ): Promise<CreateGroupResponse> => {
    const response = await retryRequest(async () => {
      return await apiClient.post<CreateGroupResponse>('/groups', {
        name,
        memberPhoneNumbers,
      } as CreateGroupRequest);
    });
    return response.data;
  },

  /**
   * GET /groups/:id - Get single group details
   * @param groupId - Group ID
   * @returns Group details with populated members
   */
  getGroup: async (groupId: string): Promise<GroupDetailResponse> => {
    const response = await retryRequest(async () => {
      return await apiClient.get<GroupDetailResponse>(`/groups/${groupId}`);
    });
    return response.data;
  },

  /**
   * PUT /groups/:id/members - Add or remove members
   * @param groupId - Group ID
   * @param action - 'add' or 'remove'
   * @param phoneNumbers - Array of phone numbers to add/remove
   * @returns Updated group with new member list
   */
  updateMembers: async (
    groupId: string,
    action: 'add' | 'remove',
    phoneNumbers: string[]
  ): Promise<UpdateMembersResponse> => {
    const response = await retryRequest(async () => {
      return await apiClient.put<UpdateMembersResponse>(`/groups/${groupId}/members`, {
        action,
        phoneNumbers,
      } as UpdateMembersRequest);
    });
    return response.data;
  },

  /**
   * DELETE /groups/:id/members/:userId - Leave group
   * @param groupId - Group ID
   * @param userId - User ID to remove (typically authenticated user)
   * @returns Success response
   */
  leaveGroup: async (groupId: string, userId: string): Promise<LeaveGroupResponse> => {
    const response = await retryRequest(async () => {
      return await apiClient.delete<LeaveGroupResponse>(`/groups/${groupId}/members/${userId}`);
    });
    return response.data;
  },
};

// ═════════════════════════════════════════════════════════════════════════════
// API METHODS - MESSAGES
// ═════════════════════════════════════════════════════════════════════════════

export const messagesApi = {
  /**
   * POST /messages/upload - Get presigned S3 upload URL
   * Step 1 of 3-call audio upload flow
   * @param groupId - Group to send message to
   * @returns Presigned S3 PUT URL and message ID
   */
  getUploadUrl: async (groupId: string): Promise<UploadUrlResponse> => {
    const response = await retryRequest(async () => {
      return await apiClient.post<UploadUrlResponse>('/messages/upload', {
        groupID: groupId,
      } as UploadUrlRequest);
    });
    return response.data;
  },

  /**
   * Upload audio file to S3 using presigned URL
   * Step 2 of 3-call audio upload flow
   * @param uploadUrl - Presigned S3 PUT URL from getUploadUrl()
   * @param audioFileUri - Local file URI of audio recording
   * @param duration - Audio duration in seconds
   */
  uploadAudioToS3: async (uploadUrl: string, audioFileUri: string, duration: number): Promise<void> => {
    console.log('[API] Uploading audio file to S3:', { audioFileUri });

    // Use FileSystem.uploadAsync for proper binary file upload on React Native
    // This correctly handles file:// URIs and binary data on iOS
    await retryRequest(async () => {
      const uploadResult = await FileSystem.uploadAsync(uploadUrl, audioFileUri, {
        httpMethod: 'PUT',
        headers: {
          'Content-Type': 'audio/mp4', // Standard MIME type for .m4a files (AAC in MP4 container)
        },
      });

      console.log('[API] S3 upload complete:', {
        status: uploadResult.status,
        bodyLength: uploadResult.body?.length || 0,
      });

      // Check if upload was successful (2xx status code)
      if (uploadResult.status < 200 || uploadResult.status >= 300) {
        throw new Error(`S3 upload failed with status ${uploadResult.status}`);
      }

      return uploadResult;
    });
  },

  /**
   * POST /messages - Create message record after S3 upload
   * Step 3 of 3-call audio upload flow
   * @param groupId - Group to send message to
   * @param messageId - Message ID from getUploadUrl()
   * @param duration - Audio duration in seconds
   * @param transcript - Optional transcript from on-device speech recognition
   * @returns Created message with playback URL
   */
  createMessage: async (
    groupId: string,
    messageId: string,
    duration: number,
    transcript?: ITranscript | null
  ): Promise<CreateMessageResponse> => {
    const response = await retryRequest(async () => {
      return await apiClient.post<CreateMessageResponse>('/messages', {
        groupID: groupId,
        messageID: messageId,
        duration,
        transcript,
      } as CreateMessageRequest);
    });
    return response.data;
  },

  /**
   * GET /groups/:groupId/messages - List all messages in group
   * @param groupId - Group ID
   * @returns Array of messages in chronological order
   */
  listMessages: async (groupId: string): Promise<MessagesListResponse> => {
    const response = await retryRequest(async () => {
      return await apiClient.get<MessagesListResponse>(`/groups/${groupId}/messages`);
    });
    return response.data;
  },

  /**
   * GET /groups/:groupId/unheard - Get unheard messages for Play All
   * @param groupId - Group ID
   * @returns Array of unheard messages for authenticated user
   */
  getUnheardMessages: async (groupId: string): Promise<PlayAllResponse> => {
    const response = await retryRequest(async () => {
      return await apiClient.get<PlayAllResponse>(`/groups/${groupId}/unheard`);
    });
    return response.data;
  },

  /**
   * PUT /messages/:id/played - Mark message as played
   * @param messageId - Message ID
   * @returns Success response
   */
  markAsPlayed: async (messageId: string): Promise<MarkPlayedResponse> => {
    const response = await retryRequest(async () => {
      return await apiClient.put<MarkPlayedResponse>(`/messages/${messageId}/played`);
    });
    return response.data;
  },
};

// ═════════════════════════════════════════════════════════════════════════════
// API METHODS - NOTIFICATIONS (Post-MVP, Task #54)
// ═════════════════════════════════════════════════════════════════════════════

export const notificationsApi = {
  /**
   * POST /notifications/register - Register device for push notifications
   * @param deviceToken - APNs device token (iOS) or FCM token (Android)
   * @param platform - 'ios' or 'android'
   * @returns Success response
   */
  registerDevice: async (
    deviceToken: string,
    platform: 'ios' | 'android'
  ): Promise<RegisterDeviceResponse> => {
    const response = await retryRequest(async () => {
      return await apiClient.post<RegisterDeviceResponse>('/notifications/register', {
        deviceToken,
        platform,
      } as RegisterDeviceRequest);
    });
    return response.data;
  },
};

// ═════════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═════════════════════════════════════════════════════════════════════════════

export const api = {
  auth: authApi,
  groups: groupsApi,
  messages: messagesApi,
  notifications: notificationsApi,
};

export default api;
