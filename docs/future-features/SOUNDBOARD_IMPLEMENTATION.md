# Soundboard Feature - Implementation Plan

## Overview

Add a soundboard feature that allows users to inject sound effects into their voice recordings. Users can tap sound buttons during recording, and the final audio will include those sounds mixed in at the appropriate timestamps.

---

## Technical Approach

### Strategy: Post-Processing Audio Mixing

We'll use a **post-processing approach** rather than real-time mixing:

1. Record voice audio normally using existing `audioRecorder`
2. Track sound effect triggers with timestamps during recording
3. Mix audio files together after recording stops
4. Upload the final mixed audio to S3

**Why this approach:**
- Simpler to implement than real-time mixing
- Works with existing `react-native-nitro-sound` library
- Better audio quality control
- Can be done client-side or server-side

### Audio Mixing Library

**Recommended: `ffmpeg-kit-react-native`**
- Mature, well-documented FFmpeg wrapper
- Supports complex audio mixing with precise timing
- Works on both iOS and Android
- Can handle multiple audio streams

---

## Data Models

### Frontend Types

```typescript
// mobile/src/types/SoundEffect.ts

export interface SoundEffect {
  id: string
  name: string
  icon: string           // emoji or icon name
  duration: number       // milliseconds
  localPath?: string     // bundled asset path
  remoteUrl?: string     // S3 URL for custom sounds
  category: SoundCategory
}

export type SoundCategory =
  | 'reactions'    // laugh, applause, wow
  | 'effects'      // drum roll, rimshot, airhorn
  | 'music'        // short jingles
  | 'custom'       // user uploads

export interface SoundTrigger {
  soundId: string
  timestamp: number      // milliseconds from recording start
}

export interface RecordingWithSounds {
  voiceUri: string
  duration: number
  triggers: SoundTrigger[]
}
```

### Backend Model Updates

```typescript
// backend/src/models/VoiceMessage.ts - Add to schema

soundEffects: [{
  soundId: { type: String, required: true },
  timestamp: { type: Number, required: true }  // ms
}]
```

---

## Component Architecture

### New Files to Create

```
mobile/src/
├── components/
│   └── soundboard/
│       ├── SoundboardPanel.tsx      # Main soundboard grid
│       ├── SoundButton.tsx          # Individual sound button
│       └── SoundboardOverlay.tsx    # Overlay during recording
├── services/
│   └── audioMixer.ts                # FFmpeg mixing service
├── stores/
│   └── soundboardStore.ts           # Zustand store
├── types/
│   └── SoundEffect.ts               # Type definitions
├── constants/
│   └── soundEffects.ts              # Bundled sound library
└── assets/
    └── sounds/                      # Sound effect files (.mp3)
        ├── laugh.mp3
        ├── applause.mp3
        ├── drumroll.mp3
        ├── airhorn.mp3
        ├── crickets.mp3
        └── rimshot.mp3
```

---

## Detailed Component Specifications

### 1. SoundboardStore (Zustand)

**File:** `mobile/src/stores/soundboardStore.ts`

```typescript
import { create } from 'zustand'
import { SoundEffect, SoundTrigger } from '../types/SoundEffect'
import { SOUND_EFFECTS } from '../constants/soundEffects'

interface SoundboardState {
  // Available sounds
  availableSounds: SoundEffect[]

  // Recording session
  isRecording: boolean
  triggers: SoundTrigger[]
  recordingStartTime: number | null

  // Actions
  startRecordingSession: () => void
  endRecordingSession: () => SoundTrigger[]
  triggerSound: (soundId: string) => void
  clearTriggers: () => void

  // Sound playback (for preview/feedback)
  playSound: (soundId: string) => Promise<void>
}

export const useSoundboardStore = create<SoundboardState>((set, get) => ({
  availableSounds: SOUND_EFFECTS,
  isRecording: false,
  triggers: [],
  recordingStartTime: null,

  startRecordingSession: () => {
    set({
      isRecording: true,
      recordingStartTime: Date.now(),
      triggers: []
    })
  },

  endRecordingSession: () => {
    const triggers = get().triggers
    set({
      isRecording: false,
      recordingStartTime: null
    })
    return triggers
  },

  triggerSound: (soundId: string) => {
    const { isRecording, recordingStartTime, triggers } = get()
    if (!isRecording || !recordingStartTime) return

    const timestamp = Date.now() - recordingStartTime
    const newTrigger: SoundTrigger = { soundId, timestamp }

    set({ triggers: [...triggers, newTrigger] })

    // Play sound for immediate feedback
    get().playSound(soundId)
  },

  clearTriggers: () => set({ triggers: [] }),

  playSound: async (soundId: string) => {
    // Use a simple audio player for instant feedback
    // Implementation depends on chosen library
  }
}))
```

### 2. Sound Effects Constants

**File:** `mobile/src/constants/soundEffects.ts`

```typescript
import { SoundEffect } from '../types/SoundEffect'

export const SOUND_EFFECTS: SoundEffect[] = [
  {
    id: 'laugh',
    name: 'Laugh',
    icon: '😂',
    duration: 2000,
    localPath: require('../assets/sounds/laugh.mp3'),
    category: 'reactions'
  },
  {
    id: 'applause',
    name: 'Applause',
    icon: '👏',
    duration: 3000,
    localPath: require('../assets/sounds/applause.mp3'),
    category: 'reactions'
  },
  {
    id: 'drumroll',
    name: 'Drum Roll',
    icon: '🥁',
    duration: 2500,
    localPath: require('../assets/sounds/drumroll.mp3'),
    category: 'effects'
  },
  {
    id: 'airhorn',
    name: 'Air Horn',
    icon: '📢',
    duration: 1500,
    localPath: require('../assets/sounds/airhorn.mp3'),
    category: 'effects'
  },
  {
    id: 'crickets',
    name: 'Crickets',
    icon: '🦗',
    duration: 2000,
    localPath: require('../assets/sounds/crickets.mp3'),
    category: 'effects'
  },
  {
    id: 'rimshot',
    name: 'Rimshot',
    icon: '🎯',
    duration: 1000,
    localPath: require('../assets/sounds/rimshot.mp3'),
    category: 'effects'
  }
]

export const getSoundById = (id: string): SoundEffect | undefined => {
  return SOUND_EFFECTS.find(s => s.id === id)
}
```

### 3. Audio Mixer Service

**File:** `mobile/src/services/audioMixer.ts`

```typescript
import { FFmpegKit, FFmpegKitConfig, ReturnCode } from 'ffmpeg-kit-react-native'
import RNFS from 'react-native-fs'
import { SoundTrigger } from '../types/SoundEffect'
import { getSoundById } from '../constants/soundEffects'

interface MixResult {
  uri: string
  duration: number
}

/**
 * Mix voice recording with sound effects at specified timestamps
 */
export async function mixAudioWithSounds(
  voiceUri: string,
  voiceDuration: number,
  triggers: SoundTrigger[]
): Promise<MixResult> {
  // If no sound effects, return original
  if (triggers.length === 0) {
    return { uri: voiceUri, duration: voiceDuration }
  }

  const outputPath = `${RNFS.CachesDirectoryPath}/mixed_${Date.now()}.m4a`

  // Build FFmpeg command for mixing
  const command = buildMixCommand(voiceUri, triggers, outputPath, voiceDuration)

  const session = await FFmpegKit.execute(command)
  const returnCode = await session.getReturnCode()

  if (ReturnCode.isSuccess(returnCode)) {
    return {
      uri: `file://${outputPath}`,
      duration: voiceDuration
    }
  } else {
    const logs = await session.getLogs()
    console.error('FFmpeg mixing failed:', logs)
    throw new Error('Failed to mix audio')
  }
}

function buildMixCommand(
  voiceUri: string,
  triggers: SoundTrigger[],
  outputPath: string,
  voiceDuration: number
): string {
  // Remove file:// prefix if present
  const voicePath = voiceUri.replace('file://', '')

  // Build input files list
  let inputs = `-i "${voicePath}"`

  // Add each sound effect as input
  const soundPaths: string[] = []
  for (const trigger of triggers) {
    const sound = getSoundById(trigger.soundId)
    if (sound?.localPath) {
      // For bundled assets, we need to resolve the path
      // This may need adjustment based on how assets are bundled
      soundPaths.push(sound.localPath)
      inputs += ` -i "${sound.localPath}"`
    }
  }

  // Build filter complex for mixing
  // Voice is input 0, sounds are inputs 1, 2, 3...
  let filterComplex = ''
  let mixInputs = '[0:a]'

  triggers.forEach((trigger, index) => {
    const inputIndex = index + 1
    const delayMs = trigger.timestamp

    // Delay each sound effect to its trigger timestamp
    filterComplex += `[${inputIndex}:a]adelay=${delayMs}|${delayMs}[s${index}];`
    mixInputs += `[s${index}]`
  })

  // Mix all streams together
  const streamCount = triggers.length + 1
  filterComplex += `${mixInputs}amix=inputs=${streamCount}:duration=longest:normalize=0[out]`

  return `${inputs} -filter_complex "${filterComplex}" -map "[out]" -c:a aac -b:a 64k "${outputPath}"`
}

/**
 * Clean up temporary mixed files
 */
export async function cleanupMixedFiles(): Promise<void> {
  const cacheDir = RNFS.CachesDirectoryPath
  const files = await RNFS.readDir(cacheDir)

  for (const file of files) {
    if (file.name.startsWith('mixed_') && file.name.endsWith('.m4a')) {
      await RNFS.unlink(file.path)
    }
  }
}
```

### 4. SoundboardPanel Component

**File:** `mobile/src/components/soundboard/SoundboardPanel.tsx`

```typescript
import React from 'react'
import { View, StyleSheet, ScrollView } from 'react-native'
import { Text } from 'react-native-paper'
import { useSoundboardStore } from '../../stores/soundboardStore'
import { SoundButton } from './SoundButton'
import { SoundCategory } from '../../types/SoundEffect'

interface SoundboardPanelProps {
  enabled?: boolean  // Disabled when not recording
  compact?: boolean  // Smaller version for recording screen
}

export function SoundboardPanel({ enabled = true, compact = false }: SoundboardPanelProps) {
  const { availableSounds, triggerSound } = useSoundboardStore()

  // Group by category
  const categories: Record<SoundCategory, typeof availableSounds> = {
    reactions: availableSounds.filter(s => s.category === 'reactions'),
    effects: availableSounds.filter(s => s.category === 'effects'),
    music: availableSounds.filter(s => s.category === 'music'),
    custom: availableSounds.filter(s => s.category === 'custom')
  }

  const handlePress = (soundId: string) => {
    if (enabled) {
      triggerSound(soundId)
    }
  }

  if (compact) {
    // Single row for recording screen
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.compactContainer}
      >
        {availableSounds.map(sound => (
          <SoundButton
            key={sound.id}
            sound={sound}
            onPress={() => handlePress(sound.id)}
            disabled={!enabled}
            size="small"
          />
        ))}
      </ScrollView>
    )
  }

  // Full grid layout
  return (
    <View style={styles.container}>
      {Object.entries(categories).map(([category, sounds]) => {
        if (sounds.length === 0) return null

        return (
          <View key={category} style={styles.categorySection}>
            <Text style={styles.categoryTitle}>
              {category.charAt(0).toUpperCase() + category.slice(1)}
            </Text>
            <View style={styles.grid}>
              {sounds.map(sound => (
                <SoundButton
                  key={sound.id}
                  sound={sound}
                  onPress={() => handlePress(sound.id)}
                  disabled={!enabled}
                  size="medium"
                />
              ))}
            </View>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    padding: 16
  },
  compactContainer: {
    paddingVertical: 8,
    paddingHorizontal: 16
  },
  categorySection: {
    marginBottom: 16
  },
  categoryTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    color: '#666'
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  }
})
```

### 5. SoundButton Component

**File:** `mobile/src/components/soundboard/SoundButton.tsx`

```typescript
import React, { useRef } from 'react'
import { TouchableOpacity, StyleSheet, Animated } from 'react-native'
import { Text } from 'react-native-paper'
import { SoundEffect } from '../../types/SoundEffect'

interface SoundButtonProps {
  sound: SoundEffect
  onPress: () => void
  disabled?: boolean
  size?: 'small' | 'medium' | 'large'
}

export function SoundButton({
  sound,
  onPress,
  disabled = false,
  size = 'medium'
}: SoundButtonProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.9,
      useNativeDriver: true
    }).start()
  }

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 3,
      useNativeDriver: true
    }).start()
  }

  const handlePress = () => {
    onPress()
    // Visual feedback - quick pulse
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 1.1,
        duration: 100,
        useNativeDriver: true
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 3,
        useNativeDriver: true
      })
    ]).start()
  }

  const sizeStyles = {
    small: { width: 56, height: 56, iconSize: 24, fontSize: 10 },
    medium: { width: 72, height: 72, iconSize: 32, fontSize: 11 },
    large: { width: 88, height: 88, iconSize: 40, fontSize: 12 }
  }

  const { width, height, iconSize, fontSize } = sizeStyles[size]

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
        style={[
          styles.button,
          { width, height },
          disabled && styles.disabled
        ]}
        activeOpacity={0.7}
      >
        <Text style={{ fontSize: iconSize }}>{sound.icon}</Text>
        <Text style={[styles.label, { fontSize }]} numberOfLines={1}>
          {sound.name}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: '#f0f0f0',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4
  },
  disabled: {
    opacity: 0.5
  },
  label: {
    marginTop: 2,
    color: '#333',
    fontWeight: '500'
  }
})
```

---

## Integration with RecordingScreen

### Modified RecordingScreen Flow

**File:** `mobile/src/screens/messages/RecordingScreen.tsx`

Key integration points:

```typescript
// Add imports
import { useSoundboardStore } from '../../stores/soundboardStore'
import { SoundboardPanel } from '../../components/soundboard/SoundboardPanel'
import { mixAudioWithSounds } from '../../services/audioMixer'

// In component
const {
  startRecordingSession,
  endRecordingSession,
  triggers
} = useSoundboardStore()

// When starting recording
const handleStartRecording = async () => {
  startRecordingSession()  // Start tracking sound triggers
  await audioRecorder.startRecording(onProgress, onMaxDurationReached)
}

// When stopping recording
const handleStopRecording = async () => {
  const result = await audioRecorder.stopRecording()
  const soundTriggers = endRecordingSession()

  // Mix audio if there were sound effects
  if (soundTriggers.length > 0) {
    setIsMixing(true)
    try {
      const mixedResult = await mixAudioWithSounds(
        result.uri,
        result.duration,
        soundTriggers
      )
      setRecordingResult(mixedResult)
    } catch (error) {
      // Fall back to original if mixing fails
      console.error('Mixing failed:', error)
      setRecordingResult(result)
    } finally {
      setIsMixing(false)
    }
  } else {
    setRecordingResult(result)
  }
}

// In render - add soundboard below waveform
{isRecording && (
  <SoundboardPanel enabled={isRecording} compact />
)}
```

---

## Backend Changes

### 1. Update VoiceMessage Model

**File:** `backend/src/models/VoiceMessage.ts`

```typescript
// Add to schema
soundEffects: [{
  soundId: { type: String, required: true },
  timestamp: { type: Number, required: true }
}]
```

### 2. Update Create Message Endpoint

**File:** `backend/src/routes/messages.ts`

```typescript
// Update createMessage to accept soundEffects
router.post('/', async (req, res) => {
  const { groupId, messageId, duration, soundEffects } = req.body

  // ... existing validation ...

  const message = new VoiceMessage({
    messageID: messageId,
    groupID: groupId,
    senderID: req.user.userId,
    audioKey: `audio/${groupId}/${messageId}.m4a`,
    duration,
    soundEffects: soundEffects || [],
    timestamp: new Date(),
    expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000)
  })

  await message.save()
  // ...
})
```

---

## Dependencies to Install

```bash
# FFmpeg for audio mixing
npm install ffmpeg-kit-react-native

# May need for asset path resolution
npm install react-native-fs

# iOS - add to Podfile
cd ios && pod install
```

### iOS Configuration

Add to `ios/Podfile`:
```ruby
pod 'ffmpeg-kit-react-native', :subspecs => ['audio']
```

### Android Configuration

The package auto-links, but you may need to increase min SDK if not already at 24+.

---

## Implementation Steps

### Phase 1: Foundation
1. [ ] Install `ffmpeg-kit-react-native` and configure for iOS/Android
2. [ ] Create type definitions (`SoundEffect.ts`)
3. [ ] Create sound effects constants with bundled assets
4. [ ] Add 6 initial sound effect MP3 files to assets

### Phase 2: State Management
5. [ ] Create `soundboardStore.ts` with Zustand
6. [ ] Implement sound trigger tracking
7. [ ] Add instant playback feedback for triggered sounds

### Phase 3: Audio Mixing
8. [ ] Create `audioMixer.ts` service
9. [ ] Implement FFmpeg mixing command builder
10. [ ] Add error handling and fallback to original audio
11. [ ] Test mixing with various sound combinations

### Phase 4: UI Components
12. [ ] Create `SoundButton.tsx` with animations
13. [ ] Create `SoundboardPanel.tsx` with grid layout
14. [ ] Add compact mode for recording screen
15. [ ] Style and polish UI

### Phase 5: Integration
16. [ ] Integrate soundboard into `RecordingScreen.tsx`
17. [ ] Add mixing loading state UI
18. [ ] Update preview to use mixed audio
19. [ ] Test full recording → mixing → preview → upload flow

### Phase 6: Backend & Cleanup
20. [ ] Update VoiceMessage model with soundEffects field
21. [ ] Update create message endpoint
22. [ ] Add cleanup for temporary mixed files
23. [ ] End-to-end testing

---

## Testing Checklist

### Unit Tests
- [ ] Sound trigger timestamp accuracy
- [ ] FFmpeg command generation
- [ ] Store state management

### Integration Tests
- [ ] Recording with 0 sounds (no mixing)
- [ ] Recording with 1 sound
- [ ] Recording with multiple sounds
- [ ] Rapid sound triggering
- [ ] Sound at start/end of recording

### Edge Cases
- [ ] Sound triggered at timestamp 0
- [ ] Sound extends beyond recording duration
- [ ] Mixing failure fallback
- [ ] Memory usage with many sounds
- [ ] Very short recordings (<1s)

### Platform Testing
- [ ] iOS simulator
- [ ] iOS device
- [ ] Android emulator
- [ ] Android device

---

## Phase 2: Custom Sound Uploads

This phase adds the ability for users to upload their own sound effects to use in the soundboard.

### Overview

Custom sounds integrate directly with the existing soundboard infrastructure:
- Appear in a "Custom" category alongside bundled sounds
- Work identically for triggering during recording
- Stored in S3 with no expiration (unlike voice messages)
- Downloaded to device for offline use

---

### Data Models

#### Backend Model

**File:** `backend/src/models/CustomSound.ts`

```typescript
import mongoose from 'mongoose'

const customSoundSchema = new mongoose.Schema({
  soundId: {
    type: String,
    required: true,
    unique: true
  },
  userId: {
    type: String,
    required: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    maxlength: 50
  },
  audioKey: {
    type: String,
    required: true
  },
  duration: {
    type: Number,
    required: true,
    min: 100,      // 100ms minimum
    max: 5000      // 5 seconds maximum
  },
  fileSize: {
    type: Number,
    required: true,
    max: 512000    // 500KB maximum
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
})

// Index for efficient user queries
customSoundSchema.index({ userId: 1, createdAt: -1 })

export const CustomSound = mongoose.model('CustomSound', customSoundSchema)
```

#### Frontend Type

**File:** `mobile/src/types/SoundEffect.ts` (update existing)

```typescript
// Add to existing SoundEffect interface
export interface SoundEffect {
  id: string
  name: string
  icon: string
  duration: number
  localPath?: string      // bundled asset
  remoteUrl?: string      // S3 URL for custom sounds
  cachedPath?: string     // local cache for custom sounds
  category: SoundCategory
  isCustom?: boolean      // true for user uploads
  userId?: string         // owner for custom sounds
}
```

---

### API Endpoints

**File:** `backend/src/routes/sounds.ts`

```typescript
import express from 'express'
import { v4 as uuidv4 } from 'uuid'
import { CustomSound } from '../models/CustomSound'
import { generatePresignedPutUrl, generatePresignedGetUrl, deleteS3Object } from '../services/s3'
import { authMiddleware } from '../middleware/auth'

const router = express.Router()

// All routes require authentication
router.use(authMiddleware)

// Get upload URL for new custom sound
router.post('/upload-url', async (req, res) => {
  try {
    const userId = req.user.userId

    // Check user's sound quota (max 10 custom sounds)
    const count = await CustomSound.countDocuments({ userId })
    if (count >= 10) {
      return res.status(400).json({
        error: 'Sound limit reached',
        message: 'You can only have 10 custom sounds. Delete some to upload more.'
      })
    }

    const soundId = uuidv4()
    const audioKey = `sounds/${userId}/${soundId}.mp3`

    const uploadUrl = await generatePresignedPutUrl(audioKey, 'audio/mpeg', 3600)

    res.json({
      uploadUrl,
      soundId,
      audioKey
    })
  } catch (error) {
    console.error('Error generating upload URL:', error)
    res.status(500).json({ error: 'Failed to generate upload URL' })
  }
})

// Create custom sound record after upload
router.post('/', async (req, res) => {
  try {
    const userId = req.user.userId
    const { soundId, name, duration, fileSize } = req.body

    // Validation
    if (!soundId || !name || !duration || !fileSize) {
      return res.status(400).json({ error: 'Missing required fields' })
    }

    if (duration > 5000) {
      return res.status(400).json({ error: 'Sound must be 5 seconds or less' })
    }

    if (fileSize > 512000) {
      return res.status(400).json({ error: 'File must be 500KB or less' })
    }

    const audioKey = `sounds/${userId}/${soundId}.mp3`

    const customSound = new CustomSound({
      soundId,
      userId,
      name: name.trim().substring(0, 50),
      audioKey,
      duration,
      fileSize
    })

    await customSound.save()

    res.status(201).json({
      soundId: customSound.soundId,
      name: customSound.name,
      duration: customSound.duration
    })
  } catch (error) {
    console.error('Error creating custom sound:', error)
    res.status(500).json({ error: 'Failed to create custom sound' })
  }
})

// List user's custom sounds
router.get('/', async (req, res) => {
  try {
    const userId = req.user.userId

    const sounds = await CustomSound.find({ userId })
      .sort({ createdAt: -1 })
      .lean()

    // Generate presigned URLs for each sound
    const soundsWithUrls = await Promise.all(
      sounds.map(async (sound) => ({
        id: sound.soundId,
        name: sound.name,
        duration: sound.duration,
        remoteUrl: await generatePresignedGetUrl(sound.audioKey, 3600),
        isCustom: true
      }))
    )

    res.json(soundsWithUrls)
  } catch (error) {
    console.error('Error fetching custom sounds:', error)
    res.status(500).json({ error: 'Failed to fetch custom sounds' })
  }
})

// Delete custom sound
router.delete('/:soundId', async (req, res) => {
  try {
    const userId = req.user.userId
    const { soundId } = req.params

    const sound = await CustomSound.findOne({ soundId, userId })

    if (!sound) {
      return res.status(404).json({ error: 'Sound not found' })
    }

    // Delete from S3
    await deleteS3Object(sound.audioKey)

    // Delete from database
    await CustomSound.deleteOne({ soundId, userId })

    res.json({ success: true })
  } catch (error) {
    console.error('Error deleting custom sound:', error)
    res.status(500).json({ error: 'Failed to delete custom sound' })
  }
})

export default router
```

---

### Frontend Service

**File:** `mobile/src/services/customSoundsApi.ts`

```typescript
import axios from 'axios'
import RNFS from 'react-native-fs'
import { API_BASE_URL } from '../config'
import { getAuthToken } from './auth'

const api = axios.create({
  baseURL: `${API_BASE_URL}/sounds`
})

api.interceptors.request.use(async (config) => {
  const token = await getAuthToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export interface CustomSoundInput {
  name: string
  fileUri: string
  duration: number
  fileSize: number
}

export interface CustomSoundResponse {
  id: string
  name: string
  duration: number
  remoteUrl: string
  isCustom: boolean
}

// Upload a new custom sound
export async function uploadCustomSound(
  input: CustomSoundInput,
  onProgress?: (progress: number) => void
): Promise<CustomSoundResponse> {
  // 1. Get upload URL
  const { data: uploadData } = await api.post('/upload-url')
  const { uploadUrl, soundId } = uploadData

  // 2. Upload file to S3
  const fileContent = await RNFS.readFile(input.fileUri, 'base64')

  await axios.put(uploadUrl, Buffer.from(fileContent, 'base64'), {
    headers: {
      'Content-Type': 'audio/mpeg'
    },
    onUploadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        onProgress(progressEvent.loaded / progressEvent.total)
      }
    }
  })

  // 3. Create sound record
  const { data: sound } = await api.post('/', {
    soundId,
    name: input.name,
    duration: input.duration,
    fileSize: input.fileSize
  })

  return {
    id: sound.soundId,
    name: sound.name,
    duration: sound.duration,
    remoteUrl: '', // Will be fetched when listing
    isCustom: true
  }
}

// Fetch user's custom sounds
export async function getCustomSounds(): Promise<CustomSoundResponse[]> {
  const { data } = await api.get('/')
  return data
}

// Delete a custom sound
export async function deleteCustomSound(soundId: string): Promise<void> {
  await api.delete(`/${soundId}`)
}

// Download and cache a custom sound locally
export async function cacheCustomSound(
  soundId: string,
  remoteUrl: string
): Promise<string> {
  const cachePath = `${RNFS.CachesDirectoryPath}/sounds/${soundId}.mp3`

  // Check if already cached
  const exists = await RNFS.exists(cachePath)
  if (exists) {
    return cachePath
  }

  // Create directory if needed
  const dir = `${RNFS.CachesDirectoryPath}/sounds`
  await RNFS.mkdir(dir)

  // Download file
  await RNFS.downloadFile({
    fromUrl: remoteUrl,
    toFile: cachePath
  }).promise

  return cachePath
}
```

---

### Upload UI Component

**File:** `mobile/src/components/soundboard/CustomSoundUpload.tsx`

```typescript
import React, { useState } from 'react'
import { View, StyleSheet, Alert } from 'react-native'
import { Button, Text, TextInput, ProgressBar } from 'react-native-paper'
import DocumentPicker from 'react-native-document-picker'
import { uploadCustomSound } from '../../services/customSoundsApi'
import { useSoundboardStore } from '../../stores/soundboardStore'

interface CustomSoundUploadProps {
  onComplete: () => void
  onCancel: () => void
}

export function CustomSoundUpload({ onComplete, onCancel }: CustomSoundUploadProps) {
  const [selectedFile, setSelectedFile] = useState<{
    uri: string
    name: string
    size: number
  } | null>(null)
  const [soundName, setSoundName] = useState('')
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)

  const { refreshCustomSounds } = useSoundboardStore()

  const handlePickFile = async () => {
    try {
      const result = await DocumentPicker.pickSingle({
        type: [DocumentPicker.types.audio]
      })

      // Validate file size (500KB max)
      if (result.size && result.size > 512000) {
        Alert.alert('File too large', 'Please select a file under 500KB')
        return
      }

      setSelectedFile({
        uri: result.uri,
        name: result.name || 'sound',
        size: result.size || 0
      })

      // Default name from filename
      if (!soundName) {
        const nameWithoutExt = (result.name || 'sound').replace(/\.[^.]+$/, '')
        setSoundName(nameWithoutExt.substring(0, 50))
      }
    } catch (error) {
      if (!DocumentPicker.isCancel(error)) {
        console.error('File picker error:', error)
        Alert.alert('Error', 'Failed to select file')
      }
    }
  }

  const handleUpload = async () => {
    if (!selectedFile || !soundName.trim()) {
      Alert.alert('Missing info', 'Please select a file and enter a name')
      return
    }

    setUploading(true)
    setProgress(0)

    try {
      // TODO: Get actual duration from audio file
      // For now, estimate or require user input
      const estimatedDuration = 2000 // 2 seconds default

      await uploadCustomSound(
        {
          name: soundName.trim(),
          fileUri: selectedFile.uri,
          duration: estimatedDuration,
          fileSize: selectedFile.size
        },
        setProgress
      )

      await refreshCustomSounds()
      Alert.alert('Success', 'Sound uploaded successfully')
      onComplete()
    } catch (error: any) {
      console.error('Upload error:', error)
      Alert.alert(
        'Upload failed',
        error.response?.data?.message || 'Please try again'
      )
    } finally {
      setUploading(false)
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Upload Custom Sound</Text>

      <Button
        mode="outlined"
        onPress={handlePickFile}
        disabled={uploading}
        style={styles.pickButton}
      >
        {selectedFile ? selectedFile.name : 'Select Audio File'}
      </Button>

      <Text style={styles.hint}>
        MP3 or M4A, max 500KB, max 5 seconds
      </Text>

      <TextInput
        label="Sound Name"
        value={soundName}
        onChangeText={setSoundName}
        maxLength={50}
        disabled={uploading}
        style={styles.input}
      />

      {uploading && (
        <ProgressBar progress={progress} style={styles.progress} />
      )}

      <View style={styles.buttons}>
        <Button onPress={onCancel} disabled={uploading}>
          Cancel
        </Button>
        <Button
          mode="contained"
          onPress={handleUpload}
          disabled={!selectedFile || !soundName.trim() || uploading}
          loading={uploading}
        >
          Upload
        </Button>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    padding: 16
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16
  },
  pickButton: {
    marginBottom: 8
  },
  hint: {
    fontSize: 12,
    color: '#666',
    marginBottom: 16
  },
  input: {
    marginBottom: 16
  },
  progress: {
    marginBottom: 16
  },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8
  }
})
```

---

### Store Updates

**File:** `mobile/src/stores/soundboardStore.ts` (additions)

```typescript
// Add to existing store

interface SoundboardState {
  // ... existing state ...

  // Custom sounds
  customSounds: SoundEffect[]
  isLoadingCustom: boolean

  // Actions
  loadCustomSounds: () => Promise<void>
  refreshCustomSounds: () => Promise<void>
  deleteCustomSound: (soundId: string) => Promise<void>
}

// Add to store implementation
customSounds: [],
isLoadingCustom: false,

loadCustomSounds: async () => {
  set({ isLoadingCustom: true })
  try {
    const sounds = await getCustomSounds()
    const formatted: SoundEffect[] = sounds.map(s => ({
      id: s.id,
      name: s.name,
      icon: '🎵',  // Default icon for custom sounds
      duration: s.duration,
      remoteUrl: s.remoteUrl,
      category: 'custom' as SoundCategory,
      isCustom: true
    }))
    set({ customSounds: formatted })
  } catch (error) {
    console.error('Failed to load custom sounds:', error)
  } finally {
    set({ isLoadingCustom: false })
  }
},

refreshCustomSounds: async () => {
  await get().loadCustomSounds()
},

deleteCustomSound: async (soundId: string) => {
  try {
    await deleteCustomSoundApi(soundId)
    set(state => ({
      customSounds: state.customSounds.filter(s => s.id !== soundId)
    }))
  } catch (error) {
    console.error('Failed to delete custom sound:', error)
    throw error
  }
}

// Update availableSounds getter to include custom sounds
// In SoundboardPanel, combine: [...SOUND_EFFECTS, ...customSounds]
```

---

### Audio Mixer Updates

The `audioMixer.ts` needs to handle remote URLs for custom sounds:

```typescript
// In buildMixCommand function, update to handle custom sounds

for (const trigger of triggers) {
  const sound = getSoundById(trigger.soundId)
  let soundPath: string

  if (sound?.localPath) {
    // Bundled asset
    soundPath = sound.localPath
  } else if (sound?.cachedPath) {
    // Cached custom sound
    soundPath = sound.cachedPath
  } else {
    // Skip if no valid path
    continue
  }

  soundPaths.push(soundPath)
  inputs += ` -i "${soundPath}"`
}
```

---

### Implementation Steps for Phase 2

24. [ ] Create CustomSound MongoDB model
25. [ ] Implement /sounds API endpoints
26. [ ] Add S3 delete helper function
27. [ ] Create customSoundsApi.ts frontend service
28. [ ] Add custom sounds to soundboardStore
29. [ ] Create CustomSoundUpload component
30. [ ] Add upload button to SoundboardPanel settings
31. [ ] Implement sound caching for offline use
32. [ ] Update audioMixer to handle cached custom sounds
33. [ ] Add delete functionality with confirmation
34. [ ] Test upload → cache → use → delete flow
35. [ ] Add quota enforcement (10 sounds max)

---

### Security Considerations

1. **File validation** - Verify MIME type server-side, not just extension
2. **Audio scanning** - Consider using AWS Lambda to validate audio files
3. **Rate limiting** - Limit uploads to prevent abuse (e.g., 5/hour)
4. **Quota enforcement** - Track total storage per user
5. **Presigned URL expiry** - Keep short (1 hour) for upload URLs

---

### Future Enhancements (Phase 3+)

- Sound effect volume control per sound
- Audio trimming UI for uploads
- Icon/emoji picker for custom sounds
- Share sounds with group members
- Sound effect favorites/pinning
- Analytics on popular sounds
- Waveform preview showing sound positions
- Undo last sound trigger

---

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| FFmpeg not available on device | Fall back to original audio, log error |
| Mixing takes too long | Show progress, allow cancel, optimize FFmpeg flags |
| Asset bundling issues | Test path resolution on both platforms early |
| Audio quality degradation | Use appropriate bitrate, test extensively |
| Memory issues with many sounds | Limit concurrent sounds, cleanup temp files |

---

## File References

Key existing files to modify:
- `mobile/src/screens/messages/RecordingScreen.tsx:1` - Main integration point
- `mobile/src/services/audioRecorder.ts:1` - Understand recording flow
- `mobile/src/stores/audioStore.ts:1` - Pattern for new store
- `backend/src/models/VoiceMessage.ts:1` - Model to update
