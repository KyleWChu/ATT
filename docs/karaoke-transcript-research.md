# Karaoke-Level Transcript Display: Research & Implementation Guide

## Executive Summary

Implementing karaoke-style word-by-word highlighting synchronized with audio playback requires addressing one critical gap: **obtaining word-level timing data**. The current system only stores full transcript text without timing information. The playback infrastructure is already capable of supporting this feature.

---

## Current System Analysis

### Transcript Data Structure

**Current Implementation** - Text only, no timing:

```typescript
// Backend: /backend/src/models/VoiceMessage.ts
// Mobile: /mobile/src/types/VoiceMessage.ts
export interface ITranscript {
  text: string;
  status: 'pending' | 'completed' | 'failed';
  processedAt: Date;
}
```

**Limitation**: No word-level timestamps exist in the data model.

### Audio Playback System

The app uses `react-native-track-player` for the Play All feature, which already provides real-time position tracking:

```typescript
// In PlayAllScreen.tsx
const progress = useProgress(); // Updates every 250ms
// progress.position - current playback time in seconds
// progress.duration - total duration
```

**Status**: Ready to support karaoke sync.

### Speech-to-Text Integration

**Current**: `@react-native-voice/voice` - iOS native speech recognition
- Only returns full text, no word-level timing
- Used during recording for live transcription

---

## Required Changes

### 1. Extended Data Model

Add word segments to the transcript structure:

```typescript
export interface ITranscriptWithTiming {
  text: string;
  status: 'pending' | 'completed' | 'failed';
  processedAt: Date;
  segments?: WordSegment[]; // NEW: Word-level timing
}

export interface WordSegment {
  word: string;
  startTime: number;   // milliseconds from audio start
  endTime: number;     // milliseconds from audio end
  confidence?: number; // 0-1, optional
}
```

**Files to modify**:
- `/backend/src/models/VoiceMessage.ts`
- `/mobile/src/types/VoiceMessage.ts`

### 2. Speech-to-Text Service with Word Timing

**The Critical Requirement**: Replace or supplement current STT with a service that provides word-level timestamps.

#### Option A: OpenAI Whisper API (Recommended)

**Pros**:
- High-quality transcription
- Returns word-level timestamps with `timestamp_granularities: ["word"]`
- Easy API integration
- Good language support

**Cons**:
- Per-minute API cost (~$0.006/min)
- Requires network call after recording
- Max 25MB file size

**Example Response**:
```json
{
  "text": "Hello world",
  "words": [
    {"word": "Hello", "start": 0.0, "end": 0.42},
    {"word": "world", "start": 0.42, "end": 0.84}
  ]
}
```

#### Option B: Azure Speech Services

**Pros**:
- Word boundary events in real-time
- On-device option available
- Enterprise-grade reliability

**Cons**:
- More complex integration
- Higher cost at scale

#### Option C: Google Cloud Speech-to-Text

**Pros**:
- Word-level timing with `enable_word_time_offsets`
- Good accuracy

**Cons**:
- Pricing complexity
- Requires Google Cloud setup

#### Option D: Local Whisper (whisper.cpp)

**Pros**:
- No API costs
- Privacy-preserving
- Works offline

**Cons**:
- Increases app size significantly
- CPU/battery intensive on mobile
- Complex native module integration

**Recommendation**: Start with **Whisper API** for fastest implementation, consider local Whisper later for cost optimization.

### 3. New Karaoke Display Component

Create `/mobile/src/components/KaraokeTranscript.tsx`:

```typescript
interface KaraokeTranscriptProps {
  transcript: ITranscriptWithTiming;
  currentTimeMs: number;
  style?: ViewStyle;
}

const KaraokeTranscript: React.FC<KaraokeTranscriptProps> = ({
  transcript,
  currentTimeMs,
  style
}) => {
  if (!transcript.segments) {
    // Fallback: show plain text
    return <Text>{transcript.text}</Text>;
  }

  return (
    <View style={style}>
      <Text>
        {transcript.segments.map((segment, index) => {
          const isActive =
            currentTimeMs >= segment.startTime &&
            currentTimeMs < segment.endTime;
          const isPast = currentTimeMs >= segment.endTime;

          return (
            <Text
              key={index}
              style={[
                styles.word,
                isPast && styles.pastWord,
                isActive && styles.activeWord,
              ]}
            >
              {segment.word}{' '}
            </Text>
          );
        })}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  word: {
    color: '#666',        // Upcoming words - dimmed
  },
  pastWord: {
    color: '#000',        // Already spoken - normal
  },
  activeWord: {
    color: '#007AFF',     // Currently speaking - highlighted
    fontWeight: 'bold',
  },
});
```

### 4. PlayAllScreen Integration

Update `/mobile/src/screens/messages/PlayAllScreen.tsx`:

```typescript
// Add import
import KaraokeTranscript from '../../components/KaraokeTranscript';

// In component
const progress = useProgress();
const currentTimeMs = progress.position * 1000;

// In render, add transcript display
{currentMessage?.transcript && (
  <KaraokeTranscript
    transcript={currentMessage.transcript}
    currentTimeMs={currentTimeMs}
  />
)}
```

### 5. Recording Flow Updates

Modify `/mobile/src/screens/messages/RecordingScreen.tsx` to call word-timing STT:

```typescript
// After recording stops, before sending message
const getWordTimings = async (audioUri: string): Promise<WordSegment[]> => {
  const formData = new FormData();
  formData.append('file', {
    uri: audioUri,
    type: 'audio/m4a',
    name: 'recording.m4a',
  });
  formData.append('model', 'whisper-1');
  formData.append('response_format', 'verbose_json');
  formData.append('timestamp_granularities[]', 'word');

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENAI_API_KEY}`,
    },
    body: formData,
  });

  const result = await response.json();
  return result.words.map(w => ({
    word: w.word,
    startTime: w.start * 1000,
    endTime: w.end * 1000,
  }));
};
```

---

## Implementation Phases

### Phase 1: Data Model & Backend (1-2 days)
1. Extend `ITranscript` interface with optional `segments` field
2. Update backend MongoDB schema
3. Update API types - backward compatible, no breaking changes

### Phase 2: Karaoke Display Component (2-3 days)
1. Create `KaraokeTranscript` component with word highlighting
2. Handle edge cases (no segments, empty transcript)
3. Style active/past/upcoming words
4. Add smooth transitions/animations

### Phase 3: STT Integration (3-5 days)
1. Set up Whisper API credentials and service
2. Modify recording flow to call word-timing STT
3. Handle API errors and retries
4. Store word segments with message

### Phase 4: PlayAllScreen Integration (1-2 days)
1. Add KaraokeTranscript to PlayAllScreen
2. Wire up real-time position from `useProgress()`
3. Handle variable playback speeds (already supported)
4. Test sync accuracy at different speeds

### Phase 5: Polish & Optimization (2-3 days)
1. Performance optimization (memoization, throttling)
2. Accessibility support
3. Auto-scroll to current word for long transcripts
4. Error handling and fallbacks

**Total Estimate**: 9-15 days

---

## Technical Considerations

### Performance

**Challenge**: Updating UI every 250ms with word calculations

**Solutions**:
- Memoize segment lookup with `useMemo`
- Use binary search for current word (segments are sorted)
- Throttle updates if needed (100ms intervals likely sufficient)

```typescript
// Binary search for current word
const findCurrentWordIndex = (segments: WordSegment[], timeMs: number): number => {
  let low = 0, high = segments.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (timeMs >= segments[mid].startTime && timeMs < segments[mid].endTime) {
      return mid;
    } else if (timeMs < segments[mid].startTime) {
      high = mid - 1;
    } else {
      low = mid + 1;
    }
  }
  return -1;
};
```

### Variable Playback Speed

The `useProgress()` hook from TrackPlayer already returns actual playback position regardless of speed. The karaoke sync will work automatically at 0.5x, 2x, etc.

### Backward Compatibility

- Old messages without word segments show plain text
- New messages store segments alongside full text
- No migration needed - additive change

### Offline Support

With Whisper API, transcription requires network. Options:
1. Queue messages for transcription when online
2. Use on-device transcription (whisper.cpp) for offline
3. Show "Transcript unavailable offline" message

### Cost Estimation

**Whisper API**: $0.006/minute

| Usage | Monthly Cost |
|-------|-------------|
| 100 messages × 30 sec avg | ~$3 |
| 1000 messages × 30 sec avg | ~$30 |
| 10000 messages × 30 sec avg | ~$300 |

---

## Files Summary

### To Modify
| File | Changes |
|------|---------|
| `backend/src/models/VoiceMessage.ts` | Add WordSegment interface, extend ITranscript |
| `mobile/src/types/VoiceMessage.ts` | Mirror backend changes |
| `mobile/src/screens/messages/RecordingScreen.tsx` | Add Whisper API call for word timing |
| `mobile/src/screens/messages/PlayAllScreen.tsx` | Add KaraokeTranscript component |
| `mobile/src/services/api.ts` | Update types if needed |

### To Create
| File | Purpose |
|------|---------|
| `mobile/src/components/KaraokeTranscript.tsx` | Word-by-word highlighting component |
| `mobile/src/services/transcription.ts` | Whisper API service wrapper |

---

## Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| STT API latency | Delayed message sending | Show progress indicator, async processing |
| Word timing inaccuracy | Poor sync experience | Use high-quality STT, allow manual adjustment |
| API costs at scale | Budget overrun | Implement usage limits, consider local Whisper |
| Long messages scroll | UX issue | Auto-scroll to current word |
| Network failures | No transcript | Retry logic, fallback to text-only |

---

## Alternative Approaches

### 1. Server-Side Transcription
Process audio on backend instead of mobile:
- **Pro**: Consistent results, better cost control
- **Con**: Requires audio upload, more backend complexity

### 2. Hybrid Approach
Use on-device for live preview, cloud for word timing:
- **Pro**: Best of both worlds
- **Con**: More complex architecture

### 3. Pre-compute Timing
Generate timing only when user requests karaoke view:
- **Pro**: Lower API costs
- **Con**: Delayed experience, storage for audio

---

## Conclusion

Implementing karaoke-level transcript display is feasible with the current architecture. The main work involves:

1. **Critical**: Integrating a word-timing STT service (Whisper API recommended)
2. **Medium**: Creating the KaraokeTranscript display component
3. **Low**: Extending data models (backward compatible)

The existing audio playback system already provides the real-time position tracking needed for synchronization. With Whisper API integration, this feature can be implemented in approximately 2-3 weeks.

### Recommended First Step
Set up a proof-of-concept with:
1. Hardcoded word timing data for one test message
2. Basic KaraokeTranscript component
3. Integration with PlayAllScreen

This validates the sync mechanism before investing in STT API integration.
