# Mock Audio Files for E2E Testing

This directory contains mock audio files used for testing the recording and playback features.

## Mock Audio Files Needed

For the E2E tests to work properly, you need to add mock audio files here:

### 1. `mock-recording.m4a`
- **Purpose**: Simulates a recorded voice message
- **Duration**: ~10 seconds
- **Format**: M4A (AAC audio, mono, 32kbps)
- **Usage**: Used in recording tests to verify upload flow

### 2. `mock-playback-1.m4a`
- **Purpose**: First message in Play All queue
- **Duration**: ~5 seconds
- **Format**: M4A (AAC audio, mono, 32kbps)
- **Usage**: Used in Play All tests

### 3. `mock-playback-2.m4a`
- **Purpose**: Second message in Play All queue
- **Duration**: ~7 seconds
- **Format**: M4A (AAC audio, mono, 32kbps)
- **Usage**: Used in Play All tests

### 4. `mock-playback-3.m4a`
- **Purpose**: Third message in Play All queue
- **Duration**: ~6 seconds
- **Format**: M4A (AAC audio, mono, 32kbps)
- **Usage**: Used in Play All tests

## Creating Mock Audio Files

You can create mock audio files using:

### Option 1: macOS `say` command
```bash
# Create a mock voice message
say "This is a test voice message for After the Tone" -o mock-recording.aiff
# Convert to M4A
ffmpeg -i mock-recording.aiff -c:a aac -b:a 32k -ac 1 mock-recording.m4a
```

### Option 2: Use any audio editor
- Record or generate audio
- Export as M4A format
- Settings: AAC codec, mono, 32kbps

### Option 3: Use test audio from online resources
- Download royalty-free audio clips
- Convert to M4A format with the correct settings

## Integration with Tests

The mock audio files are referenced in the test helpers and mocks:

1. **Recording Tests**: Use `mock-recording.m4a` to simulate the output of the audio recorder
2. **Play All Tests**: Use `mock-playback-*.m4a` files to test the audio player queue
3. **Audio Player State**: Tests verify player state changes (playing, paused) without actual audio playback

## .gitignore

The actual audio files are gitignored (*.m4a, *.aiff, *.mp3) to keep the repository size small.
Each developer should generate their own mock files locally.

Add this to `.gitignore`:
```
# Mock audio files
e2e/mocks/*.m4a
e2e/mocks/*.aiff
e2e/mocks/*.mp3
e2e/mocks/*.wav
```
