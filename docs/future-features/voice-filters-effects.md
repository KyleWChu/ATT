# Voice Filters & Effects

## Overview

Voice filters add playful audio transformations to messages, letting users express themselves in fun, creative ways. This isn't about hiding your voice—it's about adding personality and humor to conversations.

---

## Core Concept

- Apply real-time or post-recording audio effects to voice messages
- Effects are playful and expressive, not practical
- Recipients hear the effect; original audio is transformed
- Encourages creativity and lowers the barrier to sending voice messages

---

## Effect Categories

### Pitch & Speed

| Effect | Description | Vibe |
|--------|-------------|------|
| **Chipmunk** | High pitch, slightly faster | Silly, cute |
| **Giant** | Low pitch, slightly slower | Dramatic, goofy |
| **Slowed + Reverb** | Slower, dreamy reverb | Aesthetic, chill |

### Environment

| Effect | Description | Vibe |
|--------|-------------|------|
| **Echo Cave** | Deep reverb/echo | Dramatic announcements |
| **Underwater** | Muffled, bubbly | Playful, weird |
| **Stadium** | Large space reverb | Epic, hype |
| **Telephone** | Lo-fi, bandwidth limited | Retro, nostalgic |
| **Walkie-Talkie** | Crackly, compressed | Tactical, fun |

### Aesthetic

| Effect | Description | Vibe |
|--------|-------------|------|
| **Cozy Campfire** | Warm, crackling ambience | Intimate, storytelling |
| **Rainy Day** | Rain sounds layered | Calm, reflective |
| **Lo-fi** | Vinyl crackle, warm compression | Chill, aesthetic |

### Voice Character

| Effect | Description | Vibe |
|--------|-------------|------|
| **Robot** | Vocoder/synthetic | Sci-fi, silly |
| **Ghost** | Whispered, ethereal reverb | Spooky, mysterious |
| **Megaphone** | Distorted, announcer style | Proclamations |

---

## User Experience

### Applying Effects

**Option A: Pre-recording selection**
1. Open recording screen
2. Tap "Effects" button
3. Browse/preview effects
4. Select one
5. Record with effect applied live

**Option B: Post-recording selection**
1. Record message as normal
2. Before sending, tap "Add Effect"
3. Preview message with different effects
4. Confirm and send

**Recommendation**: Support both—live preview is fun, but post-recording gives more control.

### Effect Preview

- Show effect as icon/pill on message
- Recipient sees "Chipmunk effect" label
- Tapping effect icon shows what it does

### No Effect = Default

- Most messages will have no effect
- Effects should feel like a fun option, not a requirement
- "None" is always the default

---

## Technical Implementation

### Audio Processing Options

#### Option A: Client-Side Processing (Recommended for MVP)

Use React Native audio processing libraries:

```typescript
// Conceptual - actual implementation varies by library
import { AudioProcessor } from 'react-native-audio-processor';

const applyEffect = async (audioUri: string, effect: EffectType): Promise<string> => {
  const processor = new AudioProcessor(audioUri);

  switch (effect) {
    case 'chipmunk':
      processor.setPitch(1.5);
      processor.setSpeed(1.1);
      break;
    case 'echo_cave':
      processor.addReverb({ decay: 2.0, mix: 0.6 });
      break;
    case 'robot':
      processor.addVocoder({ carrier: 'sawtooth' });
      break;
  }

  return processor.export();
};
```

**Libraries to evaluate**:
- `react-native-audio-api`
- `react-native-oboe` (Android)
- AVAudioEngine (iOS native)
- FFmpeg (via `react-native-ffmpeg`)

**Pros**: No server costs, instant preview, works offline
**Cons**: More complex, platform-specific code, larger app size

#### Option B: Server-Side Processing

Send audio to backend, process with FFmpeg/Sox, return processed audio.

**Pros**: Consistent results, simpler mobile code
**Cons**: Latency, server costs, requires network

#### Recommendation

Start with **client-side** for core effects (pitch, reverb) using FFmpeg. It's well-supported and can handle most effects. Add ambient sounds (campfire, rain) as simple audio mixing.

### Data Model

```typescript
interface IVoiceMessage {
  // ... existing fields

  effect?: {
    type: EffectType;        // 'chipmunk' | 'echo_cave' | 'robot' | etc.
    label: string;           // Human-readable name
  };
}

type EffectType =
  | 'none'
  | 'chipmunk'
  | 'giant'
  | 'echo_cave'
  | 'underwater'
  | 'stadium'
  | 'telephone'
  | 'robot'
  | 'ghost'
  | 'campfire'
  | 'rainy'
  | 'lofi';
```

### Storage Consideration

- Store only the processed audio (not original + effect)
- Effect metadata stored for display purposes
- Keeps storage costs the same as regular messages

---

## Architectural Considerations

### Audio Format & Codec Strategy

#### Input Formats
- iOS recording: AAC in M4A container (default from AVAudioRecorder)
- Android recording: AAC or AMR (varies by device)

#### Processing Format
Process in a lossless or high-quality intermediate format:
```
Input (M4A/AAC) → Decode → Process (PCM/WAV) → Encode → Output (M4A/AAC)
```

**Why not process compressed audio directly?**
- Most effects need PCM waveform access
- Re-encoding already compressed audio degrades quality
- Decode once, apply all effects, encode once

#### Output Format
- Keep same format as input (M4A/AAC) for consistency
- Bitrate: 64-128kbps is sufficient for voice
- Consider Opus for smaller files (but less iOS compatibility)

### Processing Pipeline Architecture

#### Option A: Sequential Pipeline (Simple)

```typescript
const processAudio = async (audioUri: string, effect: EffectType): Promise<string> => {
  const decoded = await decodeToWav(audioUri);
  const processed = await applyEffect(decoded, effect);
  const encoded = await encodeToM4a(processed);
  return encoded;
};
```

**Pros**: Easy to understand, debug
**Cons**: Can't show progress, all-or-nothing

#### Option B: Streaming Pipeline (Advanced)

```typescript
const processAudioStream = async (audioUri: string, effect: EffectType) => {
  return new Promise((resolve) => {
    const reader = createAudioReader(audioUri);
    const processor = createEffectProcessor(effect);
    const writer = createAudioWriter(outputUri);

    reader.pipe(processor).pipe(writer);
    writer.on('finish', () => resolve(outputUri));
  });
};
```

**Pros**: Memory efficient, can show progress, cancel mid-process
**Cons**: More complex, harder to debug

**Recommendation**: Start with Option A. Most voice messages are <3 minutes, so memory isn't a concern. Move to streaming if users report issues with long recordings.

### Effect Parameter Versioning

Effects may evolve (better reverb algorithm, tweaked pitch values). How do we handle this?

#### Option A: Store Effect Type Only
```typescript
effect: { type: 'chipmunk' }
```
- Current algorithm applied at send time
- Recipient hears whatever sender heard
- **Problem**: Can't recreate exact sound later

#### Option B: Store Effect Parameters
```typescript
effect: {
  type: 'chipmunk',
  version: '1.0',
  params: { pitch: 1.5, speed: 1.1 }
}
```
- Enables exact reproduction
- Can A/B test effect variations
- **Problem**: More storage, parameter drift

#### Option C: Store Processed Audio (Recommended)
- Effect is "baked in" to stored audio
- No need to track parameters
- Recipient always hears exactly what sender heard
- **Problem**: Can't remove effect later (but we don't want to anyway)

**Recommendation**: Option C. Store only processed audio. Effect type metadata is for display purposes only.

### Transcription Interaction

**Recommended**: Transcribe original audio (best accuracy), then apply effects. Run transcription in parallel with effect processing, delete original after both complete.

### Platform Strategy

**Recommendation**: FFmpeg via `react-native-ffmpeg` for MVP—consistent cross-platform behavior, well-documented. Native APIs (AVAudioEngine on iOS, Oboe on Android) can be added later for real-time preview optimization.

**Real-time preview challenge**: Must process in <10ms for good feel. Native APIs are better here since FFmpeg adds latency. Consider: native for preview, FFmpeg for final processing.

### App Size Impact

FFmpeg adds significant size to the app:

| Library | Size Impact |
|---------|-------------|
| Full FFmpeg | +15-30 MB |
| FFmpeg min (audio only) | +5-10 MB |
| Custom build (specific codecs) | +2-5 MB |

**Mitigations**:
- Use min build with only needed codecs (AAC, WAV)
- Consider on-demand download of effect library
- Lazy load FFmpeg module

---

## Alternative Approaches

| Approach | When to Use | Tradeoffs |
|----------|-------------|-----------|
| **Server-Side Processing** | App size critical, want to A/B test effects | Adds latency, server costs, no offline |
| **WebAssembly** | Building for web + mobile simultaneously | Complex setup, limited ecosystem |
| **Cloud Effect Library** | Post-MVP: want to update effects without app release | Good hybrid—process locally, fetch effect configs from server (cache for offline) |
| **AI Effects** | Premium feature with consent | Voice cloning, emotion transfer—larger models, privacy concerns |

---

## Testing & Monitoring

**Key tests**: Audio quality A/B comparison, processing time by effect/length, low-end device performance (2GB RAM), cross-platform consistency, deterministic output

**Key metrics**: Effect usage by type, processing time distribution, failure rate by device/OS, effect user retention

**Track**: FFmpeg errors with full command, selection funnel (opened → selected → sent), re-recording rate

---

## Implementation Phases

### Phase 1: Core Effects (MVP)
- 3-4 basic effects: Chipmunk, Echo Cave, Robot, Telephone
- Post-recording effect selection
- Client-side processing with FFmpeg
- Effect label on message display

### Phase 2: Live Preview
- Real-time effect preview while recording
- Effect switching without re-recording
- Waveform visualization with effect

### Phase 3: Expanded Library
- Add ambient effects (campfire, rain)
- Seasonal/limited effects
- User favorites

### Phase 4: Advanced
- Effect intensity sliders
- Custom effect combinations
- "Guess the effect" game mode?

---

## Design Considerations

### Effect Selection UI

- Grid of effect icons with names
- Audio preview button for each
- Clear "None" option
- Recently used effects at top

### On Message Display

- Small effect badge/icon on message
- Tooltip showing effect name
- Don't be too prominent—effect is part of the message, not the focus

### Accessibility

- Effects should enhance, not obscure comprehension
- Consider offering "Play without effect" option
- Ensure effect names are screen-reader friendly

---

## Fun Ideas for Later

- **Seasonal Effects**: Spooky echo for Halloween, jingle bells for holidays
- **Friend Effects**: Unlock effects by using the app with friends
- **Effect Reactions**: Reply with the same effect as a "callback"
- **Random Effect**: Surprise yourself with a random effect
- **Effect Duets**: Combine two friends' effects

---

## Open Questions

1. Should recipients be able to hear the "original" unprocessed voice?
2. How many effects at launch? (Suggest 6-8 for variety without overwhelm)
3. Should some effects be "unlockable" or all available immediately?
4. Effect on transcription—process before or after STT?
