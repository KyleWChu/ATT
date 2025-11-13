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

- [ ] **#4: Setup Apple Developer account** (30 min)
  - Dependencies: None
  - Blocks: iOS testing and push notifications
  - Steps: Enroll in program, create App ID, generate APNs auth key
  - Deliverable: APNs key (keyId, teamId, p8 file)

- [ ] **#5: Local development environment setup** (1 hour)
  - Dependencies: None
  - Blocks: All coding work
  - Steps: Install Node.js 20, Xcode 15+, configure iOS simulator, install Firebase CLI
  - Deliverable: Ready dev environment

---

## Phase 2: Backend Core (Days 2-4)

### Project Setup - ~3 hours

- [ ] **#6: Initialize TypeScript + Express project** (1.5 hours)
  - Dependencies: Local dev environment
  - Blocks: All backend work
  - Steps: Init npm, install dependencies (express, typescript, mongoose, zod, firebase-admin, aws-sdk, dotenv), setup tsconfig.json (strict mode), create src/ structure
  - Deliverable: `backend/` folder with package.json and tsconfig
  - Files: package.json, tsconfig.json, src/index.ts

- [ ] **#7: Setup environment variables and config** (45 min)
  - Dependencies: Firebase, MongoDB, AWS, APNs credentials
  - Blocks: All services
  - Steps: Create .env.example, setup config loader, document all required env vars (11 total)
  - Deliverable: Config system ready
  - Files: .env.example, src/config/index.ts

- [ ] **#8: Create health check endpoint** (45 min)
  - Dependencies: Express setup
  - Blocks: Docker health checks
  - Steps: Implement GET /health with MongoDB ping, test locally
  - Deliverable: Working health check
  - Files: src/routes/health.ts

### Database Layer - ~3 hours

- [ ] **#9: Setup Mongoose connection** (1 hour)
  - Dependencies: MongoDB Atlas, config system
  - Blocks: All database operations
  - Steps: Create connection manager, error handling, connection pooling config
  - Deliverable: Database connection working
  - Files: src/db/connection.ts

- [ ] **#10: Define Mongoose schemas** (2 hours)
  - Dependencies: Mongoose connection
  - Blocks: All CRUD operations
  - Steps: Create User, Group, VoiceMessage schemas with validation, add TTL index on VoiceMessage.expiresAt, add indexes for queries
  - Deliverable: 3 Mongoose models
  - Files: src/models/User.ts, src/models/Group.ts, src/models/VoiceMessage.ts

### Authentication - ~4 hours

- [ ] **#11: Setup Firebase Admin SDK** (1 hour)
  - Dependencies: Firebase credentials, config
  - Blocks: Token verification
  - Steps: Initialize admin SDK, create verifyIdToken helper
  - Deliverable: Firebase verification working
  - Files: src/services/firebase.ts

- [ ] **#12: Implement JWT service** (1.5 hours)
  - Dependencies: None
  - Blocks: Auth endpoint
  - Steps: Create JWT sign/verify functions (30-day expiration), setup secret rotation support
  - Deliverable: JWT utilities
  - Files: src/services/jwt.ts

- [ ] **#13: Create auth middleware** (1 hour)
  - Dependencies: JWT service
  - Blocks: Protected endpoints
  - Steps: Extract JWT from Authorization header, verify token, attach userId to request, handle errors
  - Deliverable: Auth middleware ready
  - Files: src/middleware/auth.ts

- [ ] **#14: Implement POST /auth endpoint** (30 min)
  - Dependencies: Firebase SDK, JWT service, User model
  - Blocks: User authentication
  - Steps: Verify Firebase token, create/update user in DB, return JWT
  - Deliverable: Auth endpoint working
  - Files: src/routes/auth.ts

---

## Phase 3: Backend Features (Days 4-7)

### Groups API - ~4 hours

- [ ] **#15: Implement POST /groups** (1 hour)
  - Dependencies: Auth middleware, Group model
  - Blocks: Group creation
  - Steps: Validate request (name, member phone numbers), create group, return group object
  - Deliverable: Create group endpoint
  - Files: src/routes/groups.ts

- [ ] **#16: Implement GET /groups** (45 min)
  - Dependencies: Auth middleware, Group model
  - Blocks: Group list UI
  - Steps: Find groups where user is member, populate member details, return array
  - Deliverable: List groups endpoint
  - Files: src/routes/groups.ts

- [ ] **#17: Implement GET /groups/:id** (45 min)
  - Dependencies: Auth middleware, Group model
  - Blocks: Group detail view
  - Steps: Find group by ID, verify user is member, populate details, return group
  - Deliverable: Get group endpoint
  - Files: src/routes/groups.ts

- [ ] **#18: Implement PUT /groups/:id/members** (1 hour)
  - Dependencies: Auth middleware, Group model
  - Blocks: Add/remove members
  - Steps: Verify user is member, add/remove members by phone, handle non-existent users
  - Deliverable: Update members endpoint
  - Files: src/routes/groups.ts

- [ ] **#19: Implement DELETE /groups/:id/members/:userId** (30 min)
  - Dependencies: Auth middleware, Group model
  - Blocks: Leave group feature
  - Steps: Remove user from members array, handle last member (delete group)
  - Deliverable: Leave group endpoint
  - Files: src/routes/groups.ts

### Messages & Audio - ~5 hours

- [ ] **#20: Setup S3 client and presigned URL service** (1.5 hours)
  - Dependencies: AWS credentials, S3 bucket
  - Blocks: Audio upload
  - Steps: Initialize S3 client, create presigned URL generator (15-min expiry), test upload
  - Deliverable: S3 service ready
  - Files: src/services/s3.ts

- [ ] **#21: Implement POST /messages/upload** (45 min)
  - Dependencies: S3 service, auth middleware
  - Blocks: Audio upload flow
  - Steps: Generate unique key, return presigned URL for PUT
  - Deliverable: Upload URL endpoint
  - Files: src/routes/messages.ts

- [ ] **#22: Implement POST /messages** (1.5 hours)
  - Dependencies: VoiceMessage model, Group model, S3 key validation
  - Blocks: Message creation
  - Steps: Validate S3 key exists, create message record, set expiresAt (48h), trigger push notifications
  - Deliverable: Create message endpoint
  - Files: src/routes/messages.ts

- [ ] **#23: Implement GET /groups/:groupId/messages** (45 min)
  - Dependencies: VoiceMessage model, auth middleware
  - Blocks: Message list UI
  - Steps: Find messages by groupID, populate sender details, sort by timestamp, return array
  - Deliverable: List messages endpoint
  - Files: src/routes/messages.ts

- [ ] **#24: Implement GET /groups/:groupId/unheard (Play All)** (1 hour)
  - Dependencies: VoiceMessage model, auth middleware
  - Blocks: Play All feature
  - Steps: Find messages not in user's playedBy[], exclude expired, sort chronologically, return array
  - Deliverable: Play All endpoint
  - Files: src/routes/messages.ts

- [ ] **#25: Implement PUT /messages/:id/played** (30 min)
  - Dependencies: VoiceMessage model, auth middleware
  - Blocks: Mark as played
  - Steps: Add userId to playedBy[] array (if not exists), return success
  - Deliverable: Mark played endpoint
  - Files: src/routes/messages.ts

### Push Notifications - ~3 hours

- [ ] **#26: Setup APNs client** (1.5 hours)
  - Dependencies: APNs credentials
  - Blocks: Push notifications
  - Steps: Initialize apn library, configure with auth key, create send function
  - Deliverable: APNs service ready
  - Files: src/services/apns.ts

- [ ] **#27: Implement POST /notifications/register** (1 hour)
  - Dependencies: User model, auth middleware
  - Blocks: Device registration
  - Steps: Store device token in user.deviceTokens[], deduplicate tokens
  - Deliverable: Register device endpoint
  - Files: src/routes/notifications.ts

- [ ] **#28: Add push notification to message creation** (30 min)
  - Dependencies: APNs service, Group model
  - Blocks: New message notifications
  - Steps: Get group member device tokens, send "New voice message" notification, handle failures
  - Deliverable: Notifications on new messages
  - Files: src/routes/messages.ts (update POST /messages)

---

## Phase 4: Backend Testing (Days 7-8)

### Integration Tests - ~4 hours

- [ ] **#29: Setup Jest and Supertest** (1 hour)
  - Dependencies: Backend code complete
  - Blocks: All tests
  - Steps: Install dependencies, configure jest.config.js, setup test database, create test helpers
  - Deliverable: Test infrastructure ready
  - Files: jest.config.js, tests/setup.ts, tests/helpers.ts

- [ ] **#30: Write authentication tests (2 tests)** (1 hour)
  - Dependencies: Test setup, POST /auth endpoint
  - Blocks: None
  - Steps: Test successful auth with valid Firebase token, test rejection of invalid token
  - Deliverable: Auth tests passing
  - Files: tests/auth.test.ts

- [ ] **#31: Write group management tests (3 tests)** (1 hour)
  - Dependencies: Test setup, Groups endpoints
  - Blocks: None
  - Steps: Test create group, list groups for user, add members to group
  - Deliverable: Group tests passing
  - Files: tests/groups.test.ts

- [ ] **#32: Write voice message tests (4 tests)** (1.5 hours)
  - Dependencies: Test setup, Messages endpoints
  - Blocks: None
  - Steps: Test get presigned URL, create message, list messages, mark as played
  - Deliverable: Message tests passing
  - Files: tests/messages.test.ts

- [ ] **#33: Write Play All tests (3 tests)** (1.5 hours)
  - Dependencies: Test setup, Play All endpoint
  - Blocks: None
  - Steps: Test unheard messages returned, played messages excluded, expired messages excluded
  - Deliverable: Play All tests passing
  - Files: tests/playall.test.ts

---

## Phase 5: iOS Core (Days 8-10)

### Project Setup - ~2 hours

- [ ] **#34: Create Xcode project** (1 hour)
  - Dependencies: Xcode installed, Apple Developer account
  - Blocks: All iOS work
  - Steps: Create new iOS app project, set minimum iOS 17, configure bundle ID, add Firebase SDK via SPM
  - Deliverable: Empty Xcode project
  - Files: VoiceApp.xcodeproj

- [ ] **#35: Add Firebase SDK and GoogleService-Info.plist** (30 min)
  - Dependencies: Xcode project, Firebase plist
  - Blocks: Firebase authentication
  - Steps: Add FirebaseAuth package, add plist to project, configure FirebaseApp in main
  - Deliverable: Firebase configured
  - Files: GoogleService-Info.plist, VoiceAppApp.swift

- [ ] **#36: Setup project structure** (30 min)
  - Dependencies: Xcode project
  - Blocks: Organized development
  - Steps: Create folder groups (Models, Views, Services, Utils), create placeholder files
  - Deliverable: Organized project structure

### Data Models - ~1 hour

- [ ] **#37: Create data models** (1 hour)
  - Dependencies: Project structure
  - Blocks: API client, views
  - Steps: Define User, Group, VoiceMessage structs with Codable, add APIModels for requests/responses
  - Deliverable: 4 model files
  - Files: Models/User.swift, Models/Group.swift, Models/VoiceMessage.swift, Models/APIModels.swift

### Core Services - ~5 hours

- [ ] **#38: Implement KeychainManager** (1 hour)
  - Dependencies: None
  - Blocks: Token storage
  - Steps: Create save/load/delete for JWT token, handle errors
  - Deliverable: Keychain service
  - Files: Services/KeychainManager.swift

- [ ] **#39: Implement APIClient foundation** (2 hours)
  - Dependencies: KeychainManager, data models
  - Blocks: All API calls
  - Steps: Setup URLSession, create request builder with JWT auth, add response decoder, error handling
  - Deliverable: Base API client
  - Files: Services/APIClient.swift

- [ ] **#40: Implement FirebaseAuthService** (2 hours)
  - Dependencies: Firebase SDK
  - Blocks: Phone authentication
  - Steps: Phone number verification, SMS code verification, get Firebase ID token, exchange for backend JWT
  - Deliverable: Firebase auth service
  - Files: Services/FirebaseAuthService.swift

### Authentication UI - ~3 hours

- [ ] **#41: Create LoginView** (1.5 hours)
  - Dependencies: FirebaseAuthService, APIClient
  - Blocks: User onboarding
  - Steps: Phone number input field, validation, send code button, loading states, error handling
  - Deliverable: Login screen
  - Files: Views/Auth/LoginView.swift

- [ ] **#42: Create PhoneVerificationView** (1.5 hours)
  - Dependencies: FirebaseAuthService, APIClient, KeychainManager
  - Blocks: Auth completion
  - Steps: Code input field (6 digits), verify button, exchange for JWT, store in Keychain, navigate to groups
  - Deliverable: Verification screen
  - Files: Views/Auth/PhoneVerificationView.swift

---

## Phase 6: iOS Features (Days 10-14)

### Groups UI - ~4 hours

- [ ] **#43: Implement group API methods in APIClient** (1 hour)
  - Dependencies: APIClient foundation
  - Blocks: Group views
  - Steps: Add fetchGroups(), createGroup(), fetchGroupDetails(), addMembers(), leaveGroup()
  - Deliverable: Group API methods
  - Files: Services/APIClient.swift (extend)

- [ ] **#44: Create GroupListView** (1.5 hours)
  - Dependencies: Group API methods
  - Blocks: Main navigation
  - Steps: Fetch and display groups, show unheard count, navigation to group chat, create group button, pull to refresh
  - Deliverable: Group list screen
  - Files: Views/Groups/GroupListView.swift

- [ ] **#45: Create CreateGroupView** (1 hour)
  - Dependencies: Group API methods
  - Blocks: Group creation
  - Steps: Group name input, add members (phone numbers), create button, validation, dismiss on success
  - Deliverable: Create group screen
  - Files: Views/Groups/CreateGroupView.swift

- [ ] **#46: Create GroupChatView** (1.5 hours)
  - Dependencies: Group API methods, message API methods
  - Blocks: Message viewing
  - Steps: Display messages, show sender phone, show duration, Play All banner, record button
  - Deliverable: Group chat screen
  - Files: Views/Groups/GroupChatView.swift

### Audio Recording - ~4 hours

- [ ] **#47: Implement AudioRecorder service** (2 hours)
  - Dependencies: None
  - Blocks: Recording feature
  - Steps: Setup AVAudioRecorder (AAC, mono, 32kbps), implement record/stop/cancel, handle permissions, 5-min max duration timer
  - Deliverable: Audio recorder service
  - Files: Services/AudioRecorder.swift

- [ ] **#48: Implement audio upload in APIClient** (1 hour)
  - Dependencies: APIClient foundation, S3 upload endpoint
  - Blocks: Message sending
  - Steps: Get presigned URL, upload audio file to S3, create message record
  - Deliverable: Upload methods
  - Files: Services/APIClient.swift (extend)

- [ ] **#49: Create RecordingView** (1 hour)
  - Dependencies: AudioRecorder, upload methods
  - Blocks: Voice message sending
  - Steps: Modal view, timer display, record/stop/cancel buttons, upload on stop, loading state, error handling
  - Deliverable: Recording screen
  - Files: Views/Messages/RecordingView.swift

### Play All Feature - ~5 hours

- [ ] **#50: Implement AudioPlayer service** (2.5 hours)
  - Dependencies: None
  - Blocks: Play All
  - Steps: Setup AVQueuePlayer, load playlist from S3 URLs, play/pause/stop, track current message, handle interruptions (calls)
  - Deliverable: Audio player service
  - Files: Services/AudioPlayer.swift

- [ ] **#51: Implement Play All API methods** (30 min)
  - Dependencies: APIClient foundation
  - Blocks: Play All view
  - Steps: Add fetchUnheardMessages(), markAsPlayed()
  - Deliverable: Play All API methods
  - Files: Services/APIClient.swift (extend)

- [ ] **#52: Create PlayAllView** (2 hours)
  - Dependencies: AudioPlayer, Play All API methods
  - Blocks: Core feature
  - Steps: Full-screen view, show current message (sender, timestamp), play/pause button, progress indicator, auto-advance, mark as played on completion, close button
  - Deliverable: Play All screen
  - Files: Views/Messages/PlayAllView.swift

### Push Notifications - ~2 hours

- [ ] **#53: Implement NotificationManager** (1 hour)
  - Dependencies: APIClient
  - Blocks: Push notifications
  - Steps: Request permission, get device token, register with backend, handle notification tap (navigate to group)
  - Deliverable: Notification service
  - Files: Services/NotificationManager.swift

- [ ] **#54: Register notifications after auth** (30 min)
  - Dependencies: NotificationManager, PhoneVerificationView
  - Blocks: Receiving notifications
  - Steps: Call NotificationManager after successful login, store registration state
  - Deliverable: Auto-registration
  - Files: Views/Auth/PhoneVerificationView.swift (extend)

- [ ] **#55: Add notification handling to app** (30 min)
  - Dependencies: NotificationManager, GroupChatView
  - Blocks: Deep linking
  - Steps: Handle notification tap, extract groupId, navigate to GroupChatView
  - Deliverable: Notification routing
  - Files: VoiceAppApp.swift (extend)

---

## Phase 7: iOS Testing & Polish (Days 14-15)

### UI Tests - ~4 hours

- [ ] **#56: Setup XCUITest target** (30 min)
  - Dependencies: iOS app complete
  - Blocks: All UI tests
  - Steps: Create UI test target, configure test scheme
  - Deliverable: Test infrastructure
  - Files: VoiceAppUITests/

- [ ] **#57: Write auth flow tests (2 tests)** (1 hour)
  - Dependencies: Test target, auth views
  - Blocks: None
  - Steps: Test successful login flow, test invalid code handling
  - Deliverable: Auth tests
  - Files: VoiceAppUITests/AuthTests.swift

- [ ] **#58: Write group management tests (2 tests)** (1 hour)
  - Dependencies: Test target, group views
  - Blocks: None
  - Steps: Test create group, test group list display
  - Deliverable: Group tests
  - Files: VoiceAppUITests/GroupTests.swift

- [ ] **#59: Write recording tests (2 tests)** (1 hour)
  - Dependencies: Test target, recording view
  - Blocks: None
  - Steps: Test record and send, test cancel recording
  - Deliverable: Recording tests
  - Files: VoiceAppUITests/RecordingTests.swift

- [ ] **#60: Write Play All tests (3 tests)** (1.5 hours)
  - Dependencies: Test target, Play All view
  - Blocks: None
  - Steps: Test Play All starts playback, test pause/resume, test marking as played
  - Deliverable: Play All tests
  - Files: VoiceAppUITests/PlayAllTests.swift

### Polish - ~2 hours

- [ ] **#61: Add error handling and loading states** (1 hour)
  - Dependencies: All views complete
  - Blocks: None
  - Steps: Add error alerts, loading spinners, retry buttons, empty states
  - Deliverable: Better UX
  - Files: Multiple view files

- [ ] **#62: Add app icons and launch screen** (30 min)
  - Dependencies: None
  - Blocks: None
  - Steps: Generate simple icon set, configure launch screen
  - Deliverable: Branded app
  - Files: Assets.xcassets

- [ ] **#63: Test end-to-end user flow** (30 min)
  - Dependencies: Everything complete
  - Blocks: None
  - Steps: Manual test of full flow (auth → create group → record → send → Play All)
  - Deliverable: Verified flow

---

## Phase 8: Deployment (Days 15-17)

### Docker & AWS Setup - ~3 hours

- [ ] **#64: Create Dockerfile** (1 hour)
  - Dependencies: Backend complete
  - Blocks: Deployment
  - Steps: Single-stage build, node:20-slim base, copy files, expose port 3000, add health check
  - Deliverable: Working Docker build
  - Files: backend/Dockerfile

- [ ] **#65: Setup ECR repository** (30 min)
  - Dependencies: AWS account
  - Blocks: Image push
  - Steps: Create private ECR repo, configure lifecycle policy (keep 5 images)
  - Deliverable: ECR repo ready

- [ ] **#66: Push Docker image to ECR** (30 min)
  - Dependencies: Dockerfile, ECR repo
  - Blocks: ECS deployment
  - Steps: Build image, tag, authenticate Docker to ECR, push
  - Deliverable: Image in ECR

- [ ] **#67: Create ECS cluster and task definition** (1 hour)
  - Dependencies: ECR image
  - Blocks: Service deployment
  - Steps: Create Fargate cluster, define task (0.25 vCPU / 512MB), add environment variables, configure health check
  - Deliverable: Task definition

### Infrastructure - ~3 hours

- [ ] **#68: Setup VPC and networking** (1 hour)
  - Dependencies: None
  - Blocks: ECS service
  - Steps: Create VPC with public subnets, configure security groups (allow 3000 from ALB, allow 443 from internet)
  - Deliverable: Network infrastructure

- [ ] **#69: Create Application Load Balancer** (1 hour)
  - Dependencies: VPC
  - Blocks: HTTPS access
  - Steps: Create ALB, configure target group (health check /health), request ACM certificate, configure HTTPS listener
  - Deliverable: ALB with SSL

- [ ] **#70: Deploy ECS service** (1 hour)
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

**Total Tasks:** 76 tasks (numbered #1-#76)
**Estimated Hours:** 60-70 hours
**Timeline:** 15-18 days (solo developer, 4-5 hours/day)

**By Phase:**
- Phase 1 (Setup): 5 tasks (#1-#5), ~4 hours
- Phase 2 (Backend Core): 9 tasks (#6-#14), ~10 hours
- Phase 3 (Backend Features): 14 tasks (#15-#28), ~12 hours
- Phase 4 (Backend Testing): 5 tasks (#29-#33), ~6 hours
- Phase 5 (iOS Core): 9 tasks (#34-#42), ~11 hours
- Phase 6 (iOS Features): 13 tasks (#43-#55), ~15 hours
- Phase 7 (iOS Testing): 8 tasks (#56-#63), ~6 hours
- Phase 8 (Deployment): 9 tasks (#64-#72), ~7 hours
- Phase 9 (Launch): 4 tasks (#73-#76), ~2-8 hours

**Parallelization Opportunities:**
- Backend and iOS setup can run in parallel after Phase 1
- Backend tests can run while starting iOS development
- iOS UI work can start once backend endpoints are done

---

## Critical Path (Blocking Dependencies)

```
Firebase/AWS/MongoDB Setup
    ↓
Backend Auth (required for all endpoints)
    ↓
Backend Groups & Messages (required for iOS integration)
    ↓
iOS Auth (required for accessing backend)
    ↓
iOS Groups, Recording, Play All (core features)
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
1. **AVFoundation (Play All)** - Learning curve for audio streaming
   - Mitigation: Allocate extra time, test early with mock data
2. **Push Notifications** - APNs setup and debugging
   - Mitigation: Test with physical device early, verify certificates
3. **AWS Deployment** - Infrastructure complexity
   - Mitigation: Use AWS CLI scripts, test health checks locally first

**Buffer Time:** 8+ hours built into estimates for unexpected issues

---

## Success Criteria (MVP Done When...)

✅ User can register with phone number
✅ User can create group with friends
✅ User can record 5-min voice message
✅ User can send message to group
✅ Friend receives push notification
✅ Friend can tap "Play All" and hear message
✅ Message disappears after 48 hours
✅ No crashes during core flow

---

**Next Steps:**
1. Review this breakdown with stakeholder (you!)
2. Setup tracking (GitHub Projects, Trello, or simple checklist)
3. Start with Phase 1 setup tasks
4. Update roadmap as tasks complete

---

**Last Updated:** 2025-11-13
