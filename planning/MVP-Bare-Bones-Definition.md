# MVP Definition - Bare Bones

**Goal:** Get a working app in users' hands ASAP. No frills, no extras, just the core experience.

---

## What the MVP Does (Period.)

### The Experience:
1. **Users** can register with phone number
2. **Groups** can be created and users added to them
3. **Voice messages** can be recorded and sent to a group
4. **Play All** plays all unheard messages chronologically, one after another
5. Messages **expire after 48 hours** automatically

### That's It.

---

## What's In (Minimum Viable)

✅ Phone number registration (simplest method possible)
✅ Create group with phone numbers
✅ Record voice message (up to 5 min)
✅ Send voice message to group
✅ See list of groups
✅ See messages in a group
✅ **Play All** - continuous playback of unheard messages
✅ Mark messages as played
✅ 48-hour auto-deletion
✅ Basic push notifications ("New message from X")

---

## What's Out (Post-MVP)

❌ **Transcription** (post-MVP, but keep data model ready for it)
❌ **Individual message playback** (Play All only for MVP)
❌ **JWT Refresh Tokens** (using 7-day access tokens only for MVP)
❌ Message seeking/scrubbing within Play All
❌ Playback speed control
❌ Waveform visualization
❌ Message reactions or replies
❌ Read receipts
❌ Typing indicators
❌ User profiles/avatars
❌ Group avatars
❌ Search functionality
❌ Message forwarding
❌ Edit group settings
❌ Remove members from group
❌ Fancy animations
❌ Dark mode (pick one mode)
❌ Offline mode (requires network)
❌ Background playback (lock screen controls)
❌ Share extension
❌ Widgets

---

## Technical Decisions for Speed

### Backend:
- **Monolith** - One Express app, no microservices
- **MongoDB Atlas** - Managed, no ops overhead
- **No Redis** - Skip caching layer for MVP
- ~~**Lambda for transcription**~~ - Not in MVP (add post-launch)
- **Direct S3 upload** - Presigned URLs, no API proxy
- **S3 lifecycle: 48h hard delete** - No debugging retention
- **Firebase Authentication** - Phone verification (free, managed)
- **Firebase tokens + JWT** - Verify Firebase tokens, issue our own JWTs
- **Basic APNs** - Simple push only

### iOS:
- **Simple SwiftUI** - No fancy architecture patterns
- **UserDefaults** - No Core Data complexity
- **No local caching** - Stream audio on-demand
- **No background playback** - Foreground only
- **Light mode only** - One theme
- **iOS 17+** - Latest only, no backwards compat

### Infrastructure:
- **Single ECS Fargate task** - No auto-scaling yet
- **Single region** - us-east-1 only
- **No CDN** - Direct S3 access (add CloudFront later if needed)
- **No monitoring dashboards** - Basic CloudWatch logs only
- **Manual deployments** - No CI/CD initially

---

## The MVP User Flow

```
1. Open app
   ↓
2. Enter phone number
   ↓
3. Enter verification code
   ↓
4. See group list (empty)
   ↓
5. Create group "Family" with 2 phone numbers
   ↓
6. Tap into group
   ↓
7. Tap record button
   ↓
8. Record message "Hey everyone!"
   ↓
9. Tap send
   ↓
10. Message appears in group
    ↓
11. Other user opens app
    ↓
12. Sees group with "1 new message"
    ↓
13. Taps "Play All"
    ↓
14. Message plays
    ↓
15. Done.
```

**If this works, we have an MVP.** 🎯

---

## Success Criteria

**MVP is done when:**
- [ ] I can send a voice message to a friend
- [ ] Friend gets notification
- [ ] Friend can play the message
- [ ] Message disappears after 48 hours
- [ ] No crashes

**That's the bar.** Everything else is post-MVP.

---

## Timeline Target

**2-3 weeks** for bare bones MVP if we stay disciplined and don't add extras.

**Week 1:**
- Backend API (auth, groups, messages)
- Basic infrastructure (VPC, ECS, S3, DB)

**Week 2:**
- iOS app (auth, groups, recording, Play All)
- Push notifications

**Week 3:**
- Bug fixes
- Deploy to TestFlight
- Test with real users

---

## Questions for MVP (Only These Matter)

1. ✅ **Phone verification provider?** → **Firebase Authentication** (free, managed, 10K/mo free tier)
2. ✅ **Individual playback or Play All only?** → **Play All only** (individual playback post-MVP)
3. ✅ **Need transcription for MVP?** → **No** (but design system to support it later - don't lock ourselves out)
4. ✅ **Store audio after 48h for debugging?** → **No** (strict 48h deletion, no exceptions)

**All core questions answered!** ✅

---

## Future-Proofing Notes

**Transcription (Post-MVP):**
- Keep `transcript` field in message data model (status: "pending" | "completed" | "failed")
- Design allows adding transcription queue later without migration
- Can add OpenAI Whisper integration + SQS queue when ready
- Existing messages won't have transcripts, new ones will

**Individual Playback (Post-MVP):**
- iOS already has AVAudioPlayer code for recording preview
- Easy to add "tap to play individual message" later
- Play All is the hero feature, individual is enhancement

**JWT Refresh Tokens (Post-MVP):**
- MVP uses 7-day access tokens (industry standard for consumer apps)
- Post-MVP: Add refresh token system (15-min access + 30-day refresh)
- Benefits: Better security, token revocation, shorter damage window if compromised
- Implementation: Add refresh token storage in User model, create /auth/refresh endpoint
- Can add later without breaking existing clients

---

**Remember:** Working app in hands > Perfect app in planning.

**Last Updated:** November 11, 2025
