# Implementation Roadmap - Task Dependencies & Relationships

**Visual guide to task execution order and parallelization opportunities**

---

## Quick Overview

```
Timeline:     ████████████████████ 15-18 days
Workload:     ~60-70 hours
Solo Dev:     4-5 hours/day
Phases:       9 major phases
Parallelism:  Backend + iOS work can overlap starting Day 3
```

---

## Execution Strategy

**Week 1: Foundation + Backend**
- Days 1-2: Setup (Firebase, AWS, MongoDB)
- Days 2-4: Backend core (auth, database)
- Days 4-7: Backend features (groups, messages, push)
- Days 7-8: Backend testing

**Week 2: iOS Implementation**
- Days 8-10: iOS core (project, auth, services)
- Days 10-14: iOS features (groups, recording, Play All)
- Days 14-15: iOS testing & polish

**Week 3: Deployment + Launch**
- Days 15-17: AWS deployment
- Days 17-18: TestFlight & beta testing
- Buffer time for fixes

---

## Phase Dependency Graph

```
┌─────────────────────────────────────────────────────────────┐
│                    PHASE 1: SETUP                           │
│  Firebase + AWS + MongoDB + Apple Dev + Local Env           │
│                      (Days 1-2)                             │
└───────────────┬─────────────────────────┬───────────────────┘
                │                         │
                ▼                         ▼
┌───────────────────────────┐  ┌─────────────────────────────┐
│  PHASE 2: BACKEND CORE    │  │  (Can start in parallel     │
│  Auth + DB + Models       │  │   after Day 2)              │
│     (Days 2-4)            │  │                             │
└──────────┬────────────────┘  └─────────────────────────────┘
           │
           ▼
┌──────────────────────────────┐
│  PHASE 3: BACKEND FEATURES   │
│  Groups + Messages + Push    │
│       (Days 4-7)             │
└──────────┬───────────────────┘
           │
           ▼
┌──────────────────────────────┐      ┌─────────────────────┐
│  PHASE 4: BACKEND TESTING    │      │  PHASE 5: iOS CORE  │
│    12 Integration Tests      │ ───> │  Project + Services │
│       (Days 7-8)             │      │    (Days 8-10)      │
└──────────────────────────────┘      └────────┬────────────┘
                                               │
                                               ▼
                                    ┌──────────────────────┐
                                    │ PHASE 6: iOS FEATURES│
                                    │ Groups + Record +    │
                                    │      Play All        │
                                    │    (Days 10-14)      │
                                    └──────────┬───────────┘
                                               │
                                               ▼
                                    ┌──────────────────────┐
                                    │ PHASE 7: iOS TESTING │
                                    │  8-10 UI Tests       │
                                    │    (Days 14-15)      │
                                    └──────────┬───────────┘
                                               │
                           ┌───────────────────┴────────────────┐
                           │                                    │
                           ▼                                    ▼
                ┌──────────────────────┐         ┌─────────────────────┐
                │ PHASE 8: DEPLOYMENT  │         │  Backend Running    │
                │  Docker + ECS + ALB  │ <───────│  in Production      │
                │    (Days 15-17)      │         │                     │
                └──────────┬───────────┘         └─────────────────────┘
                           │
                           ▼
                ┌──────────────────────┐
                │ PHASE 9: TESTFLIGHT  │
                │   Beta Testing       │
                │    (Days 17-18)      │
                └──────────────────────┘
```

---

## Detailed Task Flow Map

### Phase 1: Foundation (MUST COMPLETE FIRST)

```
Start
  │
  ├─> [Create Firebase Project] ──────────> Blocks all auth work
  ├─> [Setup MongoDB Atlas] ───────────────> Blocks all database work
  ├─> [Create S3 Bucket] ──────────────────> Blocks all audio work
  ├─> [Setup Apple Dev Account] ───────────> Blocks iOS testing + push
  └─> [Local Dev Environment] ─────────────> Blocks all coding
```

**Critical:** All 5 tasks must complete before ANY coding begins.

---

### Phase 2: Backend Core (Sequential)

```
[Init TypeScript Project] ────> [Setup Env Vars] ────> [Health Check]
         │
         ▼
[Mongoose Connection] ────> [Define Schemas (User, Group, Message)]
         │
         ▼
[Firebase Admin SDK] ────> [JWT Service] ────> [Auth Middleware] ────> [POST /auth]
```

**Output:** Authentication working, database ready
**Blocks:** All backend endpoints, iOS auth

---

### Phase 3: Backend Features (Parallel Groups)

#### Groups Track:
```
[POST /groups] ────> [GET /groups] ────> [GET /groups/:id]
         │
         └──────────> [PUT /groups/:id/members]
         │
         └──────────> [DELETE /groups/:id/members/:userId]
```

#### Messages Track (depends on Groups):
```
[S3 Client Setup] ────> [POST /messages/upload]
         │
         ├──────────────> [POST /messages] ────┐
         │                                     │
         └──────────────> [GET /groups/:groupId/messages]
                                               │
         ┌─────────────────────────────────────┘
         │
         ├──────────────> [GET /groups/:groupId/unheard] (Play All)
         │
         └──────────────> [PUT /messages/:id/played]
```

#### Push Notifications Track (parallel with Messages):
```
[APNs Client Setup] ────> [POST /notifications/register]
         │
         └──────────────> [Add push to message creation]
```

**These 3 tracks can run in parallel!**

---

### Phase 4: Backend Testing (Parallel Tests)

```
[Setup Jest + Supertest]
         │
         ├──────────────> [Auth Tests (2)]
         ├──────────────> [Group Tests (3)]
         ├──────────────> [Message Tests (4)]
         └──────────────> [Play All Tests (3)]
```

**All test suites can be written in parallel**

---

### Phase 5: iOS Core (Sequential Foundation)

```
[Create Xcode Project] ────> [Add Firebase SDK] ────> [Project Structure]
         │
         ▼
[Create Data Models (User, Group, Message, APIModels)]
         │
         ▼
[KeychainManager] ────> [APIClient Foundation] ────┐
         │                                         │
         └──────────────> [FirebaseAuthService] <──┘
         │
         ▼
[LoginView] ────> [PhoneVerificationView]
```

**Output:** User can authenticate and JWT is stored
**Blocks:** All iOS features

---

### Phase 6: iOS Features (Parallel Tracks)

#### Groups Track:
```
[Group API Methods in APIClient]
         │
         ├──────────────> [GroupListView]
         ├──────────────> [CreateGroupView]
         └──────────────> [GroupChatView]
```

#### Recording Track:
```
[AudioRecorder Service] ────> [Upload Methods in APIClient]
         │
         └──────────────> [RecordingView]
```

#### Play All Track (Hero Feature):
```
[AudioPlayer Service] ────> [Play All API Methods]
         │
         └──────────────> [PlayAllView]
```

#### Push Notifications Track:
```
[NotificationManager] ────> [Register after auth]
         │
         └──────────────> [Add notification handling]
```

**All 4 tracks can run in parallel once Phase 5 complete!**

---

### Phase 7: iOS Testing (Parallel Tests)

```
[Setup XCUITest Target]
         │
         ├──────────────> [Auth Flow Tests (2)]
         ├──────────────> [Group Tests (2)]
         ├──────────────> [Recording Tests (2)]
         └──────────────> [Play All Tests (3)]
         │
         ▼
[Polish: Errors + Loading States] ────> [App Icons] ────> [E2E Test]
```

---

### Phase 8: Deployment (Sequential Infrastructure)

```
[Create Dockerfile] ────> [Setup ECR] ────> [Push Image to ECR]
         │
         ▼
[Create Task Definition]
         │
         ▼
[Setup VPC + Networking] ────> [Create ALB + SSL]
         │
         └──────────────> [Deploy ECS Service]
         │
         ▼
[CloudWatch Alarms] ────> [Test Mobile App against Production]
```

---

### Phase 9: Launch (Sequential)

```
[Build React Native App] ────> [Upload to TestFlight]
         │
         └──────────────> [Invite Testers]
         │
         └──────────────> [Gather Feedback + Fix Bugs]
```

---

## Parallelization Opportunities

### Week 1 Optimization (Backend Focus)

**Day 1-2:**
```
[Setup All Services] ← Do in parallel (5 tasks)
```

**Day 3-4:**
```
Backend Track:                    Documentation Track:
[Backend Core Work]      ||       [Update architecture docs]
```

**Day 5-7:**
```
Backend Groups Track:             Backend Messages Track:
[Groups endpoints]       ||       [Messages endpoints]
         ↓                                  ↓
Backend Push Track:               Backend Testing Track:
[Notifications]          ||       [Write tests as features complete]
```

### Week 2 Optimization (Mobile Focus)

**Day 8-10:**
```
Mobile Core Track:                Backend Refinement:
[React Native setup]     ||       [Fix bugs from testing]
         ↓                                  ↓
[Mobile auth screens]    ||       [Deploy to staging]
```

**Day 11-14:**
```
Mobile Groups Track:              Mobile Recording Track:
[Group screens]          ||       [Audio recording]
         ↓                                  ↓
Mobile Play All Track:            Mobile Push Track:
[Play All screen]        ||       [Notifications]
```

### Week 3 Optimization (Deploy + Test)

**Day 15-17:**
```
AWS Infrastructure Track:         Mobile Final Polish Track:
[VPC, ALB, ECS setup]    ||       [Bug fixes, UI polish]
```

---

## Critical Path Analysis

**Longest Dependency Chain (Cannot Parallelize):**

```
1. Setup (Firebase + AWS + MongoDB)           [Day 1-2]      ~4 hours
         ↓
2. Backend Auth (Firebase → JWT → Middleware) [Day 2-3]      ~4 hours
         ↓
3. Backend Groups Endpoints                   [Day 4-5]      ~4 hours
         ↓
4. Backend Messages Endpoints                 [Day 5-6]      ~5 hours
         ↓
5. Backend Testing                            [Day 7-8]      ~6 hours
         ↓
6. Mobile Core (React Native + Auth)          [Day 8-10]    ~11.5 hours
         ↓
7. Mobile Groups + Recording                  [Day 10-12]    ~8 hours
         ↓
8. Mobile Play All (Hero Feature)             [Day 12-13]    ~4 hours
         ↓
9. Mobile Testing + Polish                    [Day 14-15]    ~6 hours
         ↓
10. AWS Deployment                            [Day 15-17]    ~7 hours
         ↓
11. TestFlight Launch                         [Day 17-18]    ~2 hours
```

**Total Critical Path Time:** ~62 hours (15-16 days at 4 hours/day)

---

## Risk Mitigation Map

### High-Risk Areas with Fallback Plans

```
┌─────────────────────────────────────────────────────────────┐
│  RISK: react-native-track-player Setup (Play All)           │
├─────────────────────────────────────────────────────────────┤
│  Mitigation:                                                │
│  - Allocate 2-3 hours for track-player setup on Day 10      │
│  - Follow official docs for Expo ejection                   │
│  - Test background audio early with physical device         │
│  Fallback: Use expo-av with manual queue if needed          │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│  RISK: Push Notifications Debugging (APNs)                  │
├─────────────────────────────────────────────────────────────┤
│  Mitigation:                                                │
│  - Test with physical device on Day 13                      │
│  - Verify certificates in advance                           │
│  - Use Firebase Cloud Messaging as backup                   │
│  Fallback: Poll for new messages if push fails              │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│  RISK: AWS Deployment Complexity (ECS + ALB)                │
├─────────────────────────────────────────────────────────────┤
│  Mitigation:                                                │
│  - Use Infrastructure as Code (save CLI commands)           │
│  - Test Docker locally before ECR push                      │
│  - Verify health checks work in staging                     │
│  Fallback: Deploy to Heroku for quick launch                │
└─────────────────────────────────────────────────────────────┘
```

---

## Dependency Matrix

| Task Category | Depends On | Blocks |
|--------------|------------|--------|
| **Setup** | Nothing | Everything |
| **Backend Auth** | Setup, DB schemas | All backend endpoints, iOS auth |
| **Backend Groups** | Backend auth | iOS groups, messages |
| **Backend Messages** | Backend auth, groups | iOS recording, Play All |
| **Backend Push** | Backend auth | iOS notifications |
| **Backend Tests** | All backend features | Production deployment confidence |
| **iOS Auth** | Firebase SDK, backend auth | All iOS features |
| **iOS Groups** | iOS auth, backend groups | Group chat, recording |
| **iOS Recording** | iOS auth, backend messages | Sending messages |
| **iOS Play All** | iOS auth, backend messages | Core MVP feature |
| **iOS Push** | iOS auth, backend push | User engagement |
| **iOS Tests** | All iOS features | TestFlight confidence |
| **AWS Deploy** | Backend complete, tests pass | Production backend |
| **TestFlight** | iOS complete, backend deployed | Beta testing |

---

## Tracking Progress

### Recommended Daily Updates

Create a simple tracking board with these swim lanes:

```
┌──────────────┬──────────────┬──────────────┬──────────────┐
│   BLOCKED    │   TO DO      │  IN PROGRESS │     DONE     │
├──────────────┼──────────────┼──────────────┼──────────────┤
│ (waiting on) │ (ready now)  │ (today's)    │ (completed)  │
│              │              │   work)      │              │
└──────────────┴──────────────┴──────────────┴──────────────┘
```

**Daily Checklist:**
1. What did I complete yesterday?
2. What's in progress today?
3. What's blocked and why?
4. What's ready to start next?

### Milestone Checkpoints

```
✅ Day 2:  All setup complete (Firebase, AWS, MongoDB)
✅ Day 4:  Backend auth working (POST /auth)
✅ Day 7:  All backend endpoints done
✅ Day 8:  Backend tests passing (12 tests)
✅ Day 10: iOS auth screens implemented (E2E testing on device after Task #44)
☐ Day 12: User can record and send message
☐ Day 14: Play All feature working
☐ Day 15: All iOS tests passing (8-10 tests)
☐ Day 17: Backend deployed to AWS
☐ Day 18: TestFlight build uploaded
```

---

## Adjustable Variables

If timeline needs compression:

**Cut Scope:**
- Skip push notifications (add post-MVP)
- Skip some tests (keep critical path only)
- Use Heroku instead of AWS ECS

**Add Resources:**
- Contract out AWS deployment
- Use template for iOS UI

**Extend Timeline:**
- Add 1 week buffer (21 days total)
- Spread work to 3 hours/day

---

## Success Metrics

**MVP is complete when:**

✅ **Backend Ready:**
- All 11 endpoints working
- 12 integration tests passing
- Deployed to AWS with monitoring
- Health checks passing

✅ **iOS Ready:**
- User can authenticate
- User can create group and send message
- Play All feature works
- 8-10 UI tests passing
- TestFlight build available

✅ **Integration Working:**
- Mobile app talks to production backend
- Push notifications deliver
- Audio uploads to S3 and plays back
- Messages expire after 48 hours

---

## Next Actions

1. ✅ Review this roadmap
2. ⬜ Choose tracking method (GitHub Projects, Trello, Notion, etc.)
3. ⬜ Block calendar for 2-3 weeks (4-5 hours/day)
4. ✅ Start Phase 1: Create Firebase project
5. ✅ Setup MongoDB Atlas cluster
6. ✅ Create AWS account and S3 bucket
7. ✅ Setup local development environment
8. ⬜ Update this roadmap as you complete phases

---

**Last Updated:** 2025-11-29
**Status:** Phase 6 - Push Notifications Complete (Tasks #26, #27, #28, #54 ✅)
**Completed:** Backend FCM integration via Firebase Admin SDK, mobile notification service with @react-native-firebase/messaging, POST /notifications/register endpoint, notification sending on message creation
**Deferred:** Tasks #68-70 (VPC, ALB, ECS deployment) - no users yet, focus on MVP features instead
**Next:** Tasks #55-56 (notification registration after auth, deep linking) OR other MVP features

