# Phase 0B: Mobile App Architecture Planning

**Status:** ✅ UPDATED FOR REACT NATIVE

**Goal:** Build the absolute bare bones MVP mobile app - register, create groups, record/send messages, Play All chronologically. Nothing more.

**See:** [MVP-Bare-Bones-Definition.md](./MVP-Bare-Bones-Definition.md) for what we're actually building.

---

## Overview

React Native voice messaging app - **MVP focus: users can send voice messages to groups and play them all chronologically.**

**MVP Tech Stack (React Native):**
- React Native (bare/ejected workflow)
- TypeScript
- React Navigation for routing
- Zustand for state management
- react-native-track-player for playback (with background support!)
- react-native-audio-recorder-player for recording
- Axios for API calls
- **Firebase Authentication SDK** for phone verification
- expo-secure-store for secure token storage
- Expo push notifications

**Post-MVP (Not Now):**
- ~~Local database (SQLite/Realm)~~ - Too complex for MVP
- ~~Redux~~ - Zustand is simpler
- ~~Fancy state patterns~~ - Simple Zustand stores only
- ~~Local audio caching~~ - Stream on-demand
- ~~Dark mode~~ - Light mode only
- ~~Waveform visualization~~ - Post-MVP

---

## Architecture Decisions Needed

### 1. Architecture Pattern

**Options:**
- [ ] **Redux Toolkit** - Powerful but more boilerplate
- [ ] **MobX** - Reactive state management
- [x] **Zustand + React Components** - Simple, minimal boilerplate

**Questions:**
- How important is testability vs speed?
  - **Answer:** Speed is priority. 8-10 integration tests for critical paths only.
- Team experience with patterns?
  - **Answer:** Solo developer, knows React well, new to mobile.
- Complexity trade-offs?
  - **Answer:** Can refactor post-MVP if needed.

**Decision:** ✅ **Zustand for state + Simple React Components**

**Reasoning:**
- Matches MVP philosophy ("No fancy architecture patterns")
- Fastest path to 2-3 week launch
- Developer already knows React - leverage that knowledge
- Backend chose monolithic Express (same simplicity philosophy)
- Solo side project - realistic scope
- Can refactor post-MVP if app scales

**Structure:**
```
src/
├── screens/
│   ├── auth/
│   │   ├── LoginScreen.tsx              # Component with hooks
│   │   └── PhoneVerificationScreen.tsx
│   ├── groups/
│   │   ├── GroupListScreen.tsx
│   │   ├── CreateGroupScreen.tsx
│   │   └── GroupChatScreen.tsx
│   └── messages/
│       ├── RecordingScreen.tsx
│       └── PlayAllScreen.tsx
├── stores/
│   ├── authStore.ts                     # Zustand store
│   ├── groupStore.ts
│   └── audioStore.ts
├── services/
│   ├── api.ts                           # Axios API client
│   ├── auth.ts                          # Firebase auth wrapper
│   ├── audioRecorder.ts                 # Recording service
│   └── audioPlayer.ts                   # Track player wrapper
├── components/
│   ├── MessageRow.tsx
│   └── GroupCard.tsx
└── navigation/
    └── AppNavigator.tsx                 # React Navigation
```

---

### 2. Data Persistence

**Options:**
- [ ] **AsyncStorage** - Simple key-value, not encrypted
- [ ] **SQLite / Realm** - Full database, complex
- [ ] **MMKV** - Fast key-value storage
- [x] **expo-secure-store + AsyncStorage** - Minimal persistence for MVP

**Questions:**
- How much data to store locally?
  - **Answer:** Minimal - auth tokens only. Backend is source of truth.
- Offline support required for MVP?
  - **Answer:** NO - MVP explicitly requires network connection.
- Need encrypted storage?
  - **Answer:** YES - for JWT tokens (expo-secure-store uses iOS Keychain)

**Decision:** ✅ **expo-secure-store + AsyncStorage Only (NO local database, NO caching)**

**Reasoning:**
- Matches backend decision: No Redis cache, MongoDB is source of truth
- MVP says "No local caching - Stream audio on-demand"
- Simplest implementation for 2-3 week timeline
- Messages expire after 48 hours - caching is pointless
- Network required anyway for audio streaming
- Can add caching post-MVP if performance issues arise

**What to Store:**

**expo-secure-store (encrypted - uses iOS Keychain):**
- ✅ JWT token (30-day expiration from backend)
- ✅ User ID

**AsyncStorage (minimal app state):**
- ✅ Last opened group ID (optional UX improvement, NOT a cache)
- ✅ Firebase verification ID (temporary, during auth flow)

**File System (temporary only):**
- ✅ Recording in progress (deleted after upload or cancel)

**What NOT to Store:**
- ❌ User profile cache
- ❌ Group list cache
- ❌ Message metadata cache
- ❌ Cached audio files
- ❌ Playback state (backend tracks via `playedBy[]` array)
- ❌ Any persistent local database

**Data Flow:**
```typescript
// Every screen fetches fresh data from backend
function GroupListScreen() {
  const [groups, setGroups] = useState<Group[]>([]);

  useEffect(() => {
    async function loadGroups() {
      const groups = await api.fetchGroups();  // No cache
      setGroups(groups);
    }
    loadGroups();
  }, []);
}

function GroupChatScreen({ groupId }) {
  const [messages, setMessages] = useState<VoiceMessage[]>([]);

  useEffect(() => {
    async function loadMessages() {
      const messages = await api.fetchMessages(groupId);  // No cache
      setMessages(messages);
    }
    loadMessages();
  }, [groupId]);
}

// Play All streams from S3 URLs directly, no download
function PlayAllScreen({ groupId }) {
  useEffect(() => {
    async function startPlayAll() {
      const unheard = await api.fetchUnheardMessages(groupId);  // No cache
      await audioPlayer.playAll(unheard);  // Stream from S3
    }
    startPlayAll();
  }, [groupId]);
}
```

---

### 3. Network Layer

**Options:**
- [ ] **fetch API** (built-in JavaScript)
- [ ] **Axios** (popular, better error handling)
- [x] **Axios with TypeScript**

**Decision:** ✅ **Axios with TypeScript**

**Reasoning:**
- Better error handling than fetch
- Request/response interceptors (for JWT auth)
- TypeScript types work well
- Standard in React ecosystem
- Sufficient for all API needs
- Can share types with backend (both TypeScript)

---

### 4. Audio Caching Strategy

**Questions:**
- Cache all audio files or stream?
  - **Answer:** Stream only. NO caching.
- How much disk space to allow?
  - **Answer:** N/A - No audio caching.
- Cache eviction strategy (LRU, time-based)?
  - **Answer:** N/A - No audio caching.
- Pre-download for "Play All"?
  - **Answer:** NO - Stream sequentially as messages play.

**Decision:** ✅ **NO Audio Caching - Stream from S3 on-demand**

**Reasoning:**
- MVP explicitly says "No local audio caching"
- Messages expire after 48 hours - no point caching
- Audio files are large (voice messages up to 5 min)
- Network required anyway (no offline mode)
- Simplifies implementation significantly
- Can add caching post-MVP if needed
- react-native-track-player handles buffering automatically

**Implementation:**
```typescript
// Play All: Stream messages sequentially with track-player
import TrackPlayer from 'react-native-track-player';

async function playAll(messages: VoiceMessage[]) {
  // Convert messages to tracks (track-player handles streaming!)
  const tracks = messages.map(msg => ({
    id: msg.id,
    url: msg.audioURL,  // S3 URL - track-player streams directly
    title: `Message from ${msg.senderPhone}`,
    duration: msg.duration,
  }));

  // Add all tracks to queue
  await TrackPlayer.reset();
  await TrackPlayer.add(tracks);

  // Start playback - auto-advances, auto-buffers
  await TrackPlayer.play();
}
```

**No AudioCache service needed for MVP.** Track-player handles buffering and streaming automatically.

---

## App Structure

### Project Organization

```
mobile/                          # React Native app (ejected from Expo)
├── App.tsx                      # App entry point
├── app.json                     # Expo config
├── package.json
├── tsconfig.json
├── ios/                         # Native iOS code (auto-generated)
│   └── VoiceApp.xcworkspace
├── android/                     # Native Android code (auto-generated)
├── src/
│   ├── types/
│   │   ├── User.ts
│   │   ├── Group.ts
│   │   ├── VoiceMessage.ts
│   │   └── api.ts              # API request/response types
│   ├── screens/
│   │   ├── auth/
│   │   │   ├── LoginScreen.tsx
│   │   │   └── PhoneVerificationScreen.tsx
│   │   ├── groups/
│   │   │   ├── GroupListScreen.tsx
│   │   │   ├── CreateGroupScreen.tsx
│   │   │   └── GroupChatScreen.tsx
│   │   └── messages/
│   │       ├── RecordingScreen.tsx
│   │       └── PlayAllScreen.tsx
│   ├── components/
│   │   ├── MessageRow.tsx
│   │   ├── GroupCard.tsx
│   │   └── Button.tsx
│   ├── stores/                  # Zustand state management
│   │   ├── authStore.ts
│   │   ├── groupStore.ts
│   │   └── audioStore.ts
│   ├── services/
│   │   ├── api.ts               # Axios API client
│   │   ├── auth.ts              # Firebase auth wrapper
│   │   ├── audioRecorder.ts     # react-native-audio-recorder-player
│   │   ├── audioPlayer.ts       # react-native-track-player wrapper
│   │   ├── storage.ts           # expo-secure-store + AsyncStorage
│   │   └── notifications.ts     # Push notifications
│   ├── navigation/
│   │   └── AppNavigator.tsx     # React Navigation setup
│   ├── utils/
│   │   ├── constants.ts
│   │   └── helpers.ts
│   └── assets/
│       └── images/
└── playback-service.ts          # Background audio service for track-player
```

**Notes:**
- Bare React Native (ejected from Expo for track-player)
- TypeScript throughout
- Zustand stores (no Redux complexity)
- No local database (streaming only, no caching)
- Dependencies via npm (can use any React Native library)
- Still can use many Expo libraries (expo-secure-store, etc.)

---

## Data Models

### User Model

```typescript
// src/types/User.ts
export interface User {
  id: string;                    // userID from backend
  phoneNumber: string;
  createdAt: string;             // ISO date string
  deviceToken?: string;          // Local only (not from backend)
}
```

**Decision:** ✅ **No displayName for MVP**
- Backend schema has no displayName field
- Display phone number in UI
- Can add displayName post-MVP if needed

---

### Group Model

```typescript
// src/types/Group.ts
export interface Group {
  id: string;                    // groupID
  name: string;
  members: GroupMember[];
  createdAt: string;             // ISO date string
}

export interface GroupMember {
  id: string;                    // userID
  phoneNumber: string;
  joinedAt: string;              // ISO date string
}
```

**Decision:** ✅ **No admin role - all members equal**
- Backend has no admin role
- All members can add/remove others
- No displayName field (not in backend schema)
- Fetch members on-demand (no local cache)

---

### VoiceMessage Model

```typescript
// src/types/VoiceMessage.ts
export interface VoiceMessage {
  id: string;                    // messageID
  groupID: string;
  senderID: string;
  audioURL: string;              // S3 URL for streaming
  duration: number;              // seconds
  timestamp: string;             // ISO date string
  expiresAt: string;             // ISO date string
  transcript: string | null;     // Nullable for MVP
  playedBy: string[];            // Array of userIDs
  createdAt: string;             // ISO date string
}

// Helper function (can be in utils)
export function isPlayedByMe(message: VoiceMessage, currentUserID: string): boolean {
  return message.playedBy.includes(currentUserID);
}
```

**Decision:** ✅ **No caching fields - stream only**
- Removed: localAudioURL, isDownloading, downloadProgress
- Backend tracks playedBy[] array
- Transcript is nullable (post-MVP feature)
- Stream audio directly from S3 URLs
- Dates as ISO strings (standard for JSON APIs)

---

## Core User Flows

### 1. Onboarding & Authentication

**✅ DECISION: Using Firebase Authentication SDK**

#### Flow:
```
1. LaunchView
   ↓
2. Check if logged in (keychain has JWT token)
   ├─ YES → GroupListView
   └─ NO → LoginView
       ↓
3. Enter phone number
   ↓
4. Firebase sends SMS (automatically)
   ↓
5. PhoneVerificationView (enter code)
   ↓
6. Firebase verifies code
   ↓
7. Exchange Firebase token for our JWT
   ↓
8. Store JWT in keychain
   ↓
9. GroupListView
```

**Firebase handles:**
- ✅ SMS sending
- ✅ Code generation and validation
- ✅ Rate limiting
- ✅ Security and fraud detection
- ✅ Retry logic

**UI Components Needed:**
- Phone number input field (formatted)
- Verification code input (Firebase SDK UI or custom)
- Loading states
- Error messages

**Implementation:**
```typescript
import auth from '@react-native-firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { api } from '../services/api';

// Send verification code
async function sendVerificationCode(phoneNumber: string) {
  try {
    const confirmation = await auth().signInWithPhoneNumber(phoneNumber);

    // Save confirmation for next step
    await AsyncStorage.setItem('authConfirmation', JSON.stringify(confirmation));
  } catch (error) {
    // Handle error
    console.error('Error sending code:', error);
  }
}

// Verify code entered by user
async function verifyCode(code: string) {
  try {
    const confirmationJson = await AsyncStorage.getItem('authConfirmation');
    const confirmation = JSON.parse(confirmationJson);

    // Verify code with Firebase
    const userCredential = await confirmation.confirm(code);

    // Get Firebase ID token
    const idToken = await userCredential.user.getIdToken();

    // Exchange Firebase token for our backend JWT
    const response = await api.post('/auth', { idToken });
    const { token, user } = response.data;

    // Store JWT securely
    await SecureStore.setItemAsync('jwt_token', token);
    await SecureStore.setItemAsync('user_id', user.id);

    // Update auth store
    useAuthStore.getState().login(user, token);
  } catch (error) {
    // Handle error
    console.error('Error verifying code:', error);
  }
}
```

---

### 2. Group List

#### View Structure:
```swift
GroupListView
├── Navigation bar
│   ├── Title: "Groups"
│   └── + button (create group)
├── List of GroupRowView
│   ├── Group name
│   ├── Last message preview
│   ├── Timestamp
│   ├── Unread badge
│   └── "Play All" indicator
└── Pull-to-refresh
```

**Questions:**
- Sort order (most recent message first)?
- Show groups with no messages?
- Archive/hide groups feature?
- Search/filter groups?

**State Management:**
```swift
@StateObject var viewModel = GroupListViewModel()

class GroupListViewModel: ObservableObject {
    @Published var groups: [Group] = []
    @Published var isLoading = false
    @Published var errorMessage: String?

    func loadGroups() async { }
    func createGroup(name: String, members: [String]) async { }
    func refreshGroups() async { }
}
```

---

### 3. Group Chat View

#### View Structure:
```swift
GroupChatView
├── Navigation bar
│   ├── Group name
│   └── Settings button
├── "Play All" banner (if unheard messages)
│   ├── "Play All (8 min)" button
│   └── Unread count
├── Message list (ScrollView)
│   └── MessageRowView (for each message)
│       ├── Sender name
│       ├── Duration
│       ├── Play button
│       ├── Waveform placeholder
│       ├── Transcript (if available)
│       ├── Timestamp
│       └── Expiration indicator
└── Record button (floating)
```

**Questions:**
- Reverse chronological or chronological order?
- Show expired messages (grayed out)?
- Visual indicator for "played" messages?
- Infinite scroll or load all?

**State Management:**
```swift
@StateObject var viewModel = GroupChatViewModel(groupID: groupID)

class GroupChatViewModel: ObservableObject {
    @Published var messages: [VoiceMessage] = []
    @Published var isLoading = false
    @Published var isRecording = false

    func loadMessages() async { }
    func sendMessage(audioURL: URL) async { }
    func playMessage(_ message: VoiceMessage) { }
    func markAsPlayed(_ messageID: String) async { }
}
```

---

### 4. Recording Flow

**Decision:** ✅ **Minimal - Record → Send (no preview, no pause)**

#### Flow:
```
1. Tap record button in GroupChatView
   ↓
2. RecordingView (modal)
   ├── Timer display (MM:SS)
   ├── Cancel button
   └── Stop/Send button
   ↓
3. On stop → Upload to S3 immediately
   ├── Show upload progress
   └── Handle errors (retry option)
   ↓
4. Create message record via API
   ↓
5. Dismiss modal
   ↓
6. Message appears in group chat
```

**Questions:**
- Allow pause/resume recording?
  - **Answer:** ❌ NO - Keep it simple for MVP
- Waveform visualization for MVP?
  - **Answer:** ❌ NO - Post-MVP feature
- Preview before sending?
  - **Answer:** ❌ NO - Just send immediately
- Max recording length (5 min)?
  - **Answer:** ✅ YES - 5 minutes max per MVP
- Audio quality/compression settings?
  - **Answer:** See below

**Audio Settings:**
```swift
let audioSettings: [String: Any] = [
    AVFormatIDKey: Int(kAudioFormatMPEG4AAC),
    AVSampleRateKey: 44100,
    AVNumberOfChannelsKey: 1,  // Mono
    AVEncoderAudioQualityKey: AVAudioQuality.medium.rawValue,
    AVEncoderBitRateKey: 32000  // 32 kbps (good for voice)
]
```

---

### 5. Individual Message Playback

**Decision:** ❌ **POST-MVP** (but eventual need, like transcripts)

**Reasoning:**
- MVP explicitly says "Play All only" (MVP doc line 38)
- Focus on core "Play All" feature first
- Will add after MVP launch based on user feedback
- Similar priority to transcripts - needed eventually but not blocking launch

**Post-MVP Implementation Notes:**
```
Future flow:
1. Tap message in chat → Stream from S3 → Show progress
2. Mark as played when finished
3. Simple pause/play controls
```

---

### 6. Play All Feature (Key Feature!)

**Decision:** ✅ **Full screen experience, stream sequentially**

#### Flow:
```
1. User opens group with unheard messages
   ↓
2. Banner shows "Play All (X min)" button
   ↓
3. Tap Play All
   ↓
4. Fetch unheard messages from API (GET /groups/:id/unheard)
   ↓
5. PlayAllView (FULL SCREEN)
   ├── Current message info
   │   ├── Sender phone number
   │   ├── Timestamp
   │   └── Waveform (optional - if time permits)
   ├── "Playing 3 of 5" counter
   ├── Progress bar (current message)
   ├── Overall progress (e.g., "8 min remaining")
   ├── Skip forward/back buttons
   └── Stop/Close button
   ↓
6. Stream with AVQueuePlayer (S3 URLs directly)
   ↓
7. Auto-play sequentially (0.5s pause between)
   ↓
8. Mark each as played when finished (PUT /messages/:id/played)
   ↓
9. On completion or stop → Return to GroupChatView
```

**Questions:**
- Full screen or modal?
  - **Answer:** ✅ FULL SCREEN for immersive experience
- Show transcript during playback?
  - **Answer:** ❌ NO - Post-MVP (transcription not in MVP)
- Background playback (lock screen)?
  - **Answer:** ❌ NO - Foreground only per MVP (line 54)
- Handle interruptions (phone calls)?
  - **Answer:** ✅ YES - Pause on interruption, resume after
- Pre-download all or stream?
  - **Answer:** ✅ STREAM - No pre-download/caching
- Waveform visualization?
  - **Answer:** ⚠️ OPTIONAL - Add if time permits, not required

**react-native-track-player Implementation:**
```typescript
// src/screens/messages/PlayAllScreen.tsx
import React, { useEffect, useState } from 'react';
import { View, Text, Button } from 'react-native';
import TrackPlayer, {
  State,
  Event,
  useTrackPlayerEvents,
  useProgress,
} from 'react-native-track-player';
import { VoiceMessage } from '../../types/VoiceMessage';
import { api } from '../../services/api';

function PlayAllScreen({ route }) {
  const { groupId } = route.params;
  const [messages, setMessages] = useState<VoiceMessage[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const progress = useProgress();

  useEffect(() => {
    async function loadAndPlay() {
      // Fetch unheard messages
      const unheard = await api.fetchUnheardMessages(groupId);
      setMessages(unheard);

      // Convert to tracks (track-player format)
      const tracks = unheard.map(msg => ({
        id: msg.id,
        url: msg.audioURL,              // S3 URL - streams directly!
        title: `Message from ${msg.senderPhone}`,
        duration: msg.duration,
      }));

      // Setup queue and play
      await TrackPlayer.reset();
      await TrackPlayer.add(tracks);
      await TrackPlayer.play();
    }

    loadAndPlay();
  }, [groupId]);

  // Listen for track changes (to mark as played)
  useTrackPlayerEvents([Event.PlaybackTrackChanged], async (event) => {
    if (event.type === Event.PlaybackTrackChanged) {
      // Mark previous track as played
      if (event.previousTrack != null && event.previousTrack < messages.length) {
        const prevMessage = messages[event.previousTrack];
        await api.markAsPlayed(prevMessage.id);
      }

      // Update current index
      if (event.nextTrack != null) {
        setCurrentIndex(event.nextTrack);
      }
    }
  });

  const currentMessage = messages[currentIndex];

  return (
    <View>
      <Text>Playing {currentIndex + 1} of {messages.length}</Text>
      {currentMessage && (
        <Text>From: {currentMessage.senderPhone}</Text>
      )}
      <Text>
        {Math.floor(progress.position / 60)}:
        {Math.floor(progress.position % 60).toString().padStart(2, '0')}
        {' / '}
        {Math.floor(progress.duration / 60)}:
        {Math.floor(progress.duration % 60).toString().padStart(2, '0')}
      </Text>
      <Button title="Pause" onPress={() => TrackPlayer.pause()} />
      <Button title="Skip" onPress={() => TrackPlayer.skipToNext()} />
      <Button title="Stop" onPress={() => TrackPlayer.stop()} />
    </View>
  );
}
```

**Key benefits:**
- ✅ Auto-advances to next track
- ✅ Streams from S3 (no local caching)
- ✅ Background playback works automatically
- ✅ Lock screen controls work
- ✅ Handles buffering automatically
- ✅ ~50 lines vs 150+ lines with manual implementation

---

### 7. Push Notifications

#### Notification Types:

**1. New Message Notification:**
```
Title: "John Doe (Family)"
Body: "Hey everyone, quick update..."
Badge: 3
Sound: default
```

**2. Handling:**
```swift
1. App closed → Tap notification → Open to group
2. App background → Tap notification → Open to group
3. App foreground → Show in-app banner
```

**Questions:**
- Notification grouping by group?
- Rich notifications (play button in notification)?
- Critical alerts for important groups?
- Notification settings per group?

**Implementation:**
```swift
class NotificationManager: NSObject, ObservableObject {
    func registerForNotifications() async { }
    func handleNotification(_ userInfo: [AnyHashable: Any]) { }
    func updateBadgeCount(_ count: Int) { }
}

// Handle deep links
func handleNotification(messageID: String, groupID: String) {
    // Navigate to specific group and message
}
```

---

## Services Layer

### API Client (Axios)

```typescript
// src/services/api.ts
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Group, VoiceMessage, User } from '../types';

const api = axios.create({
  baseURL: 'https://api.yourapp.com',  // Update with production URL
  timeout: 10000,
});

// Add JWT to all requests
api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('jwt_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth
export async function exchangeFirebaseToken(idToken: string) {
  const response = await api.post('/auth', { idToken });
  return response.data;  // { token, user }
}

// Groups
export async function fetchGroups(): Promise<Group[]> {
  const response = await api.get('/groups');
  return response.data;
}

export async function createGroup(name: string, memberPhones: string[]): Promise<Group> {
  const response = await api.post('/groups', { name, members: memberPhones });
  return response.data;
}

// Messages
export async function fetchMessages(groupId: string): Promise<VoiceMessage[]> {
  const response = await api.get(`/groups/${groupId}/messages`);
  return response.data;
}

export async function fetchUnheardMessages(groupId: string): Promise<VoiceMessage[]> {
  const response = await api.get(`/groups/${groupId}/unheard`);
  return response.data;
}

export async function getUploadURL(groupId: string, duration: number) {
  const response = await api.post('/messages/upload', { groupId, duration });
  return response.data;  // { uploadURL, audioURL }
}

export async function createMessage(data: {
  groupId: string;
  audioURL: string;
  duration: number;
}): Promise<VoiceMessage> {
  const response = await api.post('/messages', data);
  return response.data;
}

export async function markAsPlayed(messageId: string): Promise<void> {
  await api.put(`/messages/${messageId}/played`);
}

// Notifications
export async function registerDeviceToken(token: string): Promise<void> {
  await api.post('/notifications/register', { deviceToken: token });
}
```

---

### Audio Recorder

```typescript
// src/services/audioRecorder.ts
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import { Platform } from 'react-native';
import RNFS from 'react-native-fs';

const audioRecorder = new AudioRecorderPlayer();

export class AudioRecorderService {
  private recordingPath: string | null = null;

  async startRecording(): Promise<void> {
    const path = `${RNFS.CachesDirectoryPath}/recording_${Date.now()}.aac`;
    this.recordingPath = path;

    const audioSet = {
      AudioEncoderAndroid: 'aac',
      AudioSourceAndroid: 'MIC',
      AVEncoderAudioQualityKeyIOS: 'medium',
      AVNumberOfChannelsKeyIOS: 1,  // Mono
      AVFormatIDKeyIOS: 'aac',
      AVSampleRateKeyIOS: 44100,
      AudioEncodingBitRateAndroid: 32000,
    };

    await audioRecorder.startRecorder(path, audioSet);
  }

  async stopRecording(): Promise<string> {
    const result = await audioRecorder.stopRecorder();
    return this.recordingPath!;
  }

  async cancelRecording(): Promise<void> {
    await audioRecorder.stopRecorder();
    if (this.recordingPath && await RNFS.exists(this.recordingPath)) {
      await RNFS.unlink(this.recordingPath);
    }
    this.recordingPath = null;
  }

  onProgress(callback: (position: number) => void) {
    audioRecorder.addRecordBackListener((e) => {
      callback(e.currentPosition / 1000);  // Convert to seconds
    });
  }
}

export const audioRecorderService = new AudioRecorderService();
```

---

### Audio Player (Track Player Wrapper)

```typescript
// src/services/audioPlayer.ts
import TrackPlayer, { Track, State } from 'react-native-track-player';
import { VoiceMessage } from '../types/VoiceMessage';

export class AudioPlayerService {
  async playAll(messages: VoiceMessage[]): Promise<void> {
    const tracks: Track[] = messages.map(msg => ({
      id: msg.id,
      url: msg.audioURL,
      title: `Message from ${msg.senderPhone}`,
      duration: msg.duration,
    }));

    await TrackPlayer.reset();
    await TrackPlayer.add(tracks);
    await TrackPlayer.play();
  }

  async pause(): Promise<void> {
    await TrackPlayer.pause();
  }

  async play(): Promise<void> {
    await TrackPlayer.play();
  }

  async skipToNext(): Promise<void> {
    await TrackPlayer.skipToNext();
  }

  async skipToPrevious(): Promise<void> {
    await TrackPlayer.skipToPrevious();
  }

  async stop(): Promise<void> {
    await TrackPlayer.stop();
    await TrackPlayer.reset();
  }

  async getState(): Promise<State> {
    return await TrackPlayer.getState();
  }
}

export const audioPlayerService = new AudioPlayerService();
```

**Note:** No AudioCache service needed - track-player handles buffering and streaming automatically.

---

### Storage Service

```typescript
// src/services/storage.ts
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Secure storage (uses iOS Keychain)
export async function saveToken(token: string): Promise<void> {
  await SecureStore.setItemAsync('jwt_token', token);
}

export async function getToken(): Promise<string | null> {
  return await SecureStore.getItemAsync('jwt_token');
}

export async function deleteToken(): Promise<void> {
  await SecureStore.deleteItemAsync('jwt_token');
}

export async function saveUserId(userId: string): Promise<void> {
  await SecureStore.setItemAsync('user_id', userId);
}

export async function getUserId(): Promise<string | null> {
  return await SecureStore.getItemAsync('user_id');
}

// Non-secure storage for app state
export async function saveLastGroupId(groupId: string): Promise<void> {
  await AsyncStorage.setItem('last_group_id', groupId);
}

export async function getLastGroupId(): Promise<string | null> {
  return await AsyncStorage.getItem('last_group_id');
}
```

---

## UI/UX Considerations

**Decision:** ✅ **iOS Default Components for MVP**

### Design Decisions

**1. Theme:**
- [x] Light mode only (per MVP line 52)
- [ ] Dark mode only
- [ ] Support both (Dynamic)

**2. Colors:**
- Use iOS system colors (`.blue`, `.gray`, etc.)
- Accent: System blue for primary actions
- Background: System background colors
- Text: System label colors

**3. Typography:**
- ✅ System font (San Francisco)
- ✅ Standard iOS font sizes and weights
- ✅ Dynamic Type support (free with system fonts)

**Questions:**
- Custom design system or iOS defaults?
  - **Answer:** ✅ iOS defaults for MVP (faster, familiar UX)
- Animations and transitions?
  - **Answer:** iOS default animations only
- Haptic feedback?
  - **Answer:** Standard haptics (record start/stop, send success)

---

### Accessibility

**Requirements:**
- [ ] VoiceOver support
- [ ] Dynamic Type (text scaling)
- [ ] High contrast mode
- [ ] Voice Control support
- [ ] Transcript display (already planned)

**Questions:**
- Custom VoiceOver labels needed?
- Alternative for audio-only content?

---

### Loading States

**States to Handle:**
- Initial load
- Pull to refresh
- Pagination loading
- Message sending
- Audio uploading
- Audio downloading
- Transcription pending

**UI Patterns:**
- Skeleton screens
- Loading spinners
- Progress indicators
- Shimmer effects

---

### Error States

**Errors to Handle:**
- Network errors
- Authentication errors
- Upload failures
- Playback errors
- Recording errors
- Permission denials

**UI Patterns:**
- Error alerts
- Inline error messages
- Retry buttons
- Empty states

---

## Permissions

**Decision:** ✅ **Just-in-time permission requests**

### Required Permissions:

**1. Microphone (NSMicrophoneUsageDescription):**
```
"VoiceApp needs access to your microphone to record voice messages."
```
**When to request:** When user taps record button for the first time

**2. Notifications (UNUserNotificationCenter):**
```
"Get notified when you receive new voice messages from your groups."
```
**When to request:** After successful authentication and first login

**3. Contacts (Optional - for finding friends):**
```
"Find friends who are already using VoiceApp."
```
**For MVP:** ❌ Skip contacts permission (post-MVP feature)

**Questions:**
- When to request permissions (upfront or just-in-time)?
  - **Answer:** ✅ Just-in-time (better UX, less intimidating)
- Graceful degradation if denied?
  - **Answer:** Show explanation + Settings button to re-enable
- Re-prompt strategy if initially denied?
  - **Answer:** Show inline message when user tries to use feature

---

## App Lifecycle

### Launch

```swift
@main
struct VoiceApp: App {
    @StateObject private var appState = AppState()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(appState)
                .onAppear {
                    // Check auth state
                    // Register for notifications
                    // Setup audio session
                }
        }
    }
}
```

### Background & Foreground

**Background Tasks:**
- [ ] Upload queued messages
- [ ] Download priority messages
- [ ] Update badge counts
- [ ] Refresh token if needed

**Questions:**
- Background fetch for new messages?
- Background audio playback?
- Background uploads (URLSession background configuration)?

---

## Local State Management

### What State to Keep?

**AppState (Global):**
```swift
class AppState: ObservableObject {
    @Published var currentUser: User?
    @Published var isAuthenticated = false
    @Published var deviceToken: String?

    // Active states
    @Published var activeGroupID: String?
    @Published var isRecording = false
}
```

**Questions:**
- Use SwiftUI Environment or manual injection?
- Persist state to disk?
- How to sync state across views?

---

## Testing Strategy

**Decision:** ✅ **8-10 UI Tests for Critical Paths Only**

**Philosophy (matches backend):**
- "If a user wouldn't notice it broke, don't test it"
- Focus on end-to-end user flows, not isolated components
- Backend has 12 integration tests - iOS should match this approach

### Test Coverage for MVP

**UI Tests (8-10 total using XCUITest):**
1. ✅ **Auth Flow** (2 tests)
   - Phone number entry and verification
   - Token exchange and login success
2. ✅ **Group Management** (2 tests)
   - Create group with members
   - View group list
3. ✅ **Recording & Sending** (2 tests)
   - Record voice message and send
   - Message appears in group after send
4. ✅ **Play All Feature** (3 tests)
   - Play All with unheard messages
   - Messages marked as played
   - Sequential playback
5. ✅ **Push Notifications** (1 test)
   - Receive notification and navigate to group

**Unit Tests:**
- ❌ **NONE for MVP** - No isolated unit tests
- Simple SwiftUI architecture doesn't require testing individual components
- Can add post-MVP if needed

**Questions:**
- XCTest or third-party (Quick/Nimble)?
  - **Answer:** XCUITest (native, no dependencies)
- Mocking strategy for API calls?
  - **Answer:** Use real staging backend for tests
- Test coverage target?
  - **Answer:** Critical paths only, not coverage %
- Snapshot testing for UI?
  - **Answer:** No, post-MVP feature

---

## Performance Optimization

### Areas to Optimize

**1. List Performance:**
- Lazy loading with ScrollView
- View recycling
- Image/asset caching

**2. Audio Performance:**
- Pre-buffer for playback
- Efficient compression
- Background audio handling

**3. Network:**
- Request coalescing
- Response caching
- Retry with exponential backoff

**Questions:**
- Instruments profiling needed?
- Memory usage limits?
- Battery optimization priorities?

---

## Build & Distribution

### Build Configuration

**Debug:**
- Development API endpoint
- Verbose logging
- Debug overlays

**Release:**
- Production API endpoint
- Minimal logging
- Optimizations enabled

### App Store

**Requirements:**
- [ ] App icon (all sizes)
- [ ] Launch screen
- [ ] Screenshots (various devices)
- [ ] App description
- [ ] Privacy policy
- [ ] Terms of service

**Questions:**
- TestFlight beta testing?
- Phased release?
- App Store Connect setup?

---

## Architecture Decisions Summary

1. ✅ **Platform:** React Native (bare/ejected workflow for track-player support)
2. ✅ **Language:** TypeScript
3. ✅ **State Management:** Zustand (simple, performant)
4. ✅ **Navigation:** React Navigation
5. ✅ **Auth:** Firebase Authentication SDK (@react-native-firebase/auth)
6. ✅ **Architecture:** Zustand + React Components - No Redux complexity
7. ✅ **Persistence:** expo-secure-store + AsyncStorage only, NO local database
8. ✅ **Audio Recording:** react-native-audio-recorder-player
9. ✅ **Audio Playback:** react-native-track-player (with background support!)
10. ✅ **Audio Caching:** NONE - Stream from S3 on-demand (track-player handles buffering)
11. ✅ **Background Playback:** YES - Essential for Play All UX
12. ✅ **API Client:** Axios with TypeScript
13. ✅ **Permissions:** Just-in-time requests (mic on first record, notifications after auth)
14. ✅ **Testing:** 8-10 integration tests for critical paths only
15. ✅ **Design:** React Native default components, light mode only
16. ✅ **iOS Version:** iOS 13+ (React Native default)
17. ✅ **Android Support:** Possible post-MVP (same codebase)

**ALL ARCHITECTURE DECISIONS COMPLETE!** ✅

---

## Next Steps

- [ ] Answer open questions
- [ ] Create UI mockups/wireframes
- [ ] Prototype recording and playback
- [ ] Set up Xcode project structure
- [ ] Implement authentication flow
- [ ] Build basic group list and chat views

---

**Last Updated:** November 11, 2025
