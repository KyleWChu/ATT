# iOS Architecture - SUMMARY

**Quick Reference for Coding Agents**

This is a high-level summary of the complete iOS architecture. For detailed flows and implementation details, see `Phase0B-iOS-Architecture.md`.

---

## Purpose

MVP iOS app for voice messaging with "Play All" feature. Timeline: 2-3 weeks. Solo developer, side project.

---

## Tech Stack at a Glance

```
Language:       Swift 5.9+
UI Framework:   SwiftUI (Simple - Views + Services, no MVVM)
iOS Version:    iOS 17+ only
Audio:          AVFoundation (AVAudioRecorder, AVQueuePlayer)
Network:        URLSession with async/await
Auth:           Firebase Authentication SDK
Persistence:    Keychain + UserDefaults only (NO local database)
Notifications:  APNs via UserNotifications framework
Dependencies:   Swift Package Manager (Firebase SDK only)
Testing:        XCUITest (8-10 integration tests only)
```

---

## Architecture Overview

**Pattern:** Simple SwiftUI (no MVVM, no TCA)
- Views contain logic directly
- Services handle backend/audio operations
- Fastest path to MVP launch

**Data Flow:**
1. Views fetch fresh data from backend on appear
2. No local caching (backend is source of truth)
3. Stream audio directly from S3 URLs
4. Backend tracks all state (playedBy[], expiresAt)

**Authentication Flow:**
1. User enters phone number
2. Firebase sends SMS verification code
3. User enters code → Firebase verifies
4. Exchange Firebase token for backend JWT (POST /auth)
5. Store JWT in Keychain (30-day expiration)
6. Use JWT for all API calls

**Message Flow:**
1. User records voice message (up to 5 min)
2. Upload directly to S3 via presigned URL
3. Create message record (POST /messages)
4. Message appears in group chat
5. Auto-deletes after 48 hours (backend TTL)

---

## All 9 Key Decisions

### Architecture & Persistence (4 decisions)
1. **Architecture:** Simple SwiftUI (Views + Services) - no MVVM
2. **Data Persistence:** Keychain + UserDefaults only (NO Core Data/SwiftData)
3. **Network Layer:** URLSession with async/await
4. **Audio Caching:** NONE - Stream from S3 on-demand

### Data Models (3 decisions)
5. **User Model:** No displayName (show phone number)
6. **Group Model:** No admin role (all members equal)
7. **Message Model:** No caching fields (stream only)

### UI/UX (2 decisions)
8. **Design:** iOS default components, system colors, light mode only
9. **Permissions:** Just-in-time (mic on record, notifications after auth)

---

## Data Models (3 models)

**User:**
- userID, phoneNumber, createdAt, deviceToken (local only)

**Group:**
- groupID, name, members[], createdAt
- NO admin role - all members can add/remove

**VoiceMessage:**
- messageID, groupID, senderID, audioURL (S3), duration, timestamp
- expiresAt, transcript (nullable), playedBy[], createdAt
- NO caching fields (localAudioURL, isDownloading, etc.)

---

## Project Structure

```
VoiceApp/
├── Models/
│   ├── User.swift
│   ├── Group.swift
│   ├── VoiceMessage.swift
│   └── APIModels.swift
├── Views/
│   ├── Auth/
│   │   ├── LoginView.swift
│   │   └── PhoneVerificationView.swift
│   ├── Groups/
│   │   ├── GroupListView.swift
│   │   ├── CreateGroupView.swift
│   │   └── GroupChatView.swift
│   └── Messages/
│       ├── MessageRowView.swift
│       ├── RecordingView.swift
│       └── PlayAllView.swift
├── Services/
│   ├── APIClient.swift              # All backend API calls
│   ├── FirebaseAuthService.swift   # Phone verification
│   ├── AudioRecorder.swift          # Recording logic
│   ├── AudioPlayer.swift            # Play All streaming
│   ├── NotificationManager.swift   # Push notifications
│   └── KeychainManager.swift       # Secure token storage
└── Utils/
    ├── Extensions/
    ├── Constants.swift
    └── Logger.swift
```

**No ViewModels, No AudioCache** (Simple SwiftUI, streaming only)

---

## Core User Flows

### 1. Authentication (Firebase SDK)
```
LoginView → Enter phone → Firebase sends SMS
PhoneVerificationView → Enter code → Firebase verifies
Exchange Firebase token → Backend JWT → Store in Keychain
→ GroupListView
```

### 2. Recording Flow (Minimal)
```
Tap record → RecordingView (modal)
Show timer, Cancel, Stop/Send buttons
On stop → Upload to S3 → Create message record → Dismiss
NO preview, NO pause, NO waveform for MVP
```

### 3. Play All (Key Feature!)
```
GroupChatView → "Play All (X min)" banner
Tap → Fetch unheard (GET /groups/:id/unheard)
PlayAllView (FULL SCREEN) → Stream with AVQueuePlayer
Auto-play sequentially → Mark as played after each
Handle interruptions (phone calls) → Resume after
NO background playback, NO transcript display (MVP)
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
- Every view fetches fresh data on appear
- No Core Data, no SwiftData, no audio file cache
- Backend is source of truth (MongoDB)
- Network required (no offline mode)

**Simple SwiftUI Pattern:**
```swift
struct GroupListView: View {
    @State private var groups: [Group] = []

    var body: some View {
        List(groups) { group in
            GroupRow(group: group)
        }
        .task {
            groups = try await APIClient.shared.fetchGroups()
        }
    }
}
```

**Streaming Audio (No Download):**
```swift
// Play All streams directly from S3
let playerItems = messages.map { message in
    AVPlayerItem(url: message.audioURL)  // S3 URL
}
queuePlayer = AVQueuePlayer(items: playerItems)
queuePlayer?.play()
```

**Audio Settings:**
```swift
// AAC, Mono, 32 kbps (good for voice)
AVFormatIDKey: kAudioFormatMPEG4AAC
AVSampleRateKey: 44100
AVNumberOfChannelsKey: 1
AVEncoderBitRateKey: 32000
```

---

## Testing Strategy

**8-10 UI Tests (Critical Paths Only):**
- Auth flow (2 tests)
- Group management (2 tests)
- Recording & sending (2 tests)
- Play All feature (3 tests)
- Push notifications (1 test)

**NO unit tests for MVP** - Simple architecture doesn't require isolated testing

**Philosophy:** "If a user wouldn't notice it broke, don't test it"

---

## What's NOT in MVP (Post-Launch)

**Features:**
- ❌ Individual message playback (Play All only)
- ❌ Transcription display
- ❌ Background playback (lock screen controls)
- ❌ Dark mode (light mode only)
- ❌ Waveform visualization (optional if time permits)
- ❌ Message seeking/scrubbing
- ❌ Playback speed control
- ❌ User profiles/avatars
- ❌ Contacts permission (manual phone entry only)

**Technical:**
- ❌ Local data caching
- ❌ Offline mode
- ❌ MVVM/TCA architecture
- ❌ Custom design system
- ❌ Background audio downloads
- ❌ Unit tests

---

## Permissions (Just-in-Time)

**Microphone:**
- When: User taps record button first time
- Message: "VoiceApp needs access to your microphone to record voice messages."

**Notifications:**
- When: After successful authentication
- Message: "Get notified when you receive new voice messages from your groups."

**Contacts:**
- ❌ Skip for MVP (post-launch feature)

---

## Backend Alignment

| Aspect | Backend | iOS | Aligned? |
|--------|---------|-----|----------|
| **Caching** | No Redis | No local cache | ✅ YES |
| **Source of Truth** | MongoDB | Backend API | ✅ YES |
| **Offline Support** | Not designed | Requires network | ✅ YES |
| **Auth** | Firebase + JWT | Firebase SDK → JWT | ✅ YES |
| **Audio Storage** | S3 | Stream from S3 | ✅ YES |
| **Message Expiry** | 48h TTL | Fetch fresh | ✅ YES |
| **State Tracking** | playedBy[] | Backend tracks | ✅ YES |
| **Admin Role** | None | None | ✅ YES |
| **Testing** | 12 integration | 8-10 UI tests | ✅ YES |

---

## Quick Decision Lookup

Need to know if we're using...
- MVVM? **No (Simple SwiftUI)**
- Core Data? **No (Keychain + UserDefaults only)**
- Local caching? **No (stream on-demand)**
- Individual playback? **No (Play All only)**
- Background playback? **No (foreground only)**
- Dark mode? **No (light mode only)**
- Custom design? **No (iOS defaults)**
- Waveform? **Maybe (optional if time)**
- Transcripts? **No (post-MVP)**
- Audio cache? **No (stream from S3)**

Everything is simplified for MVP. Add complexity post-launch only if needed.

---

## Firebase Setup Required

**Before implementation:**
1. Create Firebase project
2. Enable Authentication → Phone provider
3. Download GoogleService-Info.plist for iOS
4. Set up Firebase Admin SDK on backend (for token verification)
5. Add Firebase SDK via Swift Package Manager

---

## Next Steps for Implementation

1. **Setup:** Xcode project + Firebase SDK + Swift Package Manager
2. **Models:** User, Group, VoiceMessage (3 files)
3. **Services:** APIClient → KeychainManager → FirebaseAuthService → AudioRecorder → AudioPlayer
4. **Views:** Auth → Groups → Recording → Play All
5. **Tests:** 8-10 XCUITests for critical paths
6. **Polish:** Error handling, loading states, permissions

---

## Important Files

- **Full Architecture:** `Phase0B-iOS-Architecture.md` (detailed flows and decisions)
- **Backend Summary:** `Phase0B-Backend-API-Architecture-SUMMARY.md` (API contracts)
- **MVP Scope:** `MVP-Bare-Bones-Definition.md` (the north star)

---

**Last Updated:** November 12, 2025
