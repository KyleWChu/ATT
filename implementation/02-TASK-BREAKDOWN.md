# Task Breakdown - Voice Messaging MVP

**Timeline:** 2-3 weeks (solo developer, side project)
**Goal:** Ship working MVP with core flow (record → send → Play All → 48h expiry)

---

## Overview

This breakdown organizes ~60-70 hours of work into 7 phases. Tasks are sized at 1-4 hours each for daily progress tracking.

**Work Distribution:**
- Setup & Infrastructure: ~8 hours
- Backend Implementation: ~20 hours
- iOS Implementation: ~25 hours
- Testing: ~8 hours
- Deployment: ~6 hours
- Buffer: ~8 hours

---

## Phase 1: Foundation & Setup (Days 1-2)

### Setup Tasks (Non-Coding) - ~4 hours

- [x] **#1: Create Firebase project with phone auth** (45 min)
  - Dependencies: None
  - Blocks: All authentication work (backend + iOS)
  - Steps: Create project, enable Phone Authentication, generate service account JSON, download iOS GoogleService-Info.plist
  - Deliverable: Firebase credentials ready

- [x] **#2: Setup MongoDB Atlas cluster** (30 min)
  - Dependencies: None
  - Blocks: Backend database work
  - Steps: Create free tier cluster, setup user, get connection string, whitelist IPs
  - Deliverable: MongoDB connection string

- [x] **#3: Create AWS account and S3 bucket** (45 min)
  - Dependencies: None
  - Blocks: Audio upload/storage work
  - Steps: Create bucket, configure CORS for iOS, enable AES256 encryption, setup lifecycle policy (48h deletion)
  - Deliverable: S3 bucket name and IAM credentials

- [x] **#4: Document app identity (FREE - no payment yet)** (15 min)
  - Dependencies: None
  - Blocks: Nothing (payment will be needed on Day 6-7 before push notifications)
  - Steps: Document app name ("After the Tone"), bundle ID (com.kylewchu.afterthetone), note that $99/year Apple Developer Program enrollment will be needed on Day 6-7 for APNs and TestFlight
  - Deliverable: App configuration documented
  - **Note:** The $99 Apple Developer Program payment is intentionally delayed until Day 6-7 (right before implementing push notifications in Phase 3, Task #26). You can develop and test the entire app for free until then using Xcode and simulators.

- [x] **#5: Local development environment setup** (1 hour)
  - Dependencies: None
  - Blocks: All coding work
  - Steps: Install Node.js 20, Xcode 15+, configure iOS simulator, install Firebase CLI
  - Deliverable: Ready dev environment
  - **Completed:** Installed Node.js v20.19.5 (via nvm), Xcode 16.1.1, iOS Simulators, Firebase CLI 14.25.0, Watchman 2025.11.10.00, CocoaPods 1.16.2

---

## Phase 2: Backend Core (Days 2-4)

### Project Setup - ~3 hours

- [x] **#6: Initialize TypeScript + Express project** (1.5 hours)
  - Dependencies: Local dev environment
  - Blocks: All backend work
  - Steps: Init npm, install dependencies (express, typescript, mongoose, zod, firebase-admin, aws-sdk, dotenv), setup tsconfig.json (strict mode), create src/ structure
  - Deliverable: `backend/` folder with package.json and tsconfig
  - Files: package.json, tsconfig.json, src/index.ts

- [x] **#7: Setup environment variables and config** (45 min)
  - Dependencies: Firebase, MongoDB, AWS, APNs credentials
  - Blocks: All services
  - Steps: Create .env.example, setup config loader, document all required env vars (11 total)
  - Deliverable: Config system ready
  - Files: .env.example, src/config/index.ts

- [x] **#8: Create health check endpoint** (45 min)
  - Dependencies: Express setup
  - Blocks: Docker health checks
  - Steps: Implement GET /health with MongoDB ping, test locally
  - Deliverable: Working health check
  - Files: src/routes/health.ts

### Database Layer - ~3 hours

- [x] **#9: Setup Mongoose connection** (1 hour)
  - Dependencies: MongoDB Atlas, config system
  - Blocks: All database operations
  - Steps: Create connection manager, error handling, connection pooling config
  - Deliverable: Database connection working
  - Files: src/db/connection.ts

- [x] **#10: Define Mongoose schemas** (2 hours)
  - Dependencies: Mongoose connection
  - Blocks: All CRUD operations
  - Steps: Create User, Group, VoiceMessage schemas with validation, add TTL index on VoiceMessage.expiresAt, add indexes for queries
  - Deliverable: 3 Mongoose models
  - Files: src/models/User.ts, src/models/Group.ts, src/models/VoiceMessage.ts

### Authentication - ~4 hours

- [x] **#11: Setup Firebase Admin SDK** (1 hour)
  - Dependencies: Firebase credentials, config
  - Blocks: Token verification
  - Steps: Initialize admin SDK, create verifyIdToken helper
  - Deliverable: Firebase verification working
  - Files: src/services/firebase.ts

- [x] **#12: Implement JWT service** (1 hour)
  - Dependencies: None
  - Blocks: Auth endpoint
  - Steps: Create JWT sign/verify functions (7-day expiration)
  - Deliverable: JWT utilities
  - Files: src/services/jwt.ts
  - Note: Secret rotation is post-MVP (AWS Secrets Manager), refresh tokens post-MVP

- [x] **#13: Create auth middleware** (1 hour)
  - Dependencies: JWT service
  - Blocks: Protected endpoints
  - Steps: Extract JWT from Authorization header, verify token, attach userId to request, handle errors
  - Deliverable: Auth middleware ready
  - Files: src/middleware/auth.ts

- [x] **#14: Implement POST /auth endpoint** (30 min)
  - Dependencies: Firebase SDK, JWT service, User model
  - Blocks: User authentication
  - Steps: Verify Firebase token, create/update user in DB, return JWT
  - Deliverable: Auth endpoint working
  - Files: src/routes/auth.ts

---

## Phase 3: Backend Features (Days 4-7)

### Groups API - ~4 hours

- [x] **#15: Implement POST /groups** (1 hour)
  - Dependencies: Auth middleware, Group model
  - Blocks: Group creation
  - Steps: Validate request (name, member phone numbers), create group, return group object
  - Deliverable: Create group endpoint
  - Files: src/routes/groups.ts

- [x] **#16: Implement GET /groups** (45 min)
  - Dependencies: Auth middleware, Group model
  - Blocks: Group list UI
  - Steps: Find groups where user is member, populate member details, return array
  - Deliverable: List groups endpoint
  - Files: src/routes/groups.ts

- [x] **#17: Implement GET /groups/:id** (45 min)
  - Dependencies: Auth middleware, Group model
  - Blocks: Group detail view
  - Steps: Find group by ID, verify user is member, populate details, return group
  - Deliverable: Get group endpoint
  - Files: src/routes/groups.ts

- [x] **#18: Implement PUT /groups/:id/members** (1 hour)
  - Dependencies: Auth middleware, Group model
  - Blocks: Add/remove members
  - Steps: Verify user is member, add/remove members by phone, handle non-existent users
  - Deliverable: Update members endpoint
  - Files: src/routes/groups.ts

- [x] **#19: Implement DELETE /groups/:id/members/:userId** (30 min)
  - Dependencies: Auth middleware, Group model
  - Blocks: Leave group feature
  - Steps: Remove user from members array, handle last member (delete group)
  - Deliverable: Leave group endpoint
  - Files: src/routes/groups.ts

### Messages & Audio - ~5 hours

- [x] **#20: Setup S3 client and presigned URL service** (1.5 hours)
  - Dependencies: AWS credentials, S3 bucket
  - Blocks: Audio upload
  - Steps: Initialize S3 client, create presigned URL generator (15-min expiry), test upload
  - Deliverable: S3 service ready
  - Files: src/services/s3.ts

- [x] **#21: Implement POST /messages/upload** (45 min)
  - Dependencies: S3 service, auth middleware
  - Blocks: Audio upload flow
  - Steps: Generate unique key, return presigned URL for PUT
  - Deliverable: Upload URL endpoint
  - Files: src/routes/messages.ts

- [x] **#22: Implement POST /messages** (1.5 hours)
  - Dependencies: VoiceMessage model, Group model, S3 key validation
  - Blocks: Message creation
  - Steps: Validate S3 key exists, create message record, set expiresAt (48h), trigger push notifications
  - Deliverable: Create message endpoint
  - Files: src/routes/messages.ts

- [x] **#23: Implement GET /groups/:groupId/messages** (45 min)
  - Dependencies: VoiceMessage model, auth middleware
  - Blocks: Message list UI
  - Steps: Find messages by groupID, populate sender details, sort by timestamp, return array
  - Deliverable: List messages endpoint
  - Files: src/routes/messages.ts
  - **Enhancement**: Consider adding `lastMessageTimestamp` field to GET /groups response

- [x] **#24: Implement GET /groups/:groupId/unheard (Play All)** (1 hour)
  - Dependencies: VoiceMessage model, auth middleware
  - Blocks: Play All feature
  - Steps: Find messages not in user's playedBy[], exclude expired, sort chronologically, return array
  - Deliverable: Play All endpoint
  - Files: src/routes/messages.ts
  - **Enhancement**: Consider adding `unheardCount` field to GET /groups response

- [x] **#25: Implement PUT /messages/:id/played** (30 min)
  - Dependencies: VoiceMessage model, auth middleware
  - Blocks: Mark as played
  - Steps: Add userId to playedBy[] array (if not exists), return success
  - Deliverable: Mark played endpoint
  - Files: src/routes/messages.ts

### Push Notifications - ~3 hours

**⚠️ IMPORTANT:** Before starting Task #26, enroll in the Apple Developer Program ($99/year) and generate APNs credentials (keyId, teamId, .p8 file). See Task #4 note for details.

- [x] **#26: Setup APNs client** (1.5 hours)
  - Dependencies: APNs credentials (requires Apple Developer Program enrollment - $99/year)
  - Blocks: Push notifications
  - Steps: Initialize apn library, configure with auth key, create send function
  - Deliverable: APNs service ready
  - Files: src/services/firebase.ts (added sendPushNotification and sendPushNotificationToMultipleDevices)
  - ✅ **Completed:** Used Firebase Cloud Messaging (FCM) instead of direct APNs client. FCM handles APNs delivery for iOS and supports Android for future expansion.

- [x] **#27: Implement POST /notifications/register** (1 hour)
  - Dependencies: User model, auth middleware
  - Blocks: Device registration
  - Steps: Store device token in user.deviceTokens[], deduplicate tokens
  - Deliverable: Register device endpoint
  - Files: src/routes/notifications.ts
  - ✅ **Completed:** Endpoint stores FCM tokens with platform (ios/android), deduplicates, and updates lastUsed timestamp.

- [x] **#28: Add push notification to message creation** (30 min)
  - Dependencies: APNs service, Group model
  - Blocks: New message notifications
  - Steps: Get group member device tokens, send "New voice message" notification, handle failures
  - Deliverable: Notifications on new messages
  - Files: src/routes/messages.ts (update POST /messages)
  - ✅ **Completed:** Added sendNotificationsToGroupMembers helper function, integrated into POST /messages endpoint with non-blocking execution.

---

## Phase 4: Backend Testing (Days 7-8)

### Integration Tests - ~4 hours

- [x] **#29: Setup Jest and Supertest** (1 hour)
  - Dependencies: Backend code complete
  - Blocks: All tests
  - Steps: Install dependencies, configure jest.config.js, setup test database, create test helpers
  - Deliverable: Test infrastructure ready
  - Files: jest.config.js, tests/setup.ts, tests/helpers.ts

- [x] **#30: Write authentication tests (2 tests)** (1 hour)
  - Dependencies: Test setup, POST /auth endpoint
  - Blocks: None
  - Steps: Test successful auth with valid Firebase token, test rejection of invalid token
  - Deliverable: Auth tests passing
  - Files: tests/auth.test.ts

- [x] **#31: Write group management tests (3 tests)** (1 hour)
  - Dependencies: Test setup, Groups endpoints
  - Blocks: None
  - Steps: Test create group, list groups for user, add members to group
  - Deliverable: Group tests passing
  - Files: tests/groups.test.ts

- [x] **#32: Write voice message tests (4 tests)** (1.5 hours)
  - Dependencies: Test setup, Messages endpoints
  - Blocks: None
  - Steps: Test get presigned URL, create message, list messages, mark as played
  - Deliverable: Message tests passing
  - Files: tests/messages.test.ts

- [x] **#33: Write Play All tests (3 tests)** (1.5 hours)
  - Dependencies: Test setup, Play All endpoint
  - Blocks: None
  - Steps: Test unheard messages returned, played messages excluded, expired messages excluded
  - Deliverable: Play All tests passing
  - Files: tests/playall.test.ts

---

## Phase 5: Mobile App Core (Days 8-10)

### Project Setup - ~3 hours

- [x] **#34: Create and setup React Native project** (2 hours)
  - Dependencies: Node.js 20, Xcode installed
  - Blocks: All mobile work
  - Steps: Create Expo app with TypeScript template, run `npx expo prebuild` to eject to bare workflow, configure app.json with bundle ID (com.kylewchu.afterthetone), install dependencies (React Navigation, Zustand)
  - Deliverable: Bare React Native project ready
  - Files: App.tsx, app.json, package.json, mobile/ios/, mobile/src/
  - ✅ **Completed:** React Native project created in `mobile/` directory, ejected to bare workflow, configured with bundle ID and deep linking

- [x] **#35: Install and configure audio libraries** (45 min)
  - Dependencies: Bare React Native project
  - Blocks: Audio features
  - Steps: Install react-native-track-player and react-native-audio-recorder-player, run `npx pod-install`, configure track-player playback service, add background audio capabilities to iOS
  - Deliverable: Audio libraries configured
  - Files: src/services/playback-service.ts, mobile/ios/AftertheTone/Info.plist (background modes)
  - ✅ **Completed:** Audio libraries installed, playback service configured, background audio modes added to Info.plist. **Note:** Pod install must be run locally on macOS

- [x] **#36: Setup Firebase SDK and configure** (45 min)
  - Dependencies: React Native project, Firebase plist
  - Blocks: Firebase authentication
  - Steps: Install @react-native-firebase/app and @react-native-firebase/auth, add GoogleService-Info.plist to ios/, run `npx pod-install`, configure Firebase in App.tsx
  - Deliverable: Firebase configured
  - Files: mobile/ios/GoogleService-Info.plist, App.tsx
  - ✅ **Completed:** Firebase SDK packages installed, placeholder GoogleService-Info.plist created, Firebase initialization added to App.tsx. **Action Required:** Replace placeholder plist with actual file from Firebase Console and run pod install locally

### Data Models (TypeScript) - ~30 min

- [x] **#37: Create TypeScript type definitions** (30 min)
  - Dependencies: Project setup
  - Blocks: API client, screens
  - Steps: Define User, Group, VoiceMessage, GroupMember interfaces, add API request/response types
  - Deliverable: 4 type files
  - Files: src/types/User.ts, src/types/Group.ts, src/types/VoiceMessage.ts, src/types/api.ts

### Core Services - ~5 hours

- [x] **#38: Implement storage service** (45 min)
  - Dependencies: expo-secure-store installed
  - Blocks: Token storage
  - Steps: Create save/load/delete functions for JWT token using expo-secure-store, add AsyncStorage helpers for non-sensitive data
  - Deliverable: Storage service
  - Files: src/services/storage.ts

- [x] **#39: Implement API client with Axios** (2 hours)
  - Dependencies: Storage service, type definitions
  - Blocks: All API calls
  - Steps: Setup Axios instance, create request interceptor for JWT auth, implement all API functions (auth, groups, messages), add error handling
  - Deliverable: Complete API client
  - Files: src/services/api.ts

- [x] **#40: Implement Firebase auth service** (1.5 hours)
  - Dependencies: Firebase SDK installed
  - Blocks: Phone authentication
  - Steps: Wrap Firebase phone auth (send code, verify code), get Firebase ID token, handle errors, integrate with API client to exchange for JWT
  - Deliverable: Firebase auth service
  - Files: src/services/auth.ts

- [x] **#41: Create Zustand auth store** (45 min)
  - Dependencies: API client, storage service
  - Blocks: Auth state management
  - Steps: Create authStore with login/logout actions, persist user and token state, integrate with storage service
  - Deliverable: Auth store ready
  - Files: src/stores/authStore.ts

### Authentication Screens - ~3 hours

- [x] **#42: Create LoginScreen** (1.5 hours)
  - Dependencies: Firebase auth service, React Navigation
  - Blocks: User onboarding
  - Steps: Phone number input with validation, send code button, loading states, error handling, navigate to verification on success
  - Deliverable: Login screen
  - Files: src/screens/auth/LoginScreen.tsx
  - ✅ **Completed:** Material Design UI with React Native Paper, E.164 validation, Firebase SMS integration
  - ✅ **E2E Tested:** Successfully sends SMS codes on physical device

- [x] **#43: Create PhoneVerificationScreen** (1.5 hours)
  - Dependencies: Firebase auth service, auth store
  - Blocks: Auth completion
  - Steps: 6-digit code input, verify button, exchange Firebase token for JWT, save to secure storage, update auth store, navigate to groups
  - Deliverable: Verification screen
  - Files: src/screens/auth/PhoneVerificationScreen.tsx
  - ✅ **Completed:** 6-digit code input, Firebase token exchange, JWT storage, auth store integration
  - ✅ **E2E Tested:** Full authentication flow verified on physical device (Login → SMS → Verify → Home)
  - 🔧 **Fixed:** Added Firebase reCAPTCHA URL scheme to Info.plist for Phone Auth support

---

## Phase 6: Mobile App Features (Days 10-14)

### Navigation & Groups Screens - ~5 hours

- [x] **#44: Setup React Navigation** (1 hour)
  - ✅ **Completed:** React Navigation fully configured with Auth and Main stacks
  - **Features:**
    - Created AppNavigator with RootNavigator that auto-switches between Auth and Main stacks based on `isAuthenticated` state
    - Auth stack: Login → PhoneVerification screens with proper param passing
    - Main stack: Home screen (ready for GroupList, CreateGroup, GroupChat, etc.)
    - Deep linking configured with `afterthetone://` scheme
    - Updated all screens to use React Navigation hooks (useNavigation, useRoute)
    - Removed manual navigation state machine from App.tsx
  - **Files:**
    - src/navigation/AppNavigator.tsx (new)
    - src/screens/auth/LoginScreen.tsx (updated to use navigation)
    - src/screens/auth/PhoneVerificationScreen.tsx (updated to use navigation)
    - App.tsx (simplified to use AppNavigator)
  - ✅ **TypeScript:** Compilation passes with no errors
  - ✅ **E2E Tested:** Complete auth flow tested on physical device - automatic navigation from Login → Verification → Home works perfectly
  - 📚 **Documentation:** Created comprehensive testing guides (QUICK_START.md, TESTING_GUIDE.md, SETUP_CHECKLIST.md)

- [x] **#45: Create Zustand group store** (30 min)
  - Dependencies: API client
  - Blocks: Group state management
  - Steps: Create groupStore with fetchGroups, createGroup, currentGroup state
  - Deliverable: Group store
  - Files: src/stores/groupStore.ts

- [x] **#46: Create GroupListScreen** (1.5 hours)
  - Dependencies: Group store, navigation
  - Blocks: Main navigation
  - Steps: Fetch and display groups using FlatList, show unheard count badge, navigation to group chat, create group button, pull to refresh
  - Deliverable: Group list screen
  - Files: src/screens/groups/GroupListScreen.tsx

- [x] **#47: Create CreateGroupScreen** (1 hour)
  - Dependencies: Group store
  - Blocks: Group creation
  - Steps: Group name input, add members (phone numbers in TextInput), create button, validation, navigate back on success
  - Deliverable: Create group screen
  - Files: src/screens/groups/CreateGroupScreen.tsx

- [x] **#48: Create GroupChatScreen** (1 hour)
  - Dependencies: Group store, API client
  - Blocks: Message viewing
  - Steps: Display messages with FlatList, show sender phone and duration, Play All banner (if unheard > 0), record button, navigate to PlayAll and Recording screens
  - Deliverable: Group chat screen
  - Files: src/screens/groups/GroupChatScreen.tsx

### Audio Recording - ~3 hours

- [x] **#49: Implement audio recorder service** (1.5 hours)
  - Dependencies: react-native-audio-recorder-player installed
  - Blocks: Recording feature
  - Steps: Wrap audio recorder library, implement startRecording/stopRecording/cancelRecording, handle permissions (PermissionsAndroid/iOS), configure AAC/mono/32kbps, 5-min max duration
  - Deliverable: Audio recorder service
  - Files: src/services/audioRecorder.ts
  - ✅ **Completed:** Full audio recorder service with recording (AAC/mono/32kbps), 5-min max duration, preview playback (play/pause/stop), permission handling, waveform amplitude metering

- [x] **#50: Create RecordingScreen** (1.5 hours)
  - Dependencies: Audio recorder service, API client
  - Blocks: Voice message sending
  - Steps: Modal screen, timer display, record/stop/cancel buttons, upload to S3 on stop (get presigned URL → upload → create message), loading state, error handling
  - Deliverable: Recording screen
  - Files: src/screens/messages/RecordingScreen.tsx, mobile/ios/AftertheTone/Info.plist (NSMicrophoneUsageDescription), src/navigation/AppNavigator.tsx
  - ✅ **Completed:** Modal recording screen with timer, waveform visualization, record/stop/cancel flow, preview playback, confirmation dialog, S3 upload integration, added to navigation stack with modal presentation

### Play All Feature - ~4 hours

- [x] **#51: Implement audio player service with track-player** (2 hours)
  - Dependencies: react-native-track-player installed and configured
  - Blocks: Play All
  - Steps: Wrap track-player API, implement playAll(messages), pause/play/skipNext/stop functions, handle track change events, configure background audio
  - Deliverable: Audio player service
  - Files: src/services/audioPlayer.ts

- [x] **#52: Create Zustand audio store** (30 min)
  - Dependencies: Audio player service
  - Blocks: Audio state management
  - Steps: Create audioStore with isPlaying, currentTrackIndex, messages state, integrate with track-player events
  - Deliverable: Audio store
  - Files: src/stores/audioStore.ts

- [x] **#53: Create PlayAllScreen** (1.5 hours)
  - Dependencies: Audio player service, audio store, API client
  - Blocks: Core feature
  - Steps: Full-screen view, fetch unheard messages on mount, start playback, show current message (sender, timestamp), use useProgress hook for progress bar, play/pause/skip buttons, mark as played on track change, close button
  - Deliverable: Play All screen
  - Files: src/screens/messages/PlayAllScreen.tsx

### Push Notifications - ~2 hours

- [x] **#54: Implement notification service** (1 hour)
  - Dependencies: @react-native-firebase/messaging (Firebase Cloud Messaging)
  - Blocks: Push notifications
  - Steps: Request permissions, get device token (APNs/FCM), register token with backend, handle notification received, handle notification tapped
  - Deliverable: Notification service
  - Files: mobile/src/services/notifications.ts, mobile/ios/AftertheTone/Info.plist (added remote-notification background mode), backend/src/routes/notifications.ts, backend/src/services/firebase.ts (added FCM functions)
  - ✅ **Completed:** Full notification service with permission handling, FCM token management, foreground/background/tap handlers, and deep linking support. Backend FCM integration complete with multicast support.

- [ ] **#55: Add notification registration after auth** (30 min)
  - Dependencies: Notification service, auth store
  - Blocks: Receiving notifications
  - Steps: Call notification service after successful login in PhoneVerificationScreen, save registration state
  - Deliverable: Auto-registration
  - Files: src/screens/auth/PhoneVerificationScreen.tsx (extend)

- [ ] **#56: Add deep linking for notifications** (30 min)
  - Dependencies: Notification service, navigation
  - Blocks: Notification tap handling
  - Steps: Configure deep link URL scheme in app.json, handle notification tap to extract groupId, navigate to GroupChatScreen with groupId param
  - Deliverable: Notification routing
  - Files: App.tsx (extend), src/navigation/AppNavigator.tsx (extend)

---

## Phase 7: Mobile Testing & Polish (Days 14-15)

### Integration Tests - ~4 hours

- [ ] **#57: Setup Detox testing framework** (1 hour)
  - Dependencies: Mobile app complete
  - Blocks: All E2E tests
  - Steps: Install Detox, configure detox config for iOS, setup test scripts in package.json, create test helpers
  - Deliverable: Test infrastructure
  - Files: .detoxrc.js, e2e/jest.config.js, e2e/helpers.ts

- [ ] **#58: Write auth flow tests (2 tests)** (45 min)
  - Dependencies: Detox setup, auth screens
  - Blocks: None
  - Steps: Test successful login flow, test invalid code handling
  - Deliverable: Auth tests
  - Files: e2e/auth.test.ts

- [ ] **#59: Write group management tests (2 tests)** (45 min)
  - Dependencies: Detox setup, group screens
  - Blocks: None
  - Steps: Test create group, test group list display
  - Deliverable: Group tests
  - Files: e2e/groups.test.ts

- [ ] **#60: Write recording tests (2 tests)** (45 min)
  - Dependencies: Detox setup, recording screen
  - Blocks: None
  - Steps: Test record and send flow, test cancel recording
  - Deliverable: Recording tests
  - Files: e2e/recording.test.ts

- [ ] **#61: Write Play All tests (3 tests)** (45 min)
  - Dependencies: Detox setup, Play All screen
  - Blocks: None
  - Steps: Test Play All starts playback, test pause/resume, test marking as played
  - Deliverable: Play All tests
  - Files: e2e/playall.test.ts

### Polish - ~2 hours

- [ ] **#62: Add error handling and loading states** (1 hour)
  - Dependencies: All screens complete
  - Blocks: None
  - Steps: Add error alerts (using Alert or toast library), loading spinners (ActivityIndicator), retry buttons, empty states for lists
  - Deliverable: Better UX
  - Files: Multiple screen files

- [ ] **#63: Add app icons and splash screen** (30 min)
  - Dependencies: None
  - Blocks: None
  - Steps: Generate icon set using tool, update app.json with icon and splash configuration, run `npx expo prebuild` to apply
  - Deliverable: Branded app
  - Files: assets/icon.png, assets/splash.png, app.json

- [ ] **#64: Test end-to-end user flow** (30 min)
  - Dependencies: Everything complete
  - Blocks: None
  - Steps: Manual test of full flow on iOS simulator (auth → create group → record → send → Play All), test on physical device if available
  - Deliverable: Verified flow

---

## Phase 8: Deployment (Days 15-17)

### Docker & AWS Setup - ~3 hours

- [x] **#64: Create Dockerfile** (1 hour)
  - Dependencies: Backend complete
  - Blocks: Deployment
  - Steps: Single-stage build, node:20-slim base, copy files, expose port 3000, add health check
  - Deliverable: Working Docker build
  - Files: backend/Dockerfile

- [x] **#65: Setup ECR repository** (30 min)
  - Dependencies: AWS account
  - Blocks: Image push
  - Steps: Create private ECR repo, configure lifecycle policy (keep 5 images)
  - Deliverable: ECR repo ready

- [x] **#66: Push Docker image to ECR** (30 min)
  - Dependencies: Dockerfile, ECR repo
  - Blocks: ECS deployment
  - Steps: Build image, tag, authenticate Docker to ECR, push
  - Deliverable: Image in ECR

- [x] **#67: Create ECS cluster and task definition** (1 hour)
  - Dependencies: ECR image
  - Blocks: Service deployment
  - Steps: Create Fargate cluster, define task (0.25 vCPU / 512MB), add environment variables, configure health check
  - Deliverable: Task definition

### Infrastructure - ~3 hours

**⚠️ DEFERRED: Tasks #68-70 deferred until production deployment is needed. Rationale: Still building MVP locally with no users yet. Deploying now would incur unnecessary costs (~$50/month for ALB + NAT + ECS) and add complexity without value. Will revisit when ready for beta testers or real users.**

- [ ] **#68: Setup VPC and networking** (1 hour) - **DEFERRED**
  - Dependencies: None
  - Blocks: ECS service
  - Steps: Create VPC with public subnets, configure security groups (allow 3000 from ALB, allow 443 from internet)
  - Deliverable: Network infrastructure

- [ ] **#69: Create Application Load Balancer** (1 hour) - **DEFERRED**
  - Dependencies: VPC
  - Blocks: HTTPS access
  - Steps: Create ALB, configure target group (health check /health), request ACM certificate, configure HTTPS listener
  - Deliverable: ALB with SSL

- [ ] **#70: Deploy ECS service** (1 hour) - **DEFERRED**
  - Dependencies: Task definition, ALB, VPC
  - Blocks: Backend access
  - Steps: Create Fargate service (1 task), attach to ALB, verify health checks pass
  - Deliverable: Running backend

### Monitoring & Validation - ~1 hour

- [ ] **#71: Setup CloudWatch alarms** (30 min)
  - Dependencies: ECS service running
  - Blocks: None
  - Steps: Create SNS topic, add alarms (memory >80%, HTTP 5xx >10, task stopped), test alerts
  - Deliverable: Monitoring active

- [ ] **#72: Test backend endpoints from iOS** (30 min)
  - Dependencies: Backend deployed, iOS app
  - Blocks: None
  - Steps: Update iOS APIClient with production URL, test all flows end-to-end
  - Deliverable: iOS talking to production backend

---

## Phase 9: Final Testing & Launch (Days 17-18)

### TestFlight - ~2 hours

- [ ] **#73: Build and archive iOS app** (30 min)
  - Dependencies: iOS app complete, certificates
  - Blocks: TestFlight upload
  - Steps: Set provisioning profile, build release version, validate archive
  - Deliverable: Release build

- [ ] **#74: Upload to TestFlight** (30 min)
  - Dependencies: Archive ready
  - Blocks: Beta testing
  - Steps: Upload via Xcode, add test notes, configure beta app info
  - Deliverable: TestFlight build

- [ ] **#75: Invite beta testers** (30 min)
  - Dependencies: TestFlight build approved
  - Blocks: None
  - Steps: Add testers, send invites, provide testing instructions
  - Deliverable: Testers invited

- [ ] **#76: Gather feedback and fix critical bugs** (Variable)
  - Dependencies: Testers using app
  - Blocks: None
  - Steps: Monitor crashes, collect feedback, fix blocking issues, push updates
  - Deliverable: Stable app

---

## Summary Statistics

**Total Tasks:** 77 tasks (numbered #1-#77)
**Estimated Hours:** 60-70 hours
**Timeline:** 15-18 days (solo developer, 4-5 hours/day)

**By Phase:**
- Phase 1 (Setup): 5 tasks (#1-#5), ~4 hours
- Phase 2 (Backend Core): 9 tasks (#6-#14), ~10 hours
- Phase 3 (Backend Features): 14 tasks (#15-#28), ~12 hours
- Phase 4 (Backend Testing): 5 tasks (#29-#33), ~6 hours
- Phase 5 (Mobile Core): 10 tasks (#34-#43), ~11.5 hours
- Phase 6 (Mobile Features): 13 tasks (#44-#56), ~14 hours
- Phase 7 (Mobile Testing): 8 tasks (#57-#64), ~6 hours
- Phase 8 (Deployment): 9 tasks (#65-#73), ~7 hours
- Phase 9 (Launch): 4 tasks (#74-#77), ~2-8 hours

**Parallelization Opportunities:**
- Backend and Mobile setup can run in parallel after Phase 1
- Backend tests can run while starting Mobile development
- Mobile UI work can start once backend endpoints are done

---

## Critical Path (Blocking Dependencies)

```
Firebase/AWS/MongoDB Setup
    ↓
Backend Auth (required for all endpoints)
    ↓
Backend Groups & Messages (required for Mobile integration)
    ↓
Mobile Auth (required for accessing backend)
    ↓
Mobile Groups, Recording, Play All (core features)
    ↓
Push Notifications (required for UX)
    ↓
Deployment (required for production testing)
    ↓
TestFlight & Beta Testing
```

---

## Risk Mitigation

**High-Risk Areas:**
1. **react-native-track-player (Play All)** - Ejecting from Expo, background audio setup
   - Mitigation: Follow track-player docs carefully, test background audio early, allocate 2-3 hours for setup
2. **Push Notifications** - APNs/FCM configuration and testing
   - Mitigation: Test with physical device early, verify APNs certificates, use Expo notifications initially
3. **AWS Deployment** - Infrastructure complexity
   - Mitigation: Use AWS CLI scripts, test health checks locally first
4. **React Native Development** - New to mobile development
   - Mitigation: Leverage existing React knowledge, start simple, add complexity gradually

**Buffer Time:** 8+ hours built into estimates for unexpected issues

---

## Success Criteria (MVP Done When...)

✅ User can register with phone number (Firebase auth)
✅ User can create group with friends
✅ User can record 5-min voice message (react-native-audio-recorder-player)
✅ User can send message to group (upload to S3)
✅ Friend receives push notification
✅ Friend can tap "Play All" and hear messages (react-native-track-player)
✅ Background audio works (can lock screen while listening)
✅ Message disappears after 48 hours
✅ No crashes during core flow
✅ Works on both iOS simulator and physical device

---

**Next Steps:**
1. Review this breakdown with stakeholder (you!)
2. Setup tracking (GitHub Projects, Trello, or simple checklist)
3. Start with Phase 1 setup tasks
4. Update roadmap as tasks complete

---

**Last Updated:** 2025-11-13
