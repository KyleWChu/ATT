# Implementation Roadmap - Phase B MVP

**Timeline:** 2-3 weeks
**Goal:** Ship working voice messaging app with Play All feature

---

## High-Level Sequence

```
Phase 1: Foundation & Setup (Days 1-3)
  ↓
Phase 2: Authentication (Days 4-5)
  ↓
Phase 3: Groups (Days 6-8)
  ↓
Phase 4: Messages & Audio (Days 9-12)
  ↓
Phase 5: Notifications (Days 13-14)
  ↓
Phase 6: Testing & Deploy (Days 15-21)
```

---

## Phase 1: Foundation & Setup (Days 1-3)

**Goal:** Project scaffolding + external services ready

### Setup Tasks (Non-Coding)
- [ ] **Firebase Project Setup** (30 min)
  - Create Firebase project
  - Enable Phone Authentication provider
  - Get GoogleService-Info.plist (iOS)
  - Get Firebase Admin credentials (Backend)
  - **Blocks:** All auth work

- [ ] **MongoDB Atlas Setup** (30 min)
  - Create free tier cluster
  - Get connection string
  - Configure network access (IP whitelist)
  - **Blocks:** Backend database work

- [ ] **AWS Setup** (1 hour)
  - Create/verify AWS account
  - Create S3 bucket for audio files
  - Configure S3 CORS for iOS
  - Create IAM user with S3 permissions
  - **Blocks:** Audio upload/streaming

- [ ] **Apple Developer Account** (if not done)
  - Enroll in Apple Developer Program ($99/year)
  - **Blocks:** TestFlight, push notifications

### Backend Tasks
- [ ] **Project Initialization** (2 hours)
  - Init Node/TypeScript project
  - Install dependencies (Express, Mongoose, Zod, Firebase Admin)
  - Setup ESLint + Prettier
  - Create folder structure
  - Basic server + health check endpoint
  - **Blocks:** All backend work

- [ ] **Database Models** (2 hours)
  - User model (Mongoose schema)
  - Group model
  - VoiceMessage model
  - Test database connection
  - **Blocks:** API endpoints

### iOS Tasks
- [ ] **Xcode Project Setup** (2 hours)
  - Create new iOS project (iOS 17+)
  - Add Firebase SDK via SPM
  - Configure GoogleService-Info.plist
  - Create folder structure (Models, Views, Services)
  - Basic app shell (LaunchView)
  - **Blocks:** All iOS work

**Phase 1 Complete When:**
- ✅ Backend server runs (GET /health returns 200)
- ✅ MongoDB connection works
- ✅ iOS app builds and runs
- ✅ Firebase project created

---

## Phase 2: Authentication (Days 4-5)

**Goal:** Users can register/login with phone number

**Dependencies:** Phase 1 complete

### Backend Tasks
- [ ] **Auth Endpoint** (3 hours)
  - POST /auth - Exchange Firebase token for JWT
  - Firebase Admin SDK verification
  - JWT generation (30-day expiration)
  - User creation/lookup in MongoDB
  - **Blocks:** All authenticated endpoints

- [ ] **Auth Middleware** (1 hour)
  - JWT verification middleware
  - Attach user to request object
  - **Blocks:** Protected endpoints

### iOS Tasks
- [ ] **KeychainManager Service** (1 hour)
  - Save/get/delete JWT token
  - Save/get user ID
  - **Blocks:** Auth persistence

- [ ] **FirebaseAuthService** (2 hours)
  - Phone number verification flow
  - SMS code verification
  - Get Firebase ID token
  - **Blocks:** Auth UI

- [ ] **Auth UI** (3 hours)
  - LoginView (phone number entry)
  - PhoneVerificationView (code entry)
  - Call backend POST /auth
  - Store JWT in Keychain
  - Navigate to GroupListView
  - **Blocks:** Authenticated features

**Phase 2 Complete When:**
- ✅ User can enter phone number
- ✅ Receive SMS code
- ✅ Enter code and get logged in
- ✅ JWT stored in Keychain

---

## Phase 3: Groups (Days 6-8)

**Goal:** Users can create groups and see group list

**Dependencies:** Phase 2 complete (auth working)

### Backend Tasks
- [ ] **Group Endpoints** (4 hours)
  - POST /groups - Create group
  - GET /groups - List user's groups
  - GET /groups/:id - Get group details
  - PUT /groups/:id/members - Add/remove members
  - DELETE /groups/:id/members/:userId - Leave group
  - **Blocks:** Group features in iOS

### iOS Tasks
- [ ] **APIClient Service** (2 hours)
  - Base URLSession setup with async/await
  - JWT authorization header
  - Error handling
  - Group API methods
  - **Blocks:** All API calls

- [ ] **Group Models** (30 min)
  - Group.swift
  - GroupMember.swift
  - **Blocks:** Group views

- [ ] **Group UI** (4 hours)
  - GroupListView (fetch and display)
  - CreateGroupView (name + phone numbers)
  - GroupRow component
  - Pull to refresh
  - **Blocks:** Message features

**Phase 3 Complete When:**
- ✅ User can create group with name + phone numbers
- ✅ Group appears in list
- ✅ Can tap into group (shows empty chat)

---

## Phase 4: Messages & Audio (Days 9-12)

**Goal:** Users can record, send, and play messages

**Dependencies:** Phase 3 complete (groups working)

### Backend Tasks
- [ ] **Message Endpoints** (5 hours)
  - POST /messages/upload - Get presigned S3 URL
  - POST /messages - Create message record
  - GET /groups/:groupId/messages - List messages
  - GET /groups/:groupId/unheard - Play All endpoint
  - PUT /messages/:id/played - Mark as played
  - **Blocks:** Message features in iOS

- [ ] **S3 Integration** (2 hours)
  - Generate presigned URLs (15-min expiration)
  - Validate uploads
  - **Blocks:** Audio uploads

### iOS Tasks
- [ ] **VoiceMessage Model** (30 min)
  - VoiceMessage.swift
  - **Blocks:** Message views

- [ ] **AudioRecorder Service** (3 hours)
  - AVAudioRecorder setup
  - Record to temp file
  - 5-minute max duration
  - Audio settings (AAC, mono, 32kbps)
  - **Blocks:** Recording UI

- [ ] **Recording UI** (3 hours)
  - RecordingView (modal)
  - Timer display
  - Cancel/Stop buttons
  - Upload to S3 with progress
  - Create message record
  - **Blocks:** Sending messages

- [ ] **GroupChatView** (2 hours)
  - Fetch messages (GET /groups/:id/messages)
  - MessageRow component
  - Show sender phone, duration, timestamp
  - Record button (launches RecordingView)
  - **Blocks:** Viewing messages

- [ ] **Play All Feature** (4 hours)
  - PlayAllView (full screen)
  - Fetch unheard (GET /groups/:id/unheard)
  - AVQueuePlayer streaming
  - Progress indicators
  - Skip forward/back
  - Mark as played after each
  - **Blocks:** Core feature complete

**Phase 4 Complete When:**
- ✅ User can record 30-second message
- ✅ Upload succeeds and message appears
- ✅ Tap "Play All" and hear message
- ✅ Message marked as played

---

## Phase 5: Notifications (Days 13-14)

**Goal:** Users get notified of new messages

**Dependencies:** Phase 4 complete (messages working)

### Setup Tasks
- [ ] **APNs Certificate** (1 hour)
  - Create APNs key in Apple Developer portal
  - Download .p8 key file
  - Note key ID and team ID
  - **Blocks:** Push notifications

### Backend Tasks
- [ ] **Notification Endpoint** (1 hour)
  - POST /notifications/register - Store device token
  - **Blocks:** iOS registration

- [ ] **APNs Integration** (3 hours)
  - Send push notification on new message
  - Payload: "New voice message from [phone]"
  - Send to all group members except sender
  - Handle stale tokens
  - **Blocks:** Push working

### iOS Tasks
- [ ] **NotificationManager Service** (2 hours)
  - Request notification permission (after auth)
  - Register device token with backend
  - Handle notification taps
  - Deep link to group
  - **Blocks:** Notification flow complete

**Phase 5 Complete When:**
- ✅ User A sends message
- ✅ User B gets push notification
- ✅ Tap notification → Opens to group
- ✅ Can play message

---

## Phase 6: Testing & Deploy (Days 15-21)

**Goal:** Tests pass, app deployed, ready for users

**Dependencies:** Phases 1-5 complete

### Backend Tasks
- [ ] **Integration Tests** (2 days)
  - Setup test environment
  - Auth tests (2 tests)
  - Group tests (3 tests)
  - Message tests (4 tests)
  - Play All tests (3 tests)
  - **Blocks:** Backend confidence

- [ ] **Docker Setup** (2 hours)
  - Create Dockerfile
  - Build and test locally
  - Push to ECR
  - **Blocks:** ECS deployment

- [ ] **AWS Infrastructure** (4 hours)
  - ECS Fargate task definition
  - Service setup (1 task, no auto-scale)
  - Application Load Balancer
  - SSL certificate (ACM)
  - Environment variables
  - **Blocks:** Production deploy

- [ ] **CloudWatch Alarms** (1 hour)
  - Memory >80%
  - Errors >10
  - Task stopped
  - SNS email alerts
  - **Blocks:** Monitoring

### iOS Tasks
- [ ] **UI Tests** (2 days)
  - Setup XCUITest target
  - Auth flow tests (2 tests)
  - Group tests (2 tests)
  - Recording tests (2 tests)
  - Play All tests (3 tests)
  - Notification test (1 test)
  - **Blocks:** iOS confidence

- [ ] **TestFlight Setup** (1 hour)
  - App Store Connect setup
  - Upload build
  - Internal testing
  - **Blocks:** User testing

### Polish & Bug Fixes
- [ ] **End-to-End Testing** (2 days)
  - Test complete user flow
  - Fix critical bugs
  - Error handling polish
  - Loading states

- [ ] **Production Readiness** (1 day)
  - Environment variables secure
  - Logging configured
  - Error tracking
  - Performance check

**Phase 6 Complete When:**
- ✅ All tests pass
- ✅ Backend deployed to AWS
- ✅ iOS app on TestFlight
- ✅ Complete user flow works end-to-end

---

## Success Metrics

**MVP is DONE when:**
- [ ] Two users can exchange voice messages
- [ ] Push notifications work
- [ ] Play All plays messages chronologically
- [ ] Messages expire after 48 hours
- [ ] No critical bugs
- [ ] Backend deployed and stable
- [ ] iOS app available via TestFlight

---

## Parallel Work Opportunities

**Can work simultaneously:**
- Backend project setup + iOS project setup (Phase 1)
- Backend endpoints + iOS services/models (Phase 2-4)
- Backend tests + iOS tests (Phase 6)

**Must be sequential:**
- Setup → Auth → Groups → Messages → Notifications
- Backend endpoints must be done before iOS integration
- Tests should happen after features work

---

## Risk Areas

**Potential blockers:**
1. **Firebase phone auth setup** - Can be tricky, budget 2-3 hours
2. **S3 presigned URLs** - CORS issues common, test early
3. **AVQueuePlayer streaming** - New to you, may need experimentation
4. **APNs certificate** - Apple Developer setup can be confusing
5. **AWS deployment** - First time on ECS? Budget extra time

**Mitigation:**
- Test risky areas early (Firebase, S3, audio)
- Use Postman/curl to test backend before iOS integration
- Deploy early and often (don't wait until end)

---

## Notes

- This is a **rough estimate** - adjust as you learn
- **Focus on working code over perfect code**
- **Skip nice-to-haves** if timeline gets tight (waveform, etc.)
- **Test incrementally** (don't wait until Phase 6)
- **Deploy backend early** to staging for iOS testing

---

**Last Updated:** November 12, 2025
