# Context for Task Breakdown Session

**Your Mission:** Break Phase B architecture into actionable tasks for 2-3 week MVP implementation. While creating actionable tasks, also create an implementation roadmap, that is a map or a graph of how the tasks relate to one another. This roadmap will be updated as we complete tasks.

---

## Quick Context

**What:** Voice messaging iOS app with "Play All" feature
**Timeline:** 2-3 weeks (solo developer, side project)
**Status:** Architecture complete, ready for implementation

---

## Key Documents (Read These First)

**Must Read:**
1. `/planning/MVP-Bare-Bones-Definition.md` - The north star (what's in/out)
2. `/planning/Phase0B-Backend-API-Architecture-SUMMARY.md` - Backend overview
3. `/planning/Phase0B-iOS-Architecture-SUMMARY.md` - iOS overview

**Optional (for details):**
- `/planning/Phase0B-Backend-API-Architecture.md` - Full backend spec
- `/planning/Phase0B-iOS-Architecture.md` - Full iOS spec

---

## Architecture TL;DR

### Backend
- **Stack:** TypeScript + Express + MongoDB + Firebase Auth + S3
- **Deployment:** Single ECS Fargate task
- **No caching:** MongoDB is source of truth
- **11 API endpoints:** Auth (1), Groups (5), Messages (5)
- **Testing:** 12 integration tests only

### iOS
- **Stack:** Swift + SwiftUI + AVFoundation + URLSession
- **No MVVM:** Simple SwiftUI (Views + Services)
- **No caching:** Stream audio from S3 on-demand
- **Testing:** 8-10 UI tests only

### Key Alignment
- Both require network (no offline mode)
- Backend tracks state (playedBy[], expiresAt)
- No admin roles (all group members equal)
- Messages expire after 48 hours

---

## What's In MVP

✅ Phone authentication (Firebase)
✅ Create groups with phone numbers
✅ Record voice message (up to 5 min)
✅ Send to group
✅ **Play All** - continuous playback of unheard messages
✅ Mark as played
✅ 48-hour auto-deletion
✅ Push notifications

---

## What's OUT of MVP

❌ Individual message playback (Play All only)
❌ Transcription
❌ Background playback
❌ Dark mode
❌ Waveform visualization (optional if time)
❌ Local data caching
❌ Offline mode

---

## Task Breakdown Requirements

**Your job is to create:**

1. **Detailed task list** organized by phase
2. **Dependencies** (what blocks what)
4. **Setup tasks** (Firebase, AWS, MongoDB - non-coding)
5. **Implementation tasks** (backend + iOS)
6. **Testing tasks** (integration + UI tests)
7. **Deployment tasks** (AWS infrastructure)

**Format output to match:**
- `/implementation/01-IMPLEMENTATION-ROADMAP.md` (high-level sequence)

---

## Constraints

**Timeline:** 2-3 weeks
**Developer:** Solo, learning AVFoundation
**Philosophy:** Ship fast, add complexity later
**Testing:** Critical paths only (not exhaustive)

---

## Task Categories to Consider

### Setup (Non-Coding)
- Firebase project setup
- MongoDB Atlas setup
- AWS account + S3 bucket
- Apple Developer account
- APNs certificate setup

### Backend Implementation
- Project scaffolding
- Database models
- API endpoints (11 total)
- S3 integration
- Push notifications
- Testing

### iOS Implementation
- Xcode project setup
- Data models
- Services (API client, audio, etc.)
- Views (auth, groups, messages)
- Testing

### Deployment
- Docker + ECR
- ECS Fargate setup
- ALB + SSL
- Environment variables
- CloudWatch alarms

---

## Success Criteria

**Done when:**
- User can send voice message to friend
- Friend gets notification
- Friend can play message via "Play All"
- Message disappears after 48 hours
- No crashes

---

## Notes for Task Breakdown

- Some tasks can run in parallel (backend + iOS setup)
- Auth must be done before groups/messages
- Backend endpoints should be done before iOS integration
- Testing can happen incrementally (don't wait until end)
- Setup tasks block everything else

**Break tasks into ~1-4 hour chunks** (not multi-day epics)

---

## Output Format

Create tasks in this structure:

```markdown
## Phase 1: Foundation & Setup (Days 1-3)

### Setup Tasks (Non-Coding)
- [ ] Create Firebase project (30 min)
  - Dependencies: None
  - Blocks: All auth work

- [ ] Setup MongoDB Atlas (30 min)
  - Dependencies: None
  - Blocks: Backend database work

### Backend Tasks
- [ ] Initialize Node/TypeScript project (1 hour)
  - Dependencies: None
  - Blocks: All backend work

### iOS Tasks
- [ ] Create Xcode project (1 hour)
  - Dependencies: None
  - Blocks: All iOS work
```

---

**Ready?** Read the 3 summary documents above, then create detailed task breakdown in `/implementation/02-TASK-BREAKDOWN.md`
