# Voice Time Capsules

## Overview

Voice Time Capsules allow users to record messages that unlock at a specific future date. This creates anticipation, meaningful moments, and a sense of surprise that makes voice messaging feel more special than instant communication.

---

## Core Concept

- Sender records a voice message and sets an unlock date/time
- Recipient sees a "locked" capsule in their inbox
- On the unlock date, recipient gets notified and can finally listen
- Creates anticipation and delayed gratification

---

## Use Cases

- **Birthdays**: Record a message months in advance that unlocks on their birthday morning
- **Milestones**: "Open when you graduate" or "Open on your wedding day"
- **Encouragement**: "Open when you're having a bad day" (date TBD by recipient?)
- **Anniversaries**: Surprise your friend on the anniversary of when you met
- **New Year**: Send reflections to open next December 31st
- **Just because**: "Open in 6 months and remember this moment"

---

## User Experience

### Sending a Time Capsule

1. User records voice message as normal
2. Toggle "Make this a Time Capsule"
3. Select unlock date (calendar picker)
4. Optional: Add a hint/label ("For your birthday", "Open when you need a laugh")
5. Send - recipient immediately sees locked capsule

### Receiving a Time Capsule

1. Capsule appears in inbox with:
   - Sender name
   - Locked icon/visual
   - Unlock date countdown ("Opens in 47 days")
   - Optional hint from sender
2. Cannot play until unlock date
3. On unlock date: push notification "Your time capsule from [Friend] is ready!"
4. Capsule visual transforms to "unlocked" state
5. Play and enjoy

### Capsule States

| State | Visual | Interaction |
|-------|--------|-------------|
| Locked | Sealed capsule/gift icon, countdown timer | Tap shows "Opens in X days" |
| Unlocking Soon | Glowing/shaking animation (24h before) | Builds anticipation |
| Unlocked | Open capsule, celebratory visual | Tap to play |
| Played | Normal message appearance | Replay anytime |

---

## Memory & Limits

To manage storage costs and keep capsules feeling special:

### Per-User Limits

- **Active Capsules**: Max 5 pending (locked) capsules per user at a time
- **Time Range**: 1 day minimum, 1 year maximum unlock delay
- **Audio Length**: Same as regular messages (e.g., 3 minutes max)

### Storage Strategy

- Capsule audio stored same as regular messages
- Metadata includes: `unlockAt: Date`, `hint?: string`, `isUnlocked: boolean`
- After unlock, treated as normal message for retention

### Limit UX

When user hits limit:
- "You have 5 capsules waiting to be opened. Send more after one unlocks!"
- Show list of pending capsules with unlock dates
- Option to cancel a pending capsule (with confirmation)

---

## Data Model

```typescript
interface IVoiceMessage {
  // ... existing fields

  timeCapsule?: {
    unlockAt: Date;           // When recipient can play
    hint?: string;            // Optional label ("For your birthday")
    isUnlocked: boolean;      // Computed or cached
    unlockedAt?: Date;        // When it actually unlocked
    notificationSent: boolean; // Track if we notified recipient
  };
}
```

---

## Technical Considerations

### Backend Requirements

1. **Scheduled Jobs**: Cron job to check for capsules reaching unlock time
2. **Push Notifications**: Send notification when capsule unlocks
3. **Access Control**: Enforce unlock date on audio fetch endpoint
4. **Timezone Handling**: Store in UTC, display in recipient's timezone

### Mobile Requirements

1. **Date Picker**: Calendar UI for selecting unlock date
2. **Countdown Display**: Real-time countdown on locked capsules
3. **Local Notifications**: Schedule local notification for unlock time
4. **Offline Handling**: Cache unlock times, check on app open

### Edge Cases

- What if sender and recipient are in different timezones? → Use recipient's timezone
- What if recipient hasn't opened app in months? → Capsule waits, notification on next open
- Can sender cancel after sending? → Yes, with confirmation (deletes capsule)
- Can sender see if capsule was played? → Yes, same as regular read receipts

---

## Architectural Considerations

### Database Design

#### Indexing Strategy

```typescript
// Critical indexes for capsule queries
VoiceMessageSchema.index({ 'timeCapsule.unlockAt': 1 }); // For scheduled job
VoiceMessageSchema.index({ 'timeCapsule.notificationSent': 1, 'timeCapsule.unlockAt': 1 }); // Compound for pending notifications
VoiceMessageSchema.index({ senderId: 1, 'timeCapsule.unlockAt': 1 }); // User's pending capsules count
```

**Query patterns to optimize**:
- Find all capsules unlocking in next N minutes
- Count user's active (locked) capsules
- Get user's pending capsules sorted by unlock date

#### Denormalization Tradeoffs

**Option A: Store `isUnlocked` as computed field**
- Pro: Always accurate
- Con: Requires date comparison on every query

**Option B: Store `isUnlocked` as cached boolean, update via job**
- Pro: Fast queries, simple filtering
- Con: Slight delay between unlock time and flag update

**Recommendation**: Use cached boolean, update every minute via job. The 1-minute granularity is acceptable for this use case.

### Scheduled Job Architecture

#### Option A: Cron Job (Simple)

```typescript
// Run every minute
cron.schedule('* * * * *', async () => {
  const capsulesReady = await VoiceMessage.find({
    'timeCapsule.unlockAt': { $lte: new Date() },
    'timeCapsule.isUnlocked': false
  });

  for (const capsule of capsulesReady) {
    await unlockCapsule(capsule);
    await sendPushNotification(capsule.recipientId);
  }
});
```

**Pros**: Simple, easy to understand
**Cons**: Single point of failure, doesn't scale horizontally, missed jobs if server restarts

#### Option B: Message Queue (Bull/BullMQ)

```typescript
// On capsule creation, schedule a job
await capsuleQueue.add('unlock',
  { messageId: capsule.id },
  { delay: capsule.timeCapsule.unlockAt - Date.now() }
);

// Worker processes unlock
capsuleQueue.process('unlock', async (job) => {
  await unlockCapsule(job.data.messageId);
});
```

**Pros**: Reliable, survives restarts, scales horizontally, exact timing
**Cons**: Requires Redis, more infrastructure

#### Option C: Serverless Scheduled Functions (AWS EventBridge / Cloud Tasks)

```typescript
// On capsule creation
await cloudTasks.createTask({
  scheduleTime: capsule.timeCapsule.unlockAt,
  payload: { messageId: capsule.id }
});
```

**Pros**: Highly scalable, managed infrastructure, per-capsule scheduling
**Cons**: Vendor lock-in, cold start latency, more complex setup

**Recommendation**: Start with **Option A (Cron)** for MVP, migrate to **Option B (Queue)** when scaling or if reliability issues arise. Option C is overkill unless you have 100k+ capsules.

### Push Notification Reliability

Notifications are critical—a capsule that unlocks without notification defeats the purpose.

**Challenges**:
- Device offline when unlock happens
- Push token expired
- Notification delivery failures

**Mitigations**:
1. Retry with backoff (3x with exponential delay)
2. Update in-app badge even if push fails
3. On app launch, check for unlocked-but-unseen capsules
4. Use silent push to trigger local notification (more reliable on iOS)

### Storage & Retention

**Long-term capsule storage considerations**:

- Capsules with 1-year delays mean audio stored for 1+ year before first play
- Users may send capsules to friends who become inactive

**Retention Policies**:

| Scenario | Policy |
|----------|--------|
| Capsule never unlocked (user deleted account) | Delete after 30 days post-unlock date |
| Unlocked but never played | Treat as normal message retention |
| Sender cancels capsule | Delete immediately |

**Storage tier optimization**:
- Move locked capsules to cold storage (S3 Glacier / similar) after 30 days
- Restore to hot storage 24h before unlock
- Reduces costs for long-delay capsules

### Clock & Timezone Accuracy

- Ensure NTP sync on all servers (5-minute drift = early/late unlocks)
- Store unlock time in UTC, convert from recipient's timezone
- Display countdown in recipient's local timezone
- **Recommendation**: Lock to original recipient timezone—if they travel, unlock still happens at their "home" time

### Access Control Security

Enforce unlock date server-side on the audio fetch endpoint:
- Return 403 if `unlockAt > now`
- Auto-unlock if time passed but flag not yet updated by job
- Return signed URL only after unlock verification

---

## Alternative Approaches

| Approach | Description | Tradeoffs |
|----------|-------------|-----------|
| **Client-Side Unlock** | Trust client to hide content until unlock time | Simpler but insecure—users can manipulate clock |
| **Recipient-Triggered** | "Open when you need encouragement" | More meaningful but loses surprise; consider as separate "Conditional Capsule" feature |
| **Recurring Capsules** | Auto-resurface yearly | Complex state machine; defer to post-MVP |
| **Batch Processing** | Single job processes all due capsules every minute | **Recommended for MVP**—simpler than per-capsule jobs, 1-minute variance acceptable |

---

## Testing & Monitoring

**Key tests**: Timezone conversion accuracy, limit enforcement, end-to-end flow with time mocking, 10k simultaneous unlocks, recipient account deletion edge case

**Key metrics**: Capsules created/unlocked per day, notification delivery rate, time to first play

**Alerts**: Job not run in >5 min, notification failure >5%, capsules stuck in unlocking state

---

## Implementation Phases

### Phase 1: Core Capsule Flow
- Add time capsule option to recording screen
- Date picker UI
- Locked capsule display in inbox
- Backend unlock date enforcement

### Phase 2: Notifications & Polish
- Push notifications on unlock
- Countdown timers and animations
- Hint/label support
- Cancel capsule functionality

### Phase 3: Limits & Management
- Enforce 5 capsule limit
- "My Pending Capsules" view
- Storage optimization

---

## Future Enhancements

- **Conditional Capsules**: "Open when you need encouragement" (recipient chooses when)
- **Group Capsules**: Multiple friends contribute to one capsule
- **Capsule Chains**: Series of capsules that unlock in sequence
- **Anniversary Auto-Resurface**: Capsules that re-appear yearly

---

## Open Questions

1. Should recipients be able to "shake" a capsule to hear a muffled preview?
2. Should there be a "capsule ceremony" animation when opening?
3. Allow scheduling recurring capsules (same message every year)?
4. Show sender a notification when their capsule is finally played?
