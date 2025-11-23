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

**Question**: Should transcription (STT) run on original audio or processed audio?

| Approach | Pros | Cons |
|----------|------|------|
| **Transcribe original, store processed** | Best accuracy | Need to keep original temporarily |
| **Transcribe processed** | Simpler pipeline | Accuracy suffers (pitch/speed changes) |
| **Transcribe both** | Fallback option | Double API cost |

**Recommended approach**:
```typescript
const processMessage = async (audioUri: string, effect: EffectType) => {
  // Run transcription on original (before effects)
  const transcriptPromise = transcribeAudio(audioUri);

  // Apply effects
  const processedUri = await applyEffect(audioUri, effect);

  // Wait for transcript
  const transcript = await transcriptPromise;

  // Delete original, keep processed
  await deleteFile(audioUri);

  return { processedUri, transcript };
};
```

### Platform-Specific Considerations

#### iOS
- **AVAudioEngine**: Native, powerful, but complex API
- **Accelerate framework**: Optimized DSP operations
- **Best for**: Real-time preview during recording

#### Android
- **Oboe**: Low-latency audio library
- **AudioEffect API**: Limited built-in effects
- **Best for**: Use FFmpeg for consistency

#### Cross-Platform Strategy

```
┌─────────────────────────────────────────────┐
│              Effect Selection UI            │
├─────────────────────────────────────────────┤
│          React Native JavaScript            │
├──────────────────┬──────────────────────────┤
│   iOS Native     │    Android Native        │
│  (AVAudioEngine) │   (Oboe / AudioTrack)   │
└──────────────────┴──────────────────────────┘
```

**Alternative**: Use FFmpeg on both platforms for consistency, accept slightly worse performance.

**Recommendation**: FFmpeg via `react-native-ffmpeg` for MVP. Consistent behavior, well-documented, handles all effects. Optimize with native code later if needed.

### Real-Time Preview Architecture

For live preview while recording:

```typescript
// Audio capture → Effect processing → Playback
// Must happen in <10ms for real-time feel

┌─────────┐    ┌─────────┐    ┌─────────┐
│ Capture │ => │ Process │ => │  Play   │
│  (mic)  │    │(effect) │    │(speaker)│
└─────────┘    └─────────┘    └─────────┘
    └────────── <10ms latency ──────────┘
```

**Challenges**:
- Buffer size tradeoff: smaller = lower latency, but more CPU
- Some effects (reverb) need lookahead, adding latency
- Mobile CPUs throttle under sustained load

**Solution**: Use native audio APIs for preview, FFmpeg for final processing.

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

### Alternative A: Server-Side Processing

Process all audio on backend instead of device.

```typescript
// Mobile
const effectUri = await api.processAudio(audioUri, 'chipmunk');

// Backend
app.post('/process-audio', async (req, res) => {
  const processed = await ffmpeg(req.file)
    .audioFilters(getEffectFilters(req.body.effect))
    .toBuffer();
  res.send(processed);
});
```

**Pros**:
- Smaller app size
- Consistent results across devices
- Easy to add new effects (no app update)
- Simpler mobile code

**Cons**:
- Network latency (upload + process + download)
- Server costs (CPU intensive)
- No offline support
- No real-time preview

**When to use**: If app size is critical, or if you want to A/B test effects easily.

### Alternative B: WebAssembly Audio Processing

Run WASM audio processor in React Native via JSI.

**Pros**:
- Near-native performance
- Single codebase for iOS/Android
- Can run same code on web

**Cons**:
- Complex setup
- Limited library ecosystem
- Debugging is harder

**When to use**: If building for web + mobile simultaneously.

### Alternative C: Cloud-Based Effect Library

Effects processed on device, but effect definitions fetched from server.

```typescript
// Fetch effect config
const effects = await api.getEffects(); // Returns FFmpeg filter strings

// Apply locally
const processed = await ffmpeg(audio)
  .audioFilters(effects.chipmunk.filters)
  .save(outputUri);
```

**Pros**:
- Add/update effects without app release
- A/B test effect parameters
- Seasonal effects easy to deploy

**Cons**:
- Network dependency for effect list
- Need offline fallback

**Recommendation**: Good hybrid approach for post-MVP. Cache effect configs locally.

### Alternative D: AI-Generated Effects

Use ML models for advanced voice transformation.

**Examples**:
- Voice cloning (make you sound like celebrity)
- Emotion transfer (make sad voice sound happy)
- Age transformation

**Pros**:
- Unique, differentiating features
- More "magical" than DSP effects

**Cons**:
- Much larger models (50-100MB+)
- Higher latency
- Privacy concerns (voice biometrics)
- Potential misuse

**When to use**: As premium/experimental feature, with clear user consent.

---

## Testing Considerations

### Audio Quality Testing
- A/B comparison: original vs. processed
- Check for artifacts, clipping, distortion
- Test with various input qualities (good mic vs. bad mic)

### Performance Testing
- Processing time by effect type and audio length
- Memory usage during processing
- Battery impact of real-time preview

### Device Compatibility
- Test on low-end devices (2GB RAM, older CPUs)
- Test with different audio hardware
- Verify behavior when interrupted (call, notification)

### Effect Consistency
- Same input should produce same output (deterministic)
- Effects should sound the same on iOS and Android
- Verify against reference recordings

---

## Monitoring & Observability

### Key Metrics
- Effect usage by type (which are popular?)
- Processing time distribution
- Failure rate by device/OS
- User retention: effect users vs. non-users

### Error Tracking
- FFmpeg errors with full command logged
- Audio decode failures
- Out-of-memory crashes during processing

### Analytics
- Effect selection funnel (opened picker → selected → sent)
- Re-recording rate (do users preview and re-record?)
- Effect combinations tried before settling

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
