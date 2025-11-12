# Backend API Architecture - SUMMARY

**Quick Reference for Coding Agents**

This is a high-level summary of the complete backend architecture. For detailed code examples and implementation details, see `Phase0B-Backend-API-Architecture.md`.

---

## Purpose

MVP backend architecture for a voice messaging iOS app with "Play All" feature. Timeline: 2-3 weeks. Solo developer, side project.

---

## Tech Stack at a Glance

```
Language:       TypeScript (strict mode)
Framework:      Express.js
Database:       MongoDB Atlas (managed) + Mongoose ODM
Validation:     Zod (TypeScript-native)
Auth:           Firebase Authentication + custom JWT
Storage:        AWS S3 (audio files)
Deployment:     AWS ECS Fargate (0.25 vCPU / 512 MB)
Load Balancer:  Application Load Balancer (HTTPS)
Monitoring:     CloudWatch only (no Datadog)
Testing:        Jest + Supertest (12 integration tests only)
```

---

## Architecture Overview

**Deployment Model:** Monolithic Express app on single ECS Fargate task
- Single container, no microservices
- Future: Can split into microservices post-MVP

**Authentication Flow:**
1. iOS app → Firebase (phone verification)
2. Client gets Firebase ID token
3. Client → Backend POST /auth (exchange Firebase token for JWT)
4. Client uses JWT for all subsequent API calls (30-day expiration)

**Message Flow:**
1. Client requests presigned S3 URL (POST /messages/upload)
2. Client uploads audio directly to S3 (15-min presigned URL)
3. Client creates message record (POST /messages)
4. Backend sends push notifications to group members
5. Messages auto-delete after 48 hours (MongoDB TTL index)

---

## All 32 Decisions

### Architecture & Stack (6 decisions)
1. **Auth:** Firebase + custom JWT (30-day)
2. **Deployment:** Monolithic Express on ECS Fargate
3. **Database:** MongoDB Atlas, no Redis
4. **Language:** TypeScript with strict mode
5. **Validation:** Zod
6. **ORM/ODM:** Mongoose

### API Design (4 decisions)
7. **Endpoints:** Single POST /auth, no admin role, Play All focused
8. **Data Models:** Simplified schemas, transcript field = null (future-proof)
9. **API Versioning:** None for MVP
10. **Rate Limiting:** None for MVP (Firebase handles auth rate limiting)

### Testing (2 decisions)
11. **Strategy:** 12 critical path integration tests only
12. **Gatekeeper:** Test Justification Template required (prevents test bloat)

### Docker & Deployment (6 decisions)
13. **Build:** Single-stage (not multi-stage)
14. **Base Image:** node:20-slim (200MB)
15. **Health Check:** GET /health with database ping
16. **Graceful Shutdown:** SIGTERM handler with 30s timeout
17. **ECS Resources:** 0.25 vCPU / 512 MB, 1 task, no auto-scaling
18. **Load Balancer:** ALB with HTTPS (free SSL via ACM)
19. **Service Discovery:** No (single service)

### Environment & Config (3 decisions)
20. **Config:** .env files + ECS environment variables (no Secrets Manager)
21. **Firebase:** 3 separate env vars (projectId, privateKey, clientEmail)
22. **APNs:** 3 separate env vars (keyId, teamId, key)

### Monitoring & Logging (6 decisions)
23. **Monitoring:** CloudWatch only
24. **Metrics:** Built-in only (CPU, memory, ALB)
25. **Alerting:** SNS email alerts (memory >80%, errors >10, task stopped)
26. **Logging:** Structured JSON
27. **Retention:** 7 days
28. **PII:** NEVER log phone numbers, tokens, or sensitive data

### Security (5 decisions)
29. **HTTPS:** Via ALB with free SSL
30. **S3 Encryption:** Yes (AES256 at rest)
31. **CORS:** Configured for iOS app
32. **API Key:** No (JWT sufficient)
33. **IAM:** Least privilege (S3 read/write, SNS publish only)

---

## API Endpoints (11 total)

**Authentication (1):**
- POST /auth - Register/login (Firebase token → JWT)

**Groups (5):**
- POST /groups - Create group
- GET /groups - List user's groups
- GET /groups/:id - Get group details
- PUT /groups/:id/members - Add/remove members
- DELETE /groups/:id/members/:userId - Leave group

**Messages (5):**
- POST /messages/upload - Get presigned S3 URL
- POST /messages - Create message record
- GET /groups/:groupId/messages - List messages (UI display)
- GET /groups/:groupId/unheard - **Play All endpoint** (chronological unheard)
- PUT /messages/:id/played - Mark as played

**Notifications (1):**
- POST /notifications/register - Register device token

**Health:**
- GET /health - Health check (database ping)

---

## Data Models (3 schemas)

**User:**
- userID (UUID), phoneNumber, deviceTokens[], createdAt

**Group:**
- groupID (UUID), name, members[] (no admin role), createdAt

**VoiceMessage:**
- messageID (UUID), groupID, senderID, audioURL (S3), duration, timestamp
- expiresAt (48-hour TTL), transcript (null for MVP), playedBy[], createdAt

---

## Key Implementation Notes

**No Admin Role:**
- All group members have equal permissions
- Any member can add/remove members
- Creator is just another member

**Play All Logic:**
- Returns messages user hasn't played yet
- Chronological order (oldest first)
- Excludes messages >48 hours old
- Client uses AVQueuePlayer for continuous playback

**Push Notifications:**
- Generic message: "Sent a voice message" (no transcript in MVP)
- Sent to all group members except sender
- Device token cleanup on failure (stale token removal)

**Message Expiration:**
- MongoDB TTL index on expiresAt field
- Automatic deletion after 48 hours
- No manual cleanup needed

---

## Testing Strategy

**12 Tests Total (Critical Paths Only):**
- Authentication (2 tests)
- Group management (3 tests)
- Voice messages (4 tests)
- Play All feature (3 tests)

**Test Justification Template (REQUIRED):**
- Must fill out checklist before adding any test
- High rejection bar to prevent bloat
- Focus: "If a user wouldn't notice it broke, don't test it"

**DO NOT test:**
- Utility functions
- Mongoose models
- Zod validators
- Individual services
- Implementation details

---

## Infrastructure Cost

```
ECS Fargate:              $7/month
ALB:                      $16/month
MongoDB Atlas:            $0-25/month (free tier or paid)
S3 Storage:               $1-5/month
CloudWatch (7-day logs):  $0 (free tier)

Total: ~$25-50/month
```

**Scales to:** ~100 concurrent users

---

## Post-MVP Features (Deferred)

**Transcription:**
- SQS job queue
- Lambda or ECS worker
- OpenAI Whisper API

**Performance:**
- Redis caching
- Multiple ECS tasks + auto-scaling
- Multi-stage Docker build
- Custom CloudWatch metrics

**Security:**
- Rate limiting (API Gateway)
- AWS Secrets Manager
- WAF + DDoS protection
- Audit logging

**API:**
- Versioning (/v1/, /v2/)
- Swagger/OpenAPI docs

---

## Next Steps for Implementation

1. **Project Setup:** TypeScript + Express + Mongoose + Zod + Firebase Admin
2. **Core Features:** Health check → Auth → Groups → Messages → Notifications
3. **Tests:** 12 integration tests (use Test Justification Template)
4. **Deploy:** ECR → ECS → ALB → CloudWatch alarms
5. **Validate:** Test all endpoints, verify health checks, check logs

---

## Important Files

- **Full Architecture:** `Phase0B-Backend-API-Architecture.md` (detailed code examples)
- **MVP Scope:** `MVP-Bare-Bones-Definition.md` (the north star)
- **iOS Architecture:** `Phase0B-iOS-Architecture.md` (to be aligned with this)

---

**Quick Decision Lookup:**

Need to know if we're using...
- TypeScript? **Yes**
- Microservices? **No (monolith)**
- Redis? **No**
- Rate limiting? **No**
- Multi-stage Docker? **No**
- Auto-scaling? **No**
- Secrets Manager? **No**
- Datadog? **No**
- API versioning? **No**

Everything is simplified for MVP. Add complexity post-launch only if needed.

---

**Last Updated:** November 12, 2025
