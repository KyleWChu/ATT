# ATT (After the Tone) — Systems Design

## High-Level Architecture

```mermaid
graph LR
    subgraph Client["📱 Client — React Native iOS"]
        direction TB
        UI["Screens<br/>Login · Groups · Chat<br/>Record · PlayAll"]
        Stores["Zustand Stores<br/>authStore · groupStore · audioStore"]
        AxiosClient["Axios API Client<br/>JWT interceptors"]
        AudioLibs["Audio<br/>nitro-sound · track-player"]
        FirebaseSDK["Firebase SDK<br/>Phone Auth"]
    end

    subgraph FirebaseExternal["🔐 Firebase"]
        direction TB
        FirebaseAuth["Firebase Auth<br/>Phone OTP"]
        FCM["FCM<br/>Push → APNs → iOS"]
    end

    subgraph AWS["☁️ AWS"]
        direction TB
        subgraph Fargate["ECS Fargate — 0.25 vCPU · 512MB"]
            JWTMiddleware["Auth Middleware<br/>JWT verify HS256"]
            Express["Express.js API<br/>11 endpoints"]
        end
        S3["S3<br/>AES256 · Private<br/>Lifecycle: 2d TTL"]
        ECR["ECR<br/>Docker images"]
        CW["CloudWatch<br/>Logs 30d"]
    end

    subgraph MongoDB["🍃 MongoDB Atlas"]
        DB["users · groups<br/>voiceMessages<br/>TTL index 48h"]
    end

    %% ── Auth Flow ──────────────────────────────────────
    FirebaseSDK -->|"① OTP"| FirebaseAuth
    FirebaseAuth -->|"② Firebase token"| FirebaseSDK
    FirebaseSDK -->|"③ POST /auth"| JWTMiddleware
    JWTMiddleware -->|"④ App JWT 7d"| AxiosClient

    %% ── API Calls ──────────────────────────────────────
    AxiosClient -->|"Bearer JWT"| JWTMiddleware
    JWTMiddleware --> Express
    Express <-->|"CRUD"| DB

    %% ── Audio Upload (3-call pattern) ──────────────────
    AxiosClient -->|"① /messages/upload"| Express
    Express -->|"② Presigned PUT 15m"| AxiosClient
    AudioLibs -->|"③ PUT direct"| S3
    AxiosClient -->|"④ POST /messages"| Express
    Express -->|"⑤ HEAD verify"| S3

    %% ── Audio Playback ─────────────────────────────────
    Express -->|"Presigned GET 60m"| AxiosClient
    AudioLibs -->|"stream"| S3

    %% ── Push Notifications ─────────────────────────────
    Express -->|"Multicast FCM"| FCM
    FCM -->|"APNs → device"| Client

    %% ── Infrastructure ─────────────────────────────────
    ECR -->|"Pull image on deploy"| Fargate
    Fargate -->|"Write logs"| CW
```

---

## Key Flow: Audio Upload (3-Call Pattern)

> The backend never touches audio bytes — the client orchestrates everything.

```mermaid
sequenceDiagram
    participant App as 📱 Mobile App
    participant API as 🖥 Backend (ECS)
    participant S3 as 🪣 AWS S3
    participant DB as 🍃 MongoDB

    App->>API: POST /messages/upload { groupID }
    API->>API: Verify user is group member
    API->>API: Generate messageID (UUID)
    API-->>App: { uploadUrl (presigned PUT, 15m), messageID }

    App->>S3: PUT audio/groupID/messageID.m4a
    Note over App,S3: Direct upload — bypasses backend<br/>Content-Type: audio/mp4

    App->>API: POST /messages { groupID, messageID, duration }
    API->>S3: HEAD audio/groupID/messageID.m4a
    S3-->>API: 200 OK (file exists)
    API->>DB: Insert VoiceMessage (expiresAt = now + 48h)
    API->>API: Send push notifications (async, non-blocking)
    API-->>App: { message, audioUrl (presigned GET, 60m) }
```

---

## Key Flow: Authentication

```mermaid
sequenceDiagram
    participant App as 📱 Mobile App
    participant Firebase as 🔐 Firebase Auth
    participant API as 🖥 Backend (ECS)
    participant DB as 🍃 MongoDB

    App->>Firebase: signInWithPhoneNumber(+1xxx)
    Note over App,Firebase: Simulator: appVerificationDisabledForTesting=true<br/>Real device: silent APNs push
    Firebase-->>App: confirmationResult

    App->>Firebase: confirmation.confirm(otpCode)
    Firebase-->>App: userCredential

    App->>Firebase: getIdToken()
    Firebase-->>App: firebaseIdToken (JWT)

    App->>API: POST /auth { firebaseToken }
    API->>Firebase: verifyIdToken(firebaseToken)
    Firebase-->>API: { uid, phoneNumber }
    API->>DB: findOrCreate User by firebaseUID
    API-->>App: { token (app JWT, 7d), user }

    Note over App: Store JWT in expo-secure-store<br/>Attach to all future requests
```

---

## Data Models

```
┌─────────────────────────────────────────────────────────────────────┐
│ User                          Group                                  │
│ ─────────────────────         ─────────────────────                 │
│ userID        (UUID, PK)      groupID        (UUID, PK)             │
│ firebaseUID   (unique)        name           (string)               │
│ phoneNumber   (E.164, unique) createdBy      → userID               │
│ deviceTokens  [{ token,       members[]      [{ userID, joinedAt }] │
│                platform,      pendingInvites [{ phone, invitedBy }] │
│                registeredAt}] createdAt / updatedAt                 │
│ lastLoginAt                                                          │
└─────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────┐
│ VoiceMessage                                                          │
│ ────────────────────────────────────────────────────────────────────  │
│ messageID     (UUID, PK)                                              │
│ groupID       → Group.groupID        (compound index w/ timestamp)   │
│ senderID      → User.userID                                           │
│ audioKey      (S3 key: audio/{groupID}/{messageID}.m4a)              │
│ duration      (seconds, 1–300)                                        │
│ timestamp     (auto-set)                                              │
│ expiresAt     (timestamp + 48h) ◄── TTL index (auto-delete)          │
│ playedBy[]    [userID, ...]    ◄── compound index w/ groupID         │
│ transcript    null | { text, status, processedAt }                   │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Infrastructure (Terraform)

```
AWS Account
├── ECR Repository          att-backend (Docker images)
│
├── ECS Fargate Cluster     att-backend-dev / att-backend-prod
│   └── Task Definition
│       ├── CPU: 0.25 vCPU (256) · RAM: 512MB
│       ├── Port: 3000
│       ├── Health check: GET /health (30s interval)
│       ├── IAM Task Execution Role → pull ECR, write CloudWatch
│       └── IAM Task Role → S3 GetObject / PutObject / DeleteObject
│
├── S3 Buckets
│   ├── att-voice-messages-dev
│   └── att-voice-messages-prod
│       ├── Encryption: AES256 (mandatory)
│       ├── Public access: fully blocked
│       ├── CORS: allow PUT/GET for iOS uploads
│       └── Lifecycle: audio/ prefix → delete after 2 days
│
├── CloudWatch Log Groups
│   └── /ecs/att-backend-{env}/att-api-{env} (30d retention)
│
└── Terraform Remote State
    ├── S3 bucket (state files, versioned)
    └── DynamoDB table (state locking)
```

---

## Message Expiry — Defense in Depth

```
Message created
      │
      ├── MongoDB sets expiresAt = timestamp + 48h
      │         │
      │         └── TTL index fires → document deleted from DB
      │
      └── S3 object key: audio/{groupID}/{messageID}.m4a
                │
                └── Lifecycle rule: audio/ prefix → delete after 2 days

Both run independently — if one fails, the other still cleans up.
```

---

## Design Decisions Summary

| Decision | Trade-off |
|----------|-----------|
| **3-call audio upload** | Backend never proxies audio → cheaper bandwidth, but client handles retry logic |
| **48h TTL (MongoDB + S3)** | Simple expiry model → no user-controlled deletion in MVP |
| **No local caching** | Always fresh data → more API calls, simpler state |
| **Zustand over Redux** | Less boilerplate → less tooling/devtools |
| **Two audio libraries** | Clean separation → nitro-sound for recording, track-player for queued playback |
| **No admin role** | Simpler group logic → any member can add/remove others |
| **Privacy-first 404s** | Can't probe group existence → 403 would leak resource info |
| **Monolithic Fargate** | Simple deploy at MVP scale → not microservices |
