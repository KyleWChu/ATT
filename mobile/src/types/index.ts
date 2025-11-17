/**
 * Type Definitions
 *
 * This file will contain all TypeScript type definitions for the app:
 * - User
 * - Group
 * - VoiceMessage
 * - API request/response types
 *
 * TODO: Implement in Task #37
 */

export interface User {
  id: string;
  phoneNumber: string;
  createdAt: Date;
}

export interface Group {
  id: string;
  name: string;
  members: User[];
  createdAt: Date;
}

export interface VoiceMessage {
  id: string;
  groupId: string;
  senderId: string;
  audioUrl: string;
  duration: number;
  playedBy: string[];
  createdAt: Date;
  expiresAt: Date;
}
