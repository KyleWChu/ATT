# Voice Reactions & Profile Sounds

## Overview

Replace static visual reactions with voice-based micro-responses, and let users express their identity through sound instead of (or alongside) profile pictures. This reinforces the app's voice-first philosophy.

---

## Part 1: Voice Reactions

### Concept

Instead of tapping a heart emoji to react, users record a 2-3 second voice reaction. Hear your friend actually laugh instead of seeing "haha". Hear their genuine "aww" or surprised gasp.

### Why This Matters

- **More authentic**: A real laugh conveys so much more than "😂"
- **Lower effort than a full reply**: Quick reaction without composing a response
- **Keeps conversation voice-first**: Even reactions are audio

---

### User Experience

#### Sending a Voice Reaction

1. Long-press on any voice message
2. Quick-record button appears (like Instagram voice messages)
3. Hold to record (max 3 seconds)
4. Release to send
5. Reaction attaches to the message

#### Receiving Voice Reactions

- Small indicator on message showing reaction count
- Tap to play reactions (auto-play in sequence if multiple)
- Show who reacted with small avatar

#### Reaction Presets (Optional)

For users who want quick reactions without recording:

- Pre-recorded personal reactions: Record your own laugh, gasp, "nice!", etc.
- Access via quick-tap (not long-press)
- Feels personal because it's YOUR voice, but convenient

---

### Data Model

```typescript
interface IVoiceReaction {
  id: string;
  messageId: string;          // Message being reacted to
  senderId: string;
  audioUrl: string;
  duration: number;           // Max 3000ms
  createdAt: Date;
}

interface IVoiceMessage {
  // ... existing fields
  reactions?: IVoiceReaction[];
  reactionCount?: number;     // Denormalized for quick display
}
```

---

### Technical Considerations

- **Storage**: Very short clips, minimal storage impact
- **Recording**: Same audio pipeline as messages, just shorter
- **Playback**: Queue multiple reactions, play sequentially
- **Notifications**: "Sarah reacted to your message" (don't auto-play in notification)

---

## Part 2: Profile Sounds

### Concept

Your profile "picture" is actually a sound. A 3-5 second audio clip that represents you. Friends hear your profile sound when they visit your profile or when you appear in certain contexts.

### Why This Matters

- **Voice-first identity**: You ARE your voice in this app
- **More personal than photos**: Hearing someone's voice is intimate
- **Creative expression**: Catchphrase, sound, vibe—not just appearance

---

### What is a Profile Sound?

Examples of what users might record:
- A greeting: "Hey, it's me!"
- A catchphrase: "Let's gooo"
- A sound effect: *beatbox*, *whistle*, *hum*
- A mood: *peaceful breath*, *energetic "woohoo"*
- Inside joke with friends

---

### User Experience

#### Setting Your Profile Sound

1. Go to Profile settings
2. Tap "Profile Sound" (shows current or "Add sound")
3. Record 3-5 second clip
4. Preview and save
5. Optional: Still have profile picture alongside

#### Where Profile Sounds Play

| Context | Behavior |
|---------|----------|
| **Viewing someone's profile** | Auto-play on profile open |
| **New friend added** | Play their profile sound as introduction |
| **Friend list browsing** | Tap avatar to hear profile sound |
| **Reactions (optional)** | Tiny profile sound plays before voice reaction |

#### Profile Sound States

- **No sound set**: Show prompt to record one
- **Sound set**: Show waveform visualization as "avatar"
- **Playing**: Animated waveform

---

### Visual Representation

Since this is a voice app, consider representing profile sounds visually:

- **Waveform avatar**: Show audio waveform in a circle (like a profile pic)
- **Color from audio**: Generate color palette from audio characteristics
- **Animated on play**: Waveform pulses when sound plays

```
    ╭─────────────╮
    │  ∿∿∿∿∿∿∿∿  │   <- Waveform as avatar
    │  ∿∿∿∿∿∿∿∿  │
    ╰─────────────╯
       @sarah
```

---

### Data Model

```typescript
interface IUserProfile {
  // ... existing fields

  profileSound?: {
    audioUrl: string;
    duration: number;         // Max 5000ms
    waveform?: number[];      // For visual representation
    updatedAt: Date;
  };

  // Optional: preset reactions
  reactionPresets?: {
    id: string;
    label: string;            // "My laugh", "Surprised"
    audioUrl: string;
    duration: number;
  }[];
}
```

---

### Technical Considerations

- **Caching**: Profile sounds should be aggressively cached
- **Bandwidth**: 3-5 seconds of audio is tiny (~50-100KB)
- **Opt-out**: Some users may find auto-play annoying—add setting
- **Waveform generation**: Generate on upload, store for quick display

---

## Architectural Considerations

### Database Design for Reactions

#### Option A: Embedded Array (Current Model)

```typescript
interface IVoiceMessage {
  reactions?: IVoiceReaction[];  // Embedded in message document
  reactionCount?: number;
}
```

**Pros**:
- Single query to get message + reactions
- Atomic updates
- Simple to implement

**Cons**:
- Document size grows with reactions (16MB BSON limit)
- Can't query reactions independently
- Updating one reaction requires rewriting array

**Best for**: Low reaction volume (<50 per message)

#### Option B: Separate Collection

```typescript
// Messages collection
interface IVoiceMessage {
  reactionCount?: number;  // Denormalized count only
}

// Reactions collection
interface IVoiceReaction {
  id: string;
  messageId: string;        // Reference to parent
  senderId: string;
  audioUrl: string;
  duration: number;
  createdAt: Date;
}

// Index for efficient queries
ReactionsSchema.index({ messageId: 1, createdAt: -1 });
```

**Pros**:
- Unlimited reactions per message
- Can query/aggregate reactions independently
- Smaller message documents

**Cons**:
- N+1 query problem (need to fetch reactions separately)
- More complex updates

**Best for**: High reaction volume, analytics needs

#### Option C: Hybrid Approach (Recommended)

```typescript
interface IVoiceMessage {
  reactionCount: number;
  reactionPreviews: IVoiceReaction[];  // First 3-5 reactions only
}

// Separate collection for full reaction list
```

**Pros**:
- Fast preview without extra query
- Scales to unlimited reactions
- Best of both worlds

**Implementation**:
```typescript
const addReaction = async (messageId: string, reaction: IVoiceReaction) => {
  // Add to reactions collection
  await Reaction.create({ ...reaction, messageId });

  // Update message with count and preview
  await VoiceMessage.findByIdAndUpdate(messageId, {
    $inc: { reactionCount: 1 },
    $push: {
      reactionPreviews: {
        $each: [reaction],
        $slice: -5  // Keep only last 5 in preview
      }
    }
  });
};
```

### N+1 Query Prevention

When loading a conversation, avoid fetching reactions one message at a time.

```typescript
// Bad: N+1 queries
const messages = await Message.find({ conversationId });
for (const message of messages) {
  message.reactions = await Reaction.find({ messageId: message.id });
}

// Good: Batch fetch
const messages = await Message.find({ conversationId });
const messageIds = messages.map(m => m.id);
const reactions = await Reaction.find({ messageId: { $in: messageIds } });

// Group reactions by message
const reactionsByMessage = groupBy(reactions, 'messageId');
messages.forEach(m => {
  m.reactions = reactionsByMessage[m.id] || [];
});
```

### CDN & Caching Strategy

#### Profile Sounds

Profile sounds are read-heavy (every profile view, every reaction) but rarely updated.

**Caching layers**:
1. **CDN (CloudFront/Fastly)**: Cache with long TTL (7 days)
2. **Device cache**: Store in app's cache directory
3. **Memory cache**: Keep recently accessed in RAM

**Cache invalidation**:
```typescript
const updateProfileSound = async (userId: string, newAudioUrl: string) => {
  // Update database
  await User.findByIdAndUpdate(userId, {
    'profileSound.audioUrl': newAudioUrl,
    'profileSound.updatedAt': new Date()
  });

  // Invalidate CDN cache
  await cdn.invalidate(`/profile-sounds/${userId}/*`);

  // Notify clients to refresh
  await pushToUser(userId, { type: 'PROFILE_SOUND_UPDATED' });
};
```

**URL strategy**:
```
https://cdn.app.com/profile-sounds/{userId}/{hash}.m4a
```
- Include content hash in URL for automatic cache busting
- Long cache TTL since URL changes on update

#### Voice Reactions

Reactions are write-once, read-many.

**Caching**:
- CDN cache with very long TTL (30 days)
- Reactions never update, so no invalidation needed
- URL: `https://cdn.app.com/reactions/{reactionId}.m4a`

### Real-Time Sync

When a reaction is added, other users viewing that message should see it immediately.

#### Option A: Polling

```typescript
// Client polls every 30 seconds
const refreshReactions = async () => {
  const reactions = await api.getReactions(messageId);
  setReactions(reactions);
};
```

**Pros**: Simple, works everywhere
**Cons**: Delayed updates, unnecessary requests

#### Option B: WebSocket Events

```typescript
// Server pushes reaction events
socket.on('reaction:new', (data) => {
  if (data.messageId === currentMessageId) {
    setReactions(prev => [...prev, data.reaction]);
  }
});

// Server-side
const addReaction = async (reaction: IVoiceReaction) => {
  await Reaction.create(reaction);
  socket.to(`message:${reaction.messageId}`).emit('reaction:new', { reaction });
};
```

**Pros**: Instant updates
**Cons**: Requires WebSocket infrastructure, connection management

#### Option C: Push Notification + Fetch

```typescript
// Send silent push when reaction added
await sendSilentPush(messageOwnerId, {
  type: 'NEW_REACTION',
  messageId: reaction.messageId
});

// Client fetches on receiving push
onSilentPush('NEW_REACTION', async (data) => {
  const reactions = await api.getReactions(data.messageId);
  updateReactionsInState(data.messageId, reactions);
});
```

**Pros**: Works with existing push infra, efficient
**Cons**: Slight delay, requires app to be running

**Recommendation**: Option C for MVP (already have push), add WebSocket (Option B) for conversation view where real-time matters.

### Profile Sound Versioning

What happens when a user updates their profile sound while others have cached the old one?

**Strategy**:
```typescript
interface IProfileSound {
  audioUrl: string;
  version: number;      // Increment on each update
  updatedAt: Date;
}

// When fetching friend list
const friends = await User.find({ _id: { $in: friendIds } })
  .select('name profileSound.audioUrl profileSound.version');

// Client caches with version key
await cache.set(`profile-sound:${userId}:${version}`, audioData);

// On app launch, check for stale versions
const cachedVersions = await cache.getVersions();
const serverVersions = await api.getProfileSoundVersions(friendIds);
const staleIds = findStale(cachedVersions, serverVersions);
await prefetchProfileSounds(staleIds);
```

### Audio Playback Queue

When playing multiple reactions sequentially:

```typescript
class ReactionPlayer {
  private queue: IVoiceReaction[] = [];
  private isPlaying = false;

  async playAll(reactions: IVoiceReaction[]) {
    this.queue = [...reactions];
    if (!this.isPlaying) {
      await this.playNext();
    }
  }

  private async playNext() {
    if (this.queue.length === 0) {
      this.isPlaying = false;
      return;
    }

    this.isPlaying = true;
    const reaction = this.queue.shift()!;

    await playAudio(reaction.audioUrl);
    await this.playNext();  // Play next when done
  }

  stop() {
    this.queue = [];
    stopAudio();
    this.isPlaying = false;
  }
}
```

### Waveform Generation

Generate waveform data server-side on upload for consistent display:

```typescript
const generateWaveform = async (audioBuffer: Buffer): Promise<number[]> => {
  // Use audiowaveform or similar tool
  const result = await exec(`audiowaveform -i input.wav -o output.json --pixels-per-second 10`);
  const data = JSON.parse(result);

  // Normalize to 0-1 range, downsample to ~50 points
  return normalizeAndDownsample(data.data, 50);
};

// Store with profile sound
await User.findByIdAndUpdate(userId, {
  'profileSound.audioUrl': url,
  'profileSound.waveform': await generateWaveform(audioBuffer),
  'profileSound.updatedAt': new Date()
});
```

---

## Alternative Approaches

### Alternative A: Emoji + Voice Hybrid

Instead of pure voice reactions, combine emoji selection with optional voice.

```typescript
interface IHybridReaction {
  emoji: string;              // Required: 😂, ❤️, etc.
  voiceUrl?: string;          // Optional: voice "interpretation"
  duration?: number;
}
```

**UX**:
1. Tap emoji to send just emoji (instant)
2. Long-press emoji to record voice version of that emoji

**Pros**:
- Faster for quick reactions
- Familiar emoji UX
- Voice adds personality without requiring it
- Can show emoji counts without fetching audio

**Cons**:
- Less voice-first
- More complex UI

**Recommendation**: Consider as accessibility/convenience option alongside pure voice.

### Alternative B: Reaction Sound Library

Instead of recording reactions, select from a library of sounds.

**Options**:
- Sound effects (applause, airhorn, sad trombone)
- Voice clips recorded by voice actors
- User's own saved reactions

**Pros**:
- Faster to send
- No recording anxiety
- Consistent quality

**Cons**:
- Less personal
- Less authentic

**Recommendation**: Offer as supplement to recorded reactions, not replacement.

### Alternative C: Profile Sound as Audio Avatar

Generate unique audio "avatar" from user's voice characteristics.

**How it works**:
1. User records 10 seconds of speech
2. ML model extracts voice characteristics
3. Generate unique tone/chord based on voice
4. This becomes their audio avatar

**Pros**:
- Unique per user
- Privacy preserving (not actual voice)
- Consistent length

**Cons**:
- Complex ML implementation
- Less personal than real voice

**When to use**: As option for privacy-conscious users.

### Alternative D: Separate Reactions Collection with TTL

Auto-delete reactions after time period.

```typescript
// MongoDB TTL index
ReactionsSchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 }); // 30 days
```

**Pros**:
- Automatic storage cleanup
- Reactions feel ephemeral/casual
- Reduces long-term storage costs

**Cons**:
- Users might expect reactions to persist
- Can't look back at old reactions

**Recommendation**: Don't auto-delete by default, but consider for storage-constrained deployments.

### Alternative E: Reaction Threads

Allow reactions to reactions (conversation branching).

```typescript
interface IVoiceReaction {
  messageId?: string;         // Reaction to message
  parentReactionId?: string;  // Reaction to reaction
}
```

**Pros**:
- More conversational
- Fun back-and-forth

**Cons**:
- UI complexity
- Potential for deep nesting
- Storage implications

**Recommendation**: Limit to one level of nesting if implemented.

---

## Testing Considerations

### Reaction Flow Tests
- Record and send reaction
- Multiple reactions on same message
- Reaction playback order
- Reaction deletion (if supported)

### Profile Sound Tests
- Record, preview, save flow
- Cache invalidation on update
- Playback in various contexts (profile, friend list, reactions)

### Performance Tests
- Load conversation with 100 messages, each with 10 reactions
- Profile sound prefetch performance
- Memory usage with many cached sounds

### Edge Cases
- Reaction while message is deleted
- Profile sound update while another user is playing old version
- Network failure during reaction upload
- Max reactions limit handling

### Audio Quality Tests
- Various recording environments (quiet, noisy)
- Different device microphones
- Compression artifacts at 3 second duration

---

## Monitoring & Observability

### Key Metrics

**Reactions**:
- Reactions sent per day
- Reactions per message (distribution)
- Recording abandonment rate
- Playback completion rate

**Profile Sounds**:
- % of users with profile sound set
- Profile sound update frequency
- Playback rate (how often are profile sounds actually heard?)

### Alerts
- Reaction upload failure rate >5%
- Profile sound cache miss rate >20%
- Audio playback errors spike

### User Research
- Survey: Do voice reactions feel more personal than emoji?
- A/B test: Engagement with/without reaction feature
- Qualitative: What do users record as profile sounds?

---

## Implementation Phases

### Phase 1: Voice Reactions (Core)
- Long-press to record reaction
- Reaction indicator on messages
- Reaction playback
- 3 second max duration

### Phase 2: Profile Sounds (Core)
- Record profile sound in settings
- Play on profile view
- Waveform visualization

### Phase 3: Reaction Presets
- Record personal preset reactions
- Quick-access reaction bar
- Edit/manage presets

### Phase 4: Enhanced Profile Sounds
- Waveform-based avatar generation
- Profile sound in more contexts
- "Sound of the day" prompt?

---

## Design Considerations

### Voice Reactions

- Keep recording gesture simple (long-press)
- Show recording indicator clearly
- Reaction indicator should be subtle (not clutter the message)
- Playing reactions should feel snappy

### Profile Sounds

- Don't auto-play too aggressively (respect user attention)
- Make waveform visually interesting
- Allow users to update frequently (no "commitment")
- Consider "mute profile sounds" global setting

### Accessibility

- Voice reactions need text labels for accessibility
- Profile sounds should have optional text description
- Don't require audio for core app functionality

---

## Fun Future Ideas

- **Reaction leaderboard**: Most-reacted messages
- **Profile sound remix**: Let friends add to your profile sound
- **Seasonal profile sounds**: Halloween voice, holiday greeting
- **Profile sound evolution**: See how your sound changed over time
- **Sound twins**: Find friends with similar profile sound vibes

---

## Open Questions

1. Should profile sounds replace profile pictures or complement them?
2. Max reaction duration: 3 seconds or allow up to 5?
3. Should reactions be anonymous or always show who sent them?
4. Auto-play profile sounds or require tap?
5. Can you react to reactions? (Reaction chains could get chaotic)
