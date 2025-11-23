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
