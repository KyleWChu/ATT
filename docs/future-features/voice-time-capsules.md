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
1. **Retry with backoff**: If push fails, retry 3x with exponential backoff
2. **In-app badge**: Update unread count even if push fails
3. **Next-open check**: On app launch, check for unlocked-but-unseen capsules
4. **Silent push + local notification**: Send silent push to trigger local notification (more reliable on iOS)

```typescript
const notifyCapsuleUnlock = async (capsule: VoiceMessage) => {
  try {
    await sendPushNotification(capsule.recipientId, {
      title: 'Time Capsule Unlocked!',
      body: `${capsule.sender.name}'s message is ready to play`,
    });
    capsule.timeCapsule.notificationSent = true;
  } catch (error) {
    // Queue for retry
    await notificationRetryQueue.add({ capsuleId: capsule.id });
  }
  await capsule.save();
};
```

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

**Server clock drift**: Ensure NTP sync on all servers. A 5-minute drift could cause early/late unlocks.

**Timezone handling**:
```typescript
// Store unlock time in UTC
const unlockAt = new Date(userSelectedDateTime);
// If user selected "9am their time", convert:
const unlockAtUTC = zonedTimeToUtc(userSelectedDateTime, recipientTimezone);

// Display countdown in recipient's timezone
const displayTime = utcToZonedTime(capsule.timeCapsule.unlockAt, recipientTimezone);
```

**Edge case**: Recipient changes timezone (e.g., travels). Options:
1. Use original timezone (simpler, might unlock at "wrong" local time)
2. Re-calculate based on current location (complex, potentially surprising)

**Recommendation**: Lock to original recipient timezone. If they set "9am birthday", it unlocks at 9am in their home timezone even if they're traveling.

### Access Control Security

The unlock date must be enforced server-side, not just client-side.

```typescript
// Audio fetch endpoint
app.get('/messages/:id/audio', async (req, res) => {
  const message = await VoiceMessage.findById(req.params.id);

  if (message.timeCapsule && !message.timeCapsule.isUnlocked) {
    if (new Date() < message.timeCapsule.unlockAt) {
      return res.status(403).json({
        error: 'Time capsule locked',
        unlockAt: message.timeCapsule.unlockAt
      });
    }
    // Unlock if time has passed but flag not yet updated
    message.timeCapsule.isUnlocked = true;
    await message.save();
  }

  // Return signed URL for audio
  return res.json({ audioUrl: getSignedUrl(message.audioKey) });
});
```

---

## Alternative Approaches

### Alternative A: Client-Side Unlock Enforcement

Instead of server-enforced unlock, trust the client to hide content until unlock time.

**How it works**:
- Send all capsule data including audio URL immediately
- Client checks local time and hides playback until unlock
- Simpler backend, no scheduled jobs

**Why we don't recommend this**:
- Users can manipulate device clock
- Bypassed by API inspection
- Reduces "magic" of unlock moment
- No reliable notification timing

**When it might be acceptable**: If capsules are for fun/novelty only and security doesn't matter.

### Alternative B: Recipient-Triggered Unlock

Instead of calendar date, recipient chooses when to unlock.

**How it works**:
- Sender labels capsule: "Open when you need encouragement"
- Recipient sees locked capsule with label
- Recipient chooses when to unlock

**Pros**:
- More emotionally meaningful
- No scheduling infrastructure needed
- Sender doesn't need to guess timing

**Cons**:
- Loses "surprise" element
- Recipient might forget about it
- Different product behavior

**Recommendation**: Consider this as a separate "Conditional Capsule" feature alongside time-based capsules.

### Alternative C: Recurring Capsules

Auto-resurface capsules on recurring dates (yearly anniversary).

**How it works**:
- Capsule unlocks, plays, then "re-locks" until next year
- Or: Capsule triggers notification on anniversary but stays unlocked

**Complexity**:
- State machine: locked → unlocked → played → (wait 1 year) → resurface
- Need to track "played this cycle"

**Recommendation**: Defer to post-MVP. Simpler to let users create new capsules.

### Alternative D: Batch Unlock Processing

Instead of per-capsule jobs, process all unlocks in batches.

**How it works**:
- Single job runs every minute
- Queries all capsules with `unlockAt <= now AND !isUnlocked`
- Batch processes unlocks and notifications

**Pros**:
- Simpler job management
- Easier to monitor

**Cons**:
- Less precise timing (up to 1-minute variance)
- Large batches could cause notification delays

**Recommendation**: This is actually the best approach for most scales. Use this for MVP.

---

## Testing Considerations

### Unit Tests
- Capsule creation with valid/invalid dates
- Limit enforcement (5 capsules)
- Timezone conversion accuracy

### Integration Tests
- End-to-end capsule flow: create → wait → unlock → notify
- Use time mocking to simulate passage of time
- Verify audio access blocked before unlock

### Load Testing
- Simulate 10k capsules unlocking simultaneously
- Verify notification system handles burst
- Monitor database query performance

### Edge Case Tests
- Capsule recipient deletes account before unlock
- Sender cancels while recipient is offline
- Server restart during unlock processing

---

## Monitoring & Observability

### Key Metrics
- Capsules created per day
- Capsules unlocked per day
- Notification delivery success rate
- Time between unlock and first play

### Alerts
- Job hasn't run in >5 minutes
- Notification failure rate >5%
- Capsules stuck in "unlocking" state

### Dashboards
- Capsule creation trends
- Popular unlock delay durations
- Geographic distribution of capsules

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
