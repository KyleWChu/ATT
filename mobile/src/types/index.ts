/**
 * Type Definitions - Barrel Export File
 *
 * This file re-exports all TypeScript type definitions for clean imports.
 * Instead of importing from individual files, import from this index:
 *
 * @example
 * // ❌ Don't do this:
 * import { User } from './types/User';
 * import { Group } from './types/Group';
 *
 * // ✅ Do this instead:
 * import { User, Group, VoiceMessage } from './types';
 *
 * Implemented in Task #37
 */

// Core entity types
export { User } from './User';
export { Group, GroupMember } from './Group';
export { VoiceMessage } from './VoiceMessage';

// API request/response types
export type {
  // Common
  ErrorResponse,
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
  // Notifications (Post-MVP)
  RegisterDeviceRequest,
  RegisterDeviceResponse,
} from './api';
