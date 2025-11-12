# Phase 0B: iOS Architecture Planning

**Status:** 🚧 IN PROGRESS

**Goal:** Build the absolute bare bones MVP iOS app - register, create groups, record/send messages, Play All chronologically. Nothing more.

**See:** [MVP-Bare-Bones-Definition.md](./MVP-Bare-Bones-Definition.md) for what we're actually building.

---

## Overview

Native iOS voice messaging app - **MVP focus: users can send voice messages to groups and play them all chronologically.**

**MVP Tech Stack (Simplified):**
- Swift 5.9+
- SwiftUI (simple architecture, no MVVM/TCA complexity)
- AVFoundation for audio
- URLSession for networking
- **Firebase Authentication SDK** for phone verification
- UserNotifications for push
- UserDefaults for minimal local storage

**Post-MVP (Not Now):**
- ~~Core Data~~ - Too complex for MVP
- ~~SwiftData~~ - Not needed yet
- ~~Fancy architecture patterns~~ - Simple SwiftUI only
- ~~Background playback~~ - Foreground only
- ~~Local audio caching~~ - Stream on-demand
- ~~Dark mode~~ - Light mode only

---

## Architecture Decisions Needed

### 1. Architecture Pattern

**Options:**
- [ ] **MVVM** (Model-View-ViewModel) - Standard with SwiftUI
- [ ] **TCA** (The Composable Architecture) - More complex, testable
- [x] **Simple SwiftUI** (Views + Services) - Fastest for MVP

**Questions:**
- How important is testability vs speed?
  - **Answer:** Speed is priority. 8-10 UI tests for critical paths only.
- Team experience with patterns?
  - **Answer:** Solo developer, learning AVFoundation already.
- Complexity trade-offs?
  - **Answer:** Can refactor to MVVM post-MVP if needed.

**Decision:** ✅ **Simple SwiftUI (Views + Services)**

**Reasoning:**
- Matches MVP philosophy ("No fancy architecture patterns")
- Fastest path to 2-3 week launch
- Backend chose monolithic Express (same simplicity philosophy)
- Solo side project - realistic scope
- Can refactor post-MVP if app scales

**Structure:**
```
Views/
├── Auth/
│   ├── LoginView.swift              # View + logic together
│   └── PhoneVerificationView.swift
├── Groups/
│   ├── GroupListView.swift
│   ├── CreateGroupView.swift
│   └── GroupChatView.swift
├── Messages/
│   ├── RecordingView.swift
│   └── PlayAllView.swift

Services/
├── APIClient.swift                   # All API calls
├── FirebaseAuthService.swift        # Wraps Firebase SDK
├── AudioRecorder.swift              # Recording logic
├── AudioPlayer.swift                # Playback logic
└── KeychainManager.swift            # Token storage
```

---

### 2. Data Persistence

**Options:**
- [ ] **Core Data** - Full ORM, complex
- [ ] **SwiftData** - New iOS 17+, simpler
- [ ] **Realm** - Third-party, good for sync
- [x] **Keychain + UserDefaults** - Minimal persistence for MVP

**Questions:**
- How much data to store locally?
  - **Answer:** Minimal - auth tokens only. Backend is source of truth.
- Offline support required for MVP?
  - **Answer:** NO - MVP explicitly requires network connection.
- iOS version target (17+ or earlier)?
  - **Answer:** iOS 17+ only (already decided).

**Decision:** ✅ **Keychain + UserDefaults Only (NO local database, NO caching)**

**Reasoning:**
- Matches backend decision: No Redis cache, MongoDB is source of truth
- MVP says "No local caching - Stream audio on-demand"
- Simplest implementation for 2-3 week timeline
- Messages expire after 48 hours - caching is pointless
- Network required anyway for audio streaming
- Can add caching post-MVP if performance issues arise

**What to Store:**

**Keychain (secure):**
- ✅ JWT token (30-day expiration from backend)
- ✅ User ID

**UserDefaults (minimal app state):**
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
```swift
// Every view fetches fresh data from backend
GroupListView.onAppear {
    groups = try await APIClient.fetchGroups()  // No cache
}

GroupChatView.onAppear {
    messages = try await APIClient.fetchMessages(groupID)  // No cache
}

PlayAllView.onAppear {
    unheard = try await APIClient.fetchUnheardMessages(groupID)  // No cache
    // Stream audio from S3 URLs directly, no download
}
```

---

### 3. Network Layer

**Options:**
- [ ] **URLSession** directly (built-in, simple)
- [ ] **Alamofire** (popular library, more features)
- [x] **async/await** with URLSession (modern Swift)

**Decision:** ✅ **URLSession with async/await**

**Reasoning:**
- Native (no third-party dependencies)
- Modern Swift concurrency
- Clean, simple code for MVP
- Sufficient for all API needs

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

**Implementation:**
```swift
// Play All: Stream messages sequentially
class PlayAllViewModel: ObservableObject {
    func startPlayAll(messages: [VoiceMessage]) async {
        for message in messages {
            // Stream directly from S3 URL (no download)
            let playerItem = AVPlayerItem(url: message.audioURL)
            queuePlayer.insert(playerItem, after: nil)
        }
        queuePlayer.play()
    }
}
```

**No AudioCache service needed for MVP.**

---

## App Structure

### Project Organization

```
VoiceApp/
├── VoiceApp.swift              # App entry point
├── Models/
│   ├── User.swift
│   ├── Group.swift
│   ├── VoiceMessage.swift
│   └── APIModels.swift         # Request/response types
├── Views/
│   ├── Auth/
│   │   ├── LoginView.swift
│   │   └── PhoneVerificationView.swift
│   ├── Groups/
│   │   ├── GroupListView.swift
│   │   ├── CreateGroupView.swift
│   │   └── GroupChatView.swift
│   ├── Messages/
│   │   ├── MessageRowView.swift
│   │   ├── RecordingView.swift
│   │   └── PlayAllView.swift
│   └── Shared/
│       └── Components/
├── Services/
│   ├── APIClient.swift
│   ├── FirebaseAuthService.swift  # Wraps Firebase SDK
│   ├── AudioRecorder.swift
│   ├── AudioPlayer.swift          # For Play All streaming
│   ├── NotificationManager.swift
│   └── KeychainManager.swift
├── Utils/
│   ├── Extensions/
│   ├── Constants.swift
│   └── Logger.swift
└── Resources/
    ├── Assets.xcassets
    └── Info.plist
```

**Notes:**
- No ViewModels folder (Simple SwiftUI - logic in views)
- No AudioCache.swift (streaming only, no caching)
- Single target for MVP (no modularization yet)
- Dependencies via Swift Package Manager (Firebase SDK)

---

## Data Models

### User Model

```swift
struct User: Codable, Identifiable {
    let id: String  // userID from backend
    let phoneNumber: String
    let createdAt: Date

    // Local only (not from backend)
    var deviceToken: String?
}
```

**Decision:** ✅ **No displayName for MVP**
- Backend schema has no displayName field
- Display phone number in UI
- Can add displayName post-MVP if needed

---

### Group Model

```swift
struct Group: Codable, Identifiable {
    let id: String  // groupID
    var name: String
    var members: [GroupMember]
    let createdAt: Date
}

struct GroupMember: Codable, Identifiable {
    let id: String  // userID
    let phoneNumber: String
    let joinedAt: Date
}
```

**Decision:** ✅ **No admin role - all members equal**
- Backend has no admin role (decision #148)
- All members can add/remove others
- No displayName field (not in backend schema)
- Fetch members on-demand (no local cache)

---

### VoiceMessage Model

```swift
struct VoiceMessage: Codable, Identifiable {
    let id: String  // messageID
    let groupID: String
    let senderID: String
    let audioURL: URL  // S3 URL for streaming
    let duration: TimeInterval
    let timestamp: Date
    let expiresAt: Date
    var transcript: String?  // Nullable for MVP
    var playedBy: [String]  // Array of userIDs
    let createdAt: Date

    // Computed property
    var isPlayedByMe: Bool {
        // Check if current user ID is in playedBy array
        guard let currentUserID = KeychainManager.shared.getUserID() else { return false }
        return playedBy.contains(currentUserID)
    }
}
```

**Decision:** ✅ **No caching fields - stream only**
- Removed: localAudioURL, isDownloading, downloadProgress
- Backend tracks playedBy[] array
- Transcript is nullable String (post-MVP feature)
- Stream audio directly from S3 URLs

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
```swift
import FirebaseAuth

// Send verification code
PhoneAuthProvider.provider().verifyPhoneNumber(phoneNumber, uiDelegate: nil) { verificationID, error in
  if let error = error {
    // Handle error
    return
  }
  // Save verificationID for next step
  UserDefaults.standard.set(verificationID, forKey: "authVerificationID")
}

// Verify code entered by user
let verificationID = UserDefaults.standard.string(forKey: "authVerificationID")
let credential = PhoneAuthProvider.provider().credential(
  withVerificationID: verificationID!,
  verificationCode: code
)

Auth.auth().signIn(with: credential) { authResult, error in
  if let error = error {
    // Handle error
    return
  }

  // Get Firebase ID token
  authResult?.user.getIDToken { idToken, error in
    // Send idToken to our backend
    // Backend will verify and issue our JWT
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

**AVQueuePlayer Implementation:**
```swift
struct PlayAllView: View {
    @State private var messages: [VoiceMessage] = []
    @State private var currentIndex = 0
    @State private var queuePlayer: AVQueuePlayer?

    func startPlayAll() async {
        // Stream directly from S3 URLs
        let playerItems = messages.map { message in
            AVPlayerItem(url: message.audioURL)  // No localAudioURL, just stream
        }

        queuePlayer = AVQueuePlayer(items: playerItems)

        // Observe when each message finishes
        NotificationCenter.default.addObserver(
            forName: .AVPlayerItemDidPlayToEndTime,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            await self?.onMessageFinished()
        }

        queuePlayer?.play()
    }

    func onMessageFinished() async {
        // Mark current message as played
        let messageID = messages[currentIndex].id
        try? await APIClient.shared.markAsPlayed(messageID)

        currentIndex += 1
    }
}
```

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

### APIClient

```swift
class APIClient {
    private let baseURL = "https://api.yourapp.com"
    private let session = URLSession.shared

    // Auth
    func register(phoneNumber: String, displayName: String) async throws -> AuthResponse
    func login(phoneNumber: String, code: String) async throws -> AuthResponse

    // Groups
    func fetchGroups() async throws -> [Group]
    func createGroup(name: String, memberPhoneNumbers: [String]) async throws -> Group
    func fetchGroup(id: String) async throws -> Group

    // Messages
    func fetchMessages(groupID: String) async throws -> [VoiceMessage]
    func fetchUnheardMessages(groupID: String) async throws -> UnheardResponse
    func getUploadURL(groupID: String, duration: TimeInterval) async throws -> UploadURLResponse
    func createMessage(messageID: String, groupID: String, audioURL: String, duration: TimeInterval) async throws -> VoiceMessage
    func markAsPlayed(messageID: String) async throws

    // Notifications
    func registerDeviceToken(_ token: String) async throws
}
```

**Questions:**
- Error handling strategy?
- Retry logic for failed requests?
- Request/response logging?
- Token refresh handling?

---

### AudioRecorder

```swift
class AudioRecorder: NSObject, ObservableObject {
    @Published var isRecording = false
    @Published var recordingTime: TimeInterval = 0

    private var audioRecorder: AVAudioRecorder?
    private var timer: Timer?

    func startRecording() throws { }
    func stopRecording() -> URL? { }
    func cancelRecording() { }

    private func setupAudioSession() throws { }
}
```

**Questions:**
- Audio session configuration?
- Handle interruptions (phone calls)?
- Background recording?
- File cleanup strategy?

---

### AudioPlayer

```swift
class AudioPlayer: NSObject, ObservableObject {
    @Published var isPlaying = false
    @Published var currentTime: TimeInterval = 0
    @Published var duration: TimeInterval = 0

    private var player: AVAudioPlayer?

    func play(url: URL) throws { }
    func pause() { }
    func stop() { }
    func seek(to time: TimeInterval) { }
}
```

---

### AudioCache

```swift
class AudioCache {
    private let cacheDirectory: URL
    private let maxCacheSize: Int64 = 100 * 1024 * 1024  // 100 MB

    func cacheAudio(from url: URL, messageID: String) async throws -> URL
    func getCachedAudio(messageID: String) -> URL?
    func removeCachedAudio(messageID: String) throws
    func clearExpiredCache() throws
    func getCacheSize() -> Int64
}
```

**Questions:**
- Cache eviction policy (LRU, size-based, time-based)?
- Pre-cache strategy for "Play All"?
- Cache storage location (Caches vs Documents)?

---

### KeychainManager

```swift
class KeychainManager {
    static let shared = KeychainManager()

    func saveToken(_ token: String) throws
    func getToken() -> String?
    func deleteToken() throws

    func saveUserID(_ userID: String) throws
    func getUserID() -> String?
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

## Open Questions Summary

1. ✅ **Auth:** Firebase Authentication SDK (DECIDED)
2. ✅ **Architecture:** Simple SwiftUI (Views + Services) - Fastest for MVP (DECIDED)
3. ✅ **Persistence:** Keychain + UserDefaults only, NO local database (DECIDED)
4. ✅ **Audio Caching:** NONE - Stream from S3 on-demand (DECIDED per MVP)
5. ❌ **Background Playback:** Required for MVP or post-launch? (POST-MVP - Confirmed)
6. ✅ **Permissions:** Just-in-time requests (mic on first record, notifications after auth) (DECIDED)
7. ✅ **Testing:** 8-10 UI tests for critical paths only (DECIDED)
8. ✅ **Design:** iOS default components, system colors, light mode only (DECIDED)
9. ✅ **iOS Version:** iOS 17+ only (DECIDED per MVP)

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
