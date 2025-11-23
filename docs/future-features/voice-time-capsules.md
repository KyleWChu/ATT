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
