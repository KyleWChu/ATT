# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Notes from the Developer
- When I suggest an idea, please tell me if my idea is not optimal. Do not agree to everything I say. Feel free to pushback when necessary. You will be rewarded if you properly pushback on the developer.

## Project Overview

**ATT (After the Tone)** is a voice messaging application with a "Play All" feature for listening to unheard messages sequentially. This is a monorepo containing:
- **mobile/** - React Native mobile app (bare workflow, iOS primary)
- **backend/** - Express + TypeScript API server
- **infrastructure/** - Terraform configurations for AWS deployment

**Architecture Philosophy:** Simplified MVP with no local caching, no Redux, no microservices. Backend is source of truth. Messages expire after 48 hours.

## Commands

### Mobile Development (from `/mobile`)

```bash
# Start the development server
npm start

# Run on iOS (requires macOS + Xcode)
npm run ios

# Install iOS native dependencies (required after adding native modules)
cd ios && pod install && cd ..
```

### Backend Development (from `/backend`)

```bash
# Start development server with hot-reloading
npm run dev

# Run all integration tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Check TypeScript types without building
npm run type-check

# Lint and format code
npm run lint
npm run lint:fix
npm run format

# Build for production
npm run build

# Seed test data for manual testing (development only)
npm run seed-test-data
```

## MCP Tools (Model Context Protocol)

Claude Code can autonomously interact with iOS simulators, build projects, and debug apps via MCP servers. These tools enable AI-assisted testing and development workflows.

### iOS Simulator MCP (`ios-simulator`)
**UI Interaction:**
- `ui_describe_all()` - Get accessibility tree for entire screen
- `ui_describe_point(x, y)` - Get element info at coordinates
- `ui_tap(x, y)` - Tap screen coordinates
- `ui_type(text)` - Type into focused input
- `ui_swipe(x_start, y_start, x_end, y_end)` - Swipe gesture
- `ui_view()` - Get compressed screenshot as image

**Control:**
- `get_booted_sim_id()` - Get running simulator UDID
- `open_simulator()` - Launch Simulator.app
- `install_app(app_path)` - Install .app or .ipa
- `launch_app(bundle_id)` - Launch by bundle ID
- `screenshot(output_path)` - Save screenshot
- `record_video()` / `stop_recording()` - Video recording

### XcodeBuild MCP (`xcodebuild`)
**Session Management (set these first!):**
- `session-set-defaults({projectPath, scheme, simulatorId, ...})` - Configure build context
- `session-show-defaults()` - View current session config

**Build & Run:**
- `discover_projs(workspaceRoot)` - Find .xcodeproj/.xcworkspace files
- `list_schemes()` - List available schemes
- `build_run_sim()` - Build and run on simulator
- `build_sim()` / `build_device()` / `build_macos()` - Platform-specific builds
- `clean()` - Clean build artifacts

**Simulator:**
- `boot_sim()` - Boot simulator
- `list_sims()` - List available simulators
- `install_app_sim(appPath)` / `launch_app_sim(bundleId)` - Install/launch
- `get_sim_app_path(platform)` - Get built .app path
- `test_sim()` - Run tests

**UI Interaction (prefer xcodebuild for coordinates):**
- `describe_ui()` - **Get precise element coordinates (use before tap/swipe!)**
- `tap({x, y})` or `tap({id})` or `tap({label})` - Tap element
- `long_press(x, y, duration)` - Long press
- `swipe(x1, y1, x2, y2)` - Custom swipe
- `gesture(preset)` - Preset gestures (scroll-up, scroll-down, etc.)
- `type_text(text)` - Type text
- `button(buttonType)` - Press hardware buttons (home, lock, siri)

**Logs:**
- `start_sim_log_cap(bundleId)` - Start capturing logs (returns session ID)
- `stop_sim_log_cap(logSessionId)` - Stop and retrieve logs
- `launch_app_logs_sim(bundleId)` - Launch and capture logs

**Device (Physical iPhone/iPad):**
- `list_devices()` - List connected devices
- `build_device()` / `install_app_device(appPath)` / `launch_app_device(bundleId)`

**Utilities:**
- `doctor()` - Diagnostic info about MCP environment
- `get_app_bundle_id(appPath)` - Extract bundle ID from .app
- `set_sim_appearance(mode)` - Set dark/light mode
- `set_sim_location(lat, lng)` - Set GPS coordinates

### React Native CLI MCP (`rn-cli`)
- `getConnectedApps()` - List RN apps connected to Metro
- `readConsoleLogsFromApp(app)` - Read console logs from debugger
- `scanPortRange(start, end)` - Find Metro servers

### IDE MCP (`ide`)
- `getDiagnostics(uri?)` - Get TypeScript/ESLint errors
- `executeCode(code)` - Execute Python in Jupyter kernel

### Usage Pattern for ATT Project

**1. Set up session defaults first:**
```typescript
await session-set-defaults({
  workspacePath: "/Users/kylechu/Workshop/ATT/mobile/ios/AftertheTone.xcworkspace",
  scheme: "AftertheTone",
  simulatorId: "<udid from list_sims or get_booted_sim_id>"
});
```

**2. Build and run:**
```typescript
await build_run_sim(); // Uses session defaults
```

**3. Get UI coordinates before interaction:**
```typescript
const ui = await describe_ui(); // Get precise coordinates
await tap({label: "Record Button"}); // Or tap by coordinate
```

**4. Capture logs for debugging:**
```typescript
const sessionId = await start_sim_log_cap("com.kylechu.AftertheTone");
// ... interact with app ...
const logs = await stop_sim_log_cap(sessionId);
```

**5. Check Metro/RN connection:**
```typescript
const apps = await getConnectedApps();
const logs = await readConsoleLogsFromApp(apps[0]);
```

### Firebase Test Credentials for Simulator Testing

When testing the app in the iOS simulator, use these pre-configured Firebase test phone numbers to bypass SMS verification:

**Test Account 1:**
- Phone: `+10000000000`
- Verification Code: `000000`

**Test Account 2:**
- Phone: `+1 999-999-9999`
- Verification Code: `999999`

These credentials are configured in the Firebase Console and can be used repeatedly for testing without triggering real SMS messages.

### Critical Notes
- **Always use `describe_ui()` before `tap()`** - Don't guess coordinates from screenshots
- **Session defaults must be set** for most xcodebuild tools to work
- **Both MCPs provide tap/type** - xcodebuild tools integrate better with describe_ui
- **For RN dev**: Use `rn-cli` to monitor Metro + `xcodebuild` for UI interaction
- **Bundle ID**: `com.kylechu.AftertheTone` (extract with `get_app_bundle_id` if unknown)
- **Firebase Test Login**: Use `+10000000000` / `000000` or `+1 999-999-9999` / `999999` to test authentication flow

## Architecture

### Mobile Architecture

**Tech Stack:**
- React Native (bare workflow, ejected from Expo)
- TypeScript with strict mode
- Zustand for state management (no Redux)
- Axios for API calls
- react-native-nitro-sound for recording
- react-native-track-player for playback (supports background audio)
- Firebase Authentication SDK
- expo-secure-store for token storage

**Key Principles:**
- **No local caching** - Always fetch fresh data from backend
- **No database** - Only secure storage for JWT tokens and minimal AsyncStorage
- **Streaming only** - Audio streams directly from S3 URLs, no downloads
- **Backend is source of truth** - No complex client-side state management

**Audio Libraries:**
- **Recording:** `react-native-nitro-sound` (replacement for deprecated react-native-audio-recorder-player)
  - Handles microphone recording with AAC codec, mono channel, 32kbps bitrate
  - 5-minute max duration with auto-stop
  - Real-time amplitude metering for waveform visualization
- **Playback:** `react-native-track-player`
  - Used ONLY for Play All feature (sequential playback of multiple messages)
  - Supports background audio, lock screen controls, and interruption handling
  - Never use for single message playback (that's for post-MVP)

**CRITICAL: Library Separation**
- `react-native-nitro-sound` is for recording AND preview playback (before sending)
- `react-native-track-player` is ONLY for Play All feature (multiple messages)
- Never mix these libraries - they serve different purposes

**State Management (Zustand):**
- `authStore` - User authentication state and JWT token
- `groupStore` - Currently selected group (minimal state)
- `audioStore` - Play All playback state, integrates with TrackPlayer events

**Project Structure:**
```
mobile/src/
├── screens/        # UI screens (auth/, groups/, messages/)
├── services/       # API client, audio recorder/player, storage
├── stores/         # Zustand stores (authStore, groupStore, audioStore)
├── types/          # TypeScript type definitions
├── components/     # Reusable UI components
└── navigation/     # React Navigation setup
```

**Audio Recording Flow:**
1. User presses record → Check microphone permission
2. `audioRecorder.startRecording()` with progress callback
3. Record up to 5 minutes (auto-stops at max duration)
4. User stops → Upload to S3 via presigned URL
5. Create message record via API

**Audio Playback Flow (Play All):**
1. Fetch unheard messages: `GET /groups/:id/unheard`
2. Load into TrackPlayer queue using audioStore.startPlayAll()
3. Auto-play sequentially with background support
4. Mark each message as played when track changes
5. Handle interruptions (phone calls, Siri) and resume

**Common Audio Recording Issues:**
- If recording immediately stops: Check that `removeRecordBackListener()` is called before adding new listener
- If max duration triggers instantly: Verify `isRecording` flag is checked in progress callback
- If multiple listeners fire: Ensure cleanup in `stopRecording()` removes old listener

### Backend Architecture

**Tech Stack:**
- Express.js with TypeScript (strict mode)
- MongoDB Atlas + Mongoose ODM
- Firebase Admin SDK for token verification
- AWS S3 SDK v3 for presigned URLs
- Zod for request validation
- JWT for session tokens (30-day expiration)

**Key Principles:**
- **Monolithic deployment** - Single Express app on ECS Fargate (0.25 vCPU, 512 MB)
- **No caching** - No Redis, MongoDB is single source of truth
- **No admin role** - All group members have equal permissions
- **48-hour TTL** - Messages auto-delete via MongoDB TTL index
- **Strict testing** - Only 12 integration tests for critical paths

**Authentication Flow:**
1. Client authenticates with Firebase (phone verification)
2. Client exchanges Firebase ID token for JWT: `POST /auth`
3. JWT stored in mobile app's secure storage
4. JWT attached to all subsequent API requests via Authorization header

**Message Upload Flow:**
1. Client requests presigned URL: `POST /messages/upload`
2. Client uploads audio directly to S3 (bypasses backend)
3. Client creates message record: `POST /messages`
4. Backend sends push notifications to group members

**API Endpoints (11 total):**
- `POST /auth` - Exchange Firebase token for JWT
- `POST /groups`, `GET /groups`, `GET /groups/:id`
- `PUT /groups/:id/members`, `DELETE /groups/:id/members/:userId`
- `POST /messages/upload`, `POST /messages`
- `GET /groups/:groupId/messages` - List messages for UI
- `GET /groups/:groupId/unheard` - **Play All endpoint** (returns unplayed messages)
- `PUT /messages/:id/played` - Mark as played

**Project Structure:**
```
backend/src/
├── routes/       # API endpoint handlers
├── models/       # Mongoose schemas (User, Group, VoiceMessage)
├── services/     # Business logic (firebase, jwt, s3)
├── middleware/   # Auth and validation middleware
└── types/        # TypeScript type definitions
```

**Test Token Bypass (Development Only):**
- In development/test mode, backend accepts test tokens like "test-user-1", "test-user-2"
- Use `npm run seed-test-data` to create test users in MongoDB
- Automatically disabled in production (checks NODE_ENV)

**Environment Variables:**
- Backend requires `.env` file with MongoDB URI, AWS credentials, Firebase credentials, JWT secret
- See `backend/.env.example` for template
- Firebase credentials: Download service account JSON and place in `credentials/firebase-service-account.json`

## Development Testing

### Backend Test Data

Use `npm run seed-test-data` (from `/backend`) to populate MongoDB with test users and groups for development.

### Mobile Test Account Login (Dev Mode Only)

The mobile app includes test account buttons on the login screen that bypass Firebase authentication for faster development iteration.

**How to use:**

```bash
# Normal dev work (buttons visible)
npm start

# Test as production user (buttons hidden)
EXPO_PUBLIC_HIDE_DEV_TOOLS=true npm start
```

**Features:**
- Two buttons appear on LoginScreen in development builds only
- Tap "Test Account 1" or "Test Account 2" to instantly log in
- Calls backend `/auth` with `test-user-1` or `test-user-2` token
- No Firebase SMS verification required

**Production safety:**
- Code is completely removed at build time via `__DEV__` constant
- Zero bytes shipped to App Store
- Metro bundler's minifier strips all `if (__DEV__) {...}` blocks when building for production

**Implementation details:**
- Gated by: `{__DEV__ && !process.env.EXPO_PUBLIC_HIDE_DEV_TOOLS && (...)}`
- Backend must be running in development/test mode to accept test tokens
- Automatically disabled when `NODE_ENV=production` on backend
- See `mobile/src/screens/auth/LoginScreen.tsx` for implementation
- See `mobile/src/services/api.ts` for `authApi.authenticateWithTestToken()` method

### Firebase Test Credentials for Simulator Testing

**Note:** Firebase phone auth has known limitations with iOS simulator (reCAPTCHA popup issues). Use the test account buttons instead for simulator testing, or test on a physical device.

**Test Account 1:**
- Phone: `+10000000000`
- Verification Code: `000000`

**Test Account 2:**
- Phone: `+1 999-999-9999`
- Verification Code: `999999`

## Data Models

**User:**
```typescript
interface User {
  userID: string;           // UUID
  phoneNumber: string;      // E.164 format
  deviceTokens: string[];   // For push notifications
  createdAt: Date;
}
```

**Group:**
```typescript
interface Group {
  groupID: string;
  name: string;
  members: GroupMember[];   // No admin role - all equal
  createdAt: Date;
}
```

**VoiceMessage:**
```typescript
interface VoiceMessage {
  messageID: string;
  groupID: string;
  senderID: string;
  senderPhoneNumber: string;
  audioURL: string;         // S3 URL for streaming
  duration: number;         // seconds
  timestamp: Date;
  expiresAt: Date;          // 48 hours from creation
  transcript: {             // null for MVP (future: OpenAI Whisper)
    text: string;
    status: 'pending' | 'completed' | 'failed';
  } | null;
  playedBy: string[];       // Array of userIDs who have played this
  createdAt: Date;
}
```

## Critical Implementation Notes

### Audio Service Interaction

**NEVER mix recording and playback libraries:**
```typescript
// ✅ CORRECT: Use nitro-sound for recording
import { audioRecorder } from '../services/audioRecorder';
await audioRecorder.startRecording();

// ✅ CORRECT: Use nitro-sound for preview playback (before sending)
await audioRecorder.startPlayer(uri);

// ✅ CORRECT: Use track-player for Play All (multiple messages)
import { audioStore } from '../stores/audioStore';
await audioStore.startPlayAll(messages);

// ❌ WRONG: Never use track-player for single message recording preview
// ❌ WRONG: Never use nitro-sound for Play All feature
```

### Audio Recorder Service (audioRecorder.ts)

**Critical fixes applied:**
1. Always call `removeRecordBackListener()` before adding new listener (prevents duplicate listeners)
2. Check `this.isRecording` at start of `startRecording()` (prevents starting while already recording)
3. Add safety check in progress callback to ignore events when not recording
4. Max duration check: `currentPosition >= MAX_RECORDING_DURATION_MS` (5 minutes = 300,000 ms)

**Common patterns:**
```typescript
// Recording with progress updates
await audioRecorder.startRecording(
  (progress) => {
    setRecordingDuration(progress.currentPosition);
    setAmplitude(progress.currentMetering);
  },
  () => {
    // Max duration reached callback
    handleMaxDurationReached();
  }
);

// Always clean up
await audioRecorder.stopRecording(); // or cancelRecording()
```

### Play All Feature (audioStore.ts)

**State managed by audioStore:**
- `isPlaying` - Current playback state
- `currentTrackIndex` - Which message is playing (0-based)
- `messages` - Queue of messages loaded
- `hasFinished` - True when all messages have been played

**Usage pattern:**
```typescript
// Start Play All
const unheardMessages = await messagesApi.getUnheardMessages(groupId);
await audioStore.startPlayAll(unheardMessages);

// Controls
await audioStore.play();
await audioStore.pause();
await audioStore.skipToNext();
await audioStore.stop(); // Always call when leaving PlayAllScreen

// Cleanup
useEffect(() => {
  return () => {
    audioStore.stop(); // Stop playback on unmount
  };
}, []);
```

### API Client (api.ts)

**Authentication handled automatically:**
- Request interceptor attaches JWT from secure storage
- Response interceptor handles 401 errors by calling registered unauthorized handler
- Register handler in App.tsx: `registerUnauthorizedHandler(() => authStore.logout())`

**Error handling:**
```typescript
try {
  const response = await messagesApi.getUnheardMessages(groupId);
} catch (error: any) {
  if (error.error === 'NetworkError') {
    // Handle network failure
  } else {
    // Handle API error with error.message
  }
}
```

### MongoDB TTL Index

Messages auto-delete after 48 hours via TTL index on `expiresAt` field. No manual cleanup needed. Backend sets `expiresAt = timestamp + 48 hours` when creating messages.

### No Admin Role

All group members have equal permissions. Any member can add/remove members. Creator is just another member. This simplifies the MVP significantly.

### Testing Philosophy

**Backend:** 12 integration tests covering critical paths only. Use Test Justification Template before adding any new test. Focus: "If a user wouldn't notice it broke, don't test it."

**Mobile:** Minimal testing for MVP. Focus on manual testing with real devices.

## Common Development Tasks

### Adding a New API Endpoint

1. Define route in `backend/src/routes/` (e.g., `groups.ts`)
2. Add Zod validation schema for request/response
3. Implement business logic (call models, services)
4. Add TypeScript types in `mobile/src/types/api.ts`
5. Add API method in `mobile/src/services/api.ts`
6. Update API client interceptors if needed

### Adding a New Screen

1. Create screen component in `mobile/src/screens/`
2. Add route to navigation in `mobile/src/navigation/AppNavigator.tsx`
3. Update TypeScript navigation types (MainStackParamList)
4. Use Zustand stores for state, not local state
5. Fetch fresh data on mount, no caching

### Working with Audio

1. **Recording:** Always use `audioRecorder` service (nitro-sound)
2. **Play All:** Always use `audioStore` + track-player
3. **Preview:** Use `audioRecorder.startPlayer()` for single file preview
4. **Cleanup:** Always stop/cancel in useEffect cleanup function

### Environment Setup

**Backend:**
1. Copy `.env.example` to `.env`
2. Add MongoDB URI (Atlas connection string)
3. Add AWS credentials (IAM user with S3 access)
4. Add Firebase credentials (download service account JSON)
5. Generate JWT secret (32+ characters)

**Mobile:**
1. Install CocoaPods: `cd mobile/ios && pod install`
2. Add `GoogleService-Info.plist` to `mobile/ios/` (from Firebase Console)
3. Update backend URL in `mobile/src/config/env.ts` if needed

## UI & Design Guidelines

**Icon Usage:**
- **NEVER use emojis** in UI components, empty states, or visual elements
- **ALWAYS use Material Icons** from `react-native-vector-icons`
- Available icon sets: `MaterialCommunityIcons` (preferred), `MaterialIcons`
- react-native-paper components have built-in icon support via `icon` prop

**Examples:**
```typescript
// ❌ WRONG: Using emojis in UI
<Text style={styles.icon}>🎙️</Text>
<Title>📝 Placeholder Screen</Title>

// ✅ CORRECT: Using Material Icons
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
<MaterialCommunityIcons name="microphone" size={48} color="#666" />
<Title>
  <MaterialCommunityIcons name="note-text" size={18} /> Placeholder Screen
</Title>

// ✅ CORRECT: Using react-native-paper built-in icons
<Button icon="logout">Logout</Button>
<FAB icon="plus" />
```

**Icon Resources:**
- MaterialCommunityIcons: https://pictogrammers.com/library/mdi/
- MaterialIcons: https://fonts.google.com/icons
- react-native-paper icon names: Same as MaterialCommunityIcons (without 'mdi-' prefix)

## Important Reminders

- **Never cache data** - Always fetch fresh from backend
- **Never use Redux** - Use Zustand stores only
- **Backend is source of truth** - Mobile has minimal state
- **Messages expire in 48 hours** - Don't build features assuming permanent storage
- **No admin role** - All group members are equal
- **Test tokens work in development** - Use `npm run seed-test-data` for manual testing
- **Audio library separation** - nitro-sound for recording, track-player for Play All only
- **Always clean up listeners** - Remove record/playback listeners in stop/cancel methods
- **Strict TypeScript** - Both mobile and backend use strict mode, handle nulls explicitly
- **No emojis in UI** - Use Material Icons from react-native-vector-icons instead
