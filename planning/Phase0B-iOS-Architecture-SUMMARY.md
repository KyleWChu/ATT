# Mobile App Architecture - SUMMARY

**Quick Reference for Coding Agents**

This is a high-level summary of the complete mobile app architecture using React Native. For detailed flows and implementation details, see `Phase0B-iOS-Architecture.md`.

---

## Purpose

MVP React Native app for voice messaging with "Play All" feature. Timeline: 2-3 weeks. Solo developer, side project.

---

## Tech Stack at a Glance

```
Platform:       React Native (bare/ejected from Expo)
Language:       TypeScript
UI Framework:   React Native + React Navigation
State:          Zustand (simple stores)
Audio Record:   react-native-audio-recorder-player
Audio Playback: react-native-track-player (background support!)
Network:        Axios with TypeScript
Auth:           Firebase Authentication SDK (@react-native-firebase/auth)
Persistence:    expo-secure-store (Keychain) + AsyncStorage
Notifications:  Expo Push Notifications + APNs
Dependencies:   npm (can use any RN library)
Testing:        Jest + Detox (8-10 integration tests only)
```

---

## Architecture Overview

**Pattern:** Zustand + React Components (no Redux complexity)
- Components use hooks and Zustand stores
- Services handle backend/audio operations
- Fastest path to MVP launch

**Data Flow:**
1. Screens fetch fresh data from backend on mount
2. No local caching (backend is source of truth)
3. Stream audio directly from S3 URLs
4. Backend tracks all state (playedBy[], expiresAt)

**Authentication Flow:**
1. User enters phone number
2. Firebase sends SMS verification code
3. User enters code → Firebase verifies
4. Exchange Firebase token for backend JWT (POST /auth)
5. Store JWT in expo-secure-store (iOS Keychain)
6. Use JWT for all API calls

**Message Flow:**
1. User records voice message (up to 5 min)
2. Upload directly to S3 via presigned URL
3. Create message record (POST /messages)
4. Message appears in group chat
5. Auto-deletes after 48 hours (backend TTL)

---

## All Key Decisions

### Platform & Architecture (6 decisions)
1. **Platform:** React Native (bare/ejected workflow)
2. **Language:** TypeScript
3. **Architecture:** Zustand + React Components (no Redux)
4. **State Management:** Zustand stores
5. **Navigation:** React Navigation
6. **Data Persistence:** expo-secure-store + AsyncStorage only (NO database)

### Audio (3 decisions)
7. **Audio Recording:** react-native-audio-recorder-player
8. **Audio Playback:** react-native-track-player
9. **Audio Caching:** NONE - Stream from S3 on-demand
10. **Background Playback:** YES - Essential for Play All UX

### Backend Integration (2 decisions)
11. **Network Layer:** Axios with TypeScript
12. **Auth:** Firebase Authentication SDK

### UI/UX (2 decisions)
13. **Design:** React Native default components, light mode only
14. **Permissions:** Just-in-time (mic on record, notifications after auth)

---

## Data Models (TypeScript Interfaces)

**User:**
```typescript
interface User {
  id: string;
  phoneNumber: string;
  createdAt: string;
  deviceToken?: string;  // Local only
}
```

**Group:**
```typescript
interface Group {
  id: string;
  name: string;
  members: GroupMember[];
  createdAt: string;
}
```
- NO admin role - all members equal

**VoiceMessage:**
```typescript
interface VoiceMessage {
  id: string;
  groupID: string;
  senderID: string;
  audioURL: string;              // S3 URL for streaming
  duration: number;              // seconds
  timestamp: string;
  expiresAt: string;
  transcript: string | null;     // Nullable for MVP
  playedBy: string[];            // Array of userIDs
  createdAt: string;
}
```
- NO caching fields (localAudioURL, isDownloading, etc.)

---

## Project Structure

```
mobile/
├── App.tsx
├── app.json
├── package.json
├── ios/                         # Native iOS code (auto-generated)
├── android/                     # Native Android code (auto-generated)
├── src/
│   ├── types/
│   │   ├── User.ts
│   │   ├── Group.ts
│   │   ├── VoiceMessage.ts
│   │   └── api.ts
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
│   │   └── GroupCard.tsx
│   ├── stores/                  # Zustand
│   │   ├── authStore.ts
│   │   ├── groupStore.ts
│   │   └── audioStore.ts
│   ├── services/
│   │   ├── api.ts               # Axios client
│   │   ├── auth.ts              # Firebase wrapper
│   │   ├── audioRecorder.ts
│   │   ├── audioPlayer.ts       # Track player wrapper
│   │   ├── storage.ts           # Secure storage
│   │   └── notifications.ts
│   ├── navigation/
│   │   └── AppNavigator.tsx
│   └── utils/
└── playback-service.ts          # Background audio service
```

**No database, No cache** (Simple, streaming only)

---

## Core User Flows

### 1. Authentication (Firebase SDK)
```
LoginScreen → Enter phone → Firebase sends SMS
PhoneVerificationScreen → Enter code → Firebase verifies
Exchange Firebase token → Backend JWT → Store in secure-store
→ GroupListScreen
```

### 2. Recording Flow (Minimal)
```
Tap record → RecordingScreen (modal)
Show timer, Cancel, Stop/Send buttons
On stop → Upload to S3 → Create message record → Dismiss
NO preview, NO pause, NO waveform for MVP
```

### 3. Play All (Key Feature!)
```
GroupChatScreen → "Play All (X min)" button
Tap → Fetch unheard (GET /groups/:id/unheard)
PlayAllScreen (FULL SCREEN) → react-native-track-player
Auto-play sequentially → Mark as played after each
✅ Background playback works
✅ Lock screen controls work
✅ Handle interruptions (phone calls) → Resume after
```

### 4. Push Notifications
```
Register device token (POST /notifications/register)
Receive: "New voice message from [phone number]"
Tap → Navigate to group and Play All
```

---

## API Client Endpoints (11 total)

**Authentication (1):**
- POST /auth - Exchange Firebase token for JWT

**Groups (5):**
- POST /groups - Create group
- GET /groups - List user's groups
- GET /groups/:id - Get group details
- PUT /groups/:id/members - Add/remove members
- DELETE /groups/:id/members/:userId - Leave group

**Messages (5):**
- POST /messages/upload - Get presigned S3 URL
- POST /messages - Create message record
- GET /groups/:groupId/messages - List messages for UI
- GET /groups/:groupId/unheard - **Play All endpoint** (unheard only)
- PUT /messages/:id/played - Mark as played

---

## Key Implementation Notes

**No Local Caching:**
```typescript
// Every screen fetches fresh data on mount
function GroupListScreen() {
  const [groups, setGroups] = useState<Group[]>([]);

  useEffect(() => {
    async function load() {
      const groups = await api.fetchGroups();  // No cache
      setGroups(groups);
    }
    load();
  }, []);
}
```

**Zustand State Management:**
```typescript
// stores/authStore.ts
export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  token: null,
  login: (user, token) => set({ user, token }),
  logout: () => set({ user: null, token: null }),
}));

// Usage in component
function ProfileScreen() {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  return <Button onPress={logout} title="Logout" />;
}
```

**Streaming Audio with track-player:**
```typescript
import TrackPlayer from 'react-native-track-player';

// Play All streams directly from S3
async function playAll(messages: VoiceMessage[]) {
  const tracks = messages.map(msg => ({
    id: msg.id,
    url: msg.audioURL,  // S3 URL - streams directly!
    title: `Message from ${msg.senderPhone}`,
    duration: msg.duration,
  }));

  await TrackPlayer.reset();
  await TrackPlayer.add(tracks);
  await TrackPlayer.play();  // Background playback works!
}
```

**Audio Recording Settings:**
```typescript
const audioSet = {
  AudioEncoderAndroid: 'aac',
  AVEncoderAudioQualityKeyIOS: 'medium',
  AVNumberOfChannelsKeyIOS: 1,  // Mono
  AVFormatIDKeyIOS: 'aac',
  AVSampleRateKeyIOS: 44100,
  AudioEncodingBitRateAndroid: 32000,  // 32 kbps
};
```

---

## Testing Strategy

**8-10 Integration Tests (Critical Paths Only):**
- Auth flow (2 tests)
- Group management (2 tests)
- Recording & sending (2 tests)
- Play All feature (3 tests)
- Push notifications (1 test)

**Using:** Jest + Detox (E2E testing for React Native)

**NO unit tests for MVP** - Simple architecture doesn't require isolated testing

**Philosophy:** "If a user wouldn't notice it broke, don't test it"

---

## What's NOT in MVP (Post-Launch)

**Features:**
- ❌ Individual message playback (Play All only for MVP)
- ❌ Transcription display
- ❌ Dark mode (light mode only)
- ❌ Waveform visualization
- ❌ Message seeking/scrubbing
- ❌ Playback speed control
- ❌ User profiles/avatars
- ❌ Contacts permission (manual phone entry only)

**Technical:**
- ❌ Local data caching
- ❌ Offline mode
- ❌ Redux (using Zustand instead)
- ❌ Custom design system
- ❌ Local audio downloads

---

## Permissions (Just-in-Time)

**Microphone:**
- When: User taps record button first time
- Message: "After the Tone needs access to your microphone to record voice messages."

**Notifications:**
- When: After successful authentication
- Message: "Get notified when you receive new voice messages from your groups."

---

## Backend Alignment

| Aspect | Backend | Mobile | Aligned? |
|--------|---------|--------|----------|
| **Caching** | No Redis | No local cache | ✅ YES |
| **Source of Truth** | MongoDB | Backend API | ✅ YES |
| **Offline Support** | Not designed | Requires network | ✅ YES |
| **Auth** | Firebase + JWT | Firebase SDK → JWT | ✅ YES |
| **Audio Storage** | S3 | Stream from S3 | ✅ YES |
| **Message Expiry** | 48h TTL | Fetch fresh | ✅ YES |
| **State Tracking** | playedBy[] | Backend tracks | ✅ YES |
| **Admin Role** | None | None | ✅ YES |
| **Testing** | 12 integration | 8-10 integration | ✅ YES |
| **Language** | TypeScript | TypeScript | ✅ YES |

---

## Quick Decision Lookup

Need to know if we're using...
- Redux? **No (Zustand)**
- Database? **No (expo-secure-store + AsyncStorage only)**
- Local caching? **No (stream on-demand)**
- Individual playback? **No (Play All only for MVP)**
- Background playback? **YES (essential for UX)**
- Dark mode? **No (light mode only)**
- Custom design? **No (RN defaults)**
- Waveform? **No (post-MVP)**
- Transcripts? **No (post-MVP)**
- Audio cache? **No (track-player handles buffering)**
- Swift/SwiftUI? **No (React Native + TypeScript)**

Everything is simplified for MVP. Add complexity post-launch only if needed.

---

## Firebase Setup Required

**Before implementation:**
1. ✅ Create Firebase project (already done)
2. ✅ Enable Authentication → Phone provider (already done)
3. Download google-services.json (Android) and GoogleService-Info.plist (iOS)
4. ✅ Set up Firebase Admin SDK on backend (for token verification)
5. Install @react-native-firebase/app and @react-native-firebase/auth
6. Run `npx pod-install` for iOS

---

## Apple Developer Account

**Status:** Delayed payment until Day 6-7 (before push notifications)
- App Name: **"After the Tone"**
- Bundle ID: **com.kylewchu.afterthetone**
- Need $99/year for:
  - Push notifications (APNs)
  - TestFlight
  - App Store submission

---

## Next Steps for Implementation

1. **Setup:** Create Expo app, eject to bare React Native
2. **Install Dependencies:** track-player, audio-recorder-player, Firebase, etc.
3. **Types:** User, Group, VoiceMessage (3 files)
4. **Stores:** authStore, groupStore, audioStore (Zustand)
5. **Services:** API client → Auth → Audio recorder → Audio player
6. **Screens:** Auth → Groups → Recording → Play All
7. **Tests:** 8-10 Detox tests for critical paths
8. **Polish:** Error handling, loading states, permissions

---

## Important Files

- **Full Architecture:** `Phase0B-iOS-Architecture.md` (detailed flows and decisions)
- **Backend Summary:** `Phase0B-Backend-API-Architecture-SUMMARY.md` (API contracts)
- **MVP Scope:** `MVP-Bare-Bones-Definition.md` (the north star)
- **Task Breakdown:** `02-TASK-BREAKDOWN.md` (all 76 tasks)

---

**Last Updated:** 2025-11-13
**Status:** ✅ Updated for React Native
