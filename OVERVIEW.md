# ATT (After the Tone) — Technical Overview

## What It Is

A voice messaging app built around a "Play All" feature — think voicemail, but for groups. Users record short audio messages (up to 5 minutes) in a group, and others can listen to all unheard messages sequentially, like a podcast queue.

**Monorepo structure:**
```
ATT/
├── backend/        # Express + TypeScript API
├── mobile/         # React Native iOS app
└── infrastructure/ # Terraform / AWS
```

---

## Backend

### Stack
- **Express.js + TypeScript** (strict mode), Mongoose/MongoDB Atlas, Firebase Admin SDK, AWS S3 SDK v3, Zod validation, Jest + Supertest for integration tests

### Authentication
Two-step auth:
1. Client verifies phone number via **Firebase Auth** (OTP), gets a Firebase ID token
2. Client exchanges Firebase ID token at `POST /auth` for an **app JWT** (7-day expiry, HS256)
3. All subsequent requests use `Authorization: Bearer <jwt>`

There's also a **development test token bypass** — the backend accepts strings like `"test-user-1"` in non-production `NODE_ENV`. Automatically disabled in production.

### API Endpoints (11 total)

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/auth` | Firebase token → app JWT |
| `POST` | `/groups` | Create group with member phone numbers |
| `GET` | `/groups` | List my groups (with unheard counts) |
| `GET` | `/groups/:id` | Get single group |
| `PUT` | `/groups/:id/members` | Add members |
| `DELETE` | `/groups/:id/members/:userId` | Remove member |
| `POST` | `/messages/upload` | Get presigned S3 PUT URL |
| `POST` | `/messages` | Create message record after upload |
| `GET` | `/groups/:groupId/messages` | List all messages |
| `GET` | `/groups/:groupId/unheard` | Play All endpoint (unplayed, oldest first) |
| `PUT` | `/messages/:id/played` | Mark as played |

### Audio Upload — 3-Call Pattern

The backend never touches audio bytes. The client orchestrates:
1. `POST /messages/upload` → backend validates group membership, returns a **presigned S3 PUT URL** (15-min expiry)
2. Client uploads audio **directly to S3** (bypasses backend entirely)
3. `POST /messages` → backend **verifies the S3 object exists**, then creates the DB record and sends push notifications

This avoids backend bandwidth costs and simplifies scaling.

### Data Models

**User** — `userID` (UUID), `firebaseUID`, `phoneNumber` (E.164), `deviceTokens[]`

**Group** — `groupID`, `name`, `createdBy`, `members[]` (no admin role — all equal), `pendingInvites[]`

**VoiceMessage** — `messageID`, `groupID`, `senderID`, `audioKey` (S3 key), `duration`, `expiresAt` (TTL indexed), `playedBy[]`, `transcript` (null for MVP)

### Key Design Decisions
- **Privacy-first 404s**: Unauthorized access returns 404, not 403, so you can't infer a group's existence
- **MongoDB TTL index** on `expiresAt` auto-deletes messages after 48 hours — no cron job needed
- **No admin role** — any group member can add/remove members
- **12 integration tests** — philosophy: "If a user wouldn't notice it broke, don't test it"

---

## Mobile

### Stack
- **React Native 0.81.5** (bare Expo workflow), TypeScript, Zustand for state, React Navigation, Axios, Firebase Auth, expo-secure-store

### Audio — Two Separate Libraries (by design)

| Library | Purpose |
|--------|---------|
| `react-native-nitro-sound` | Recording + single-message preview playback before sending |
| `react-native-track-player` | Play All feature — queue, background audio, lock screen controls |

These are intentionally kept separate. Mixing them causes listener conflicts and memory leaks.

**Recording config:** AAC codec, mono, 32kbps, 5-min max, auto-stop at limit.

### State Management (Zustand — no Redux)

**`authStore`** — user, JWT token, login/logout, `handleUnauthorized()` (called by API interceptor on 401)

**`groupStore`** — groups array, current group, fetch/create operations

**`audioStore`** — Play All state: `isPlaying`, `currentTrackIndex`, `messages[]`, `hasFinished`. Integrates with TrackPlayer events to mark messages as played when tracks change.

### Navigation Structure

```
RootStack
├── Auth Stack (unauthenticated)
│   ├── Login (phone entry)
│   └── PhoneVerification (OTP)
└── Main Stack (authenticated)
    ├── GroupList (home)
    ├── CreateGroup
    ├── GroupChat
    ├── Recording (modal)
    ├── PlayAll (modal)
    └── Profile
```

Deep linking supported: `afterthetone://groups/:groupId`

### API Client

Axios with two interceptors:
- **Request**: Loads JWT from SecureStore, attaches `Authorization` header
- **Response**: On 401 → calls the registered `unauthorizedHandler` (triggers logout)

All errors return a structured object `{ error, message, status }` — never raw Axios errors.

### Key Principles
- **No local caching** — always fetch fresh from backend
- **No downloads** — audio streams directly from S3 presigned URLs
- **SecureStore** for JWT (encrypted), AsyncStorage for preferences only

---

## Infrastructure

### AWS Services Used
- **ECS Fargate** — serverless container hosting (0.25 vCPU, 512MB, ~$10-15/month)
- **ECR** — Docker image registry
- **S3** — audio file storage (private, server-side encrypted)
- **CloudWatch** — logs (30-day retention)
- **DynamoDB** — Terraform state locking only

### Terraform Layout

```
infrastructure/terraform/
├── bootstrap/    # S3 + DynamoDB for remote Terraform state
├── ecs/          # Fargate cluster, task definition, IAM roles
├── ecr/          # Docker image registry
└── s3-storage/   # Voice message buckets (dev + prod)
```

### S3 Configuration
- Two buckets: `att-voice-messages-dev` / `att-voice-messages-prod`
- All public access blocked — only accessible via presigned URLs or IAM
- AES256 server-side encryption
- CORS configured for iOS direct uploads
- **Lifecycle policy**: Objects under `audio/` auto-delete after 2 days (backup to MongoDB TTL)

### IAM Roles (ECS)
- **Task Execution Role** — ECS control plane: pull ECR images, write CloudWatch logs
- **Task Role** — application: `GetObject`, `PutObject`, `DeleteObject` on the voice messages bucket

### Message Expiry (Double Redundancy)
Messages expire two independent ways:
1. **MongoDB TTL index** on `expiresAt` (database level)
2. **S3 lifecycle policy** on the `audio/` prefix after 2 days (infrastructure level)

If one fails, the other catches it.

---

## Summary of Key Architectural Choices

| Decision | Rationale |
|----------|-----------|
| No local caching | Simpler mobile state, always consistent with server |
| 3-call audio upload | Backend never proxies audio bytes, reduces bandwidth cost |
| Zustand over Redux | Less boilerplate, sufficient for MVP complexity |
| Two audio libraries | Clean separation: recording vs. queued background playback |
| No admin role | Simplifies group management logic significantly |
| 12 integration tests | Focus only on user-visible behavior, no over-testing |
| MongoDB TTL + S3 lifecycle | Defense-in-depth for 48-hour message expiry |
| Privacy-first 404s | Don't leak resource existence to unauthorized callers |
