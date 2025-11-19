# E2E Tests with Detox

End-to-end tests for the After the Tone mobile app using Detox.

## Overview

This test suite covers:
- ✅ Authentication flow (login with phone number)
- ✅ Group management (create, list groups)
- ✅ Voice message recording (record, cancel, send)
- ✅ Play All feature (playback, pause, skip, mark as played)

**Total Tests**: 9 tests across 4 test suites

## Prerequisites

### 1. macOS with Xcode
```bash
# Check Xcode is installed
xcodebuild -version

# Should show: Xcode 15.0+ and Build version
```

### 2. iOS Simulator
```bash
# List available simulators
xcrun simctl list devices

# Make sure iPhone 15 is available
# If not, create one in Xcode: Window > Devices and Simulators
```

### 3. Node.js and Dependencies
```bash
# Install dependencies
npm install

# Install CocoaPods dependencies
cd ios && pod install && cd ..
```

### 4. Mock Audio Files (Optional)
See `mocks/README.md` for instructions on creating mock audio files for testing.

## Running Tests

### Build the app for testing
```bash
# Debug build (faster, for development)
npm run test:e2e:build:debug

# Release build (slower, for final validation)
npm run test:e2e:build:release
```

### Run all tests
```bash
# Run all E2E tests
npm run test:e2e

# Run with debug configuration
npm run test:e2e:debug
```

### Run specific test suites
```bash
# Auth tests only
npm run test:e2e -- e2e/auth.test.ts

# Group tests only
npm run test:e2e -- e2e/groups.test.ts

# Recording tests only
npm run test:e2e -- e2e/recording.test.ts

# Play All tests only
npm run test:e2e -- e2e/playall.test.ts
```

### Run in watch mode (for development)
```bash
# Rebuild and rerun tests on file changes
npm run test:e2e -- --watch
```

## Test Structure

```
e2e/
├── jest.config.js          # Jest configuration for Detox
├── setup.ts                # Global test setup and mocks
├── helpers.ts              # Test utilities and mock data
├── mocks/                  # Mock audio files
│   └── README.md
├── auth.test.ts            # Authentication flow tests (2 tests)
├── groups.test.ts          # Group management tests (2 tests)
├── recording.test.ts       # Recording tests (2 tests)
└── playall.test.ts         # Play All tests (3 tests)
```

## Mocking Strategy

All tests run with **mocked backends** to ensure:
- ✅ **Fast execution** - No network calls
- ✅ **Reliable** - No backend dependencies
- ✅ **Isolated** - Tests mobile logic only

### What's Mocked:
1. **Firebase Auth**: Returns mock confirmation IDs and tokens
2. **API Client**: Returns predefined mock responses for all endpoints
3. **Audio Recorder**: Simulates recording without actual microphone access
4. **Audio Player**: Simulates playback state changes without actual audio

### Mock Implementation:
The app checks for `E2E_MOCK_MODE` launch argument and switches to mock implementations.
See `e2e/setup.ts` for detailed mock setup instructions.

## Test Details

### Auth Flow Tests (2 tests)
**File**: `e2e/auth.test.ts`

1. ✅ **Successful login flow**
   - Enter phone number
   - Receive verification code
   - Verify code and login
   - Navigate to home screen

2. ✅ **Invalid code handling**
   - Enter phone number
   - Receive verification code
   - Enter invalid code
   - See error message

### Group Management Tests (2 tests)
**File**: `e2e/groups.test.ts`

1. ✅ **Create group**
   - Navigate to create group screen
   - Enter group name and members
   - Submit and verify group appears in list

2. ✅ **Group list display**
   - View list of groups
   - Verify group names and unheard counts
   - Tap group to navigate to chat

### Recording Tests (2 tests)
**File**: `e2e/recording.test.ts`

1. ✅ **Record and send flow**
   - Navigate to group chat
   - Tap record button
   - Record voice message
   - Stop recording
   - Confirm and send
   - Verify message appears in chat

2. ✅ **Cancel recording**
   - Navigate to group chat
   - Tap record button
   - Start recording
   - Tap cancel
   - Verify recording is discarded

### Play All Tests (3 tests)
**File**: `e2e/playall.test.ts`

1. ✅ **Play All starts playback**
   - Navigate to group with unheard messages
   - Tap "Play All" button
   - Verify playback starts
   - Verify first message is displayed

2. ✅ **Pause and resume**
   - Start Play All
   - Tap pause button
   - Verify playback pauses
   - Tap play button
   - Verify playback resumes

3. ✅ **Mark as played**
   - Start Play All
   - Let message finish playing
   - Verify message is marked as played
   - Verify next message starts automatically

## Troubleshooting

### Build Fails
```bash
# Clean build artifacts
rm -rf ios/build

# Clean CocoaPods cache
cd ios && pod deintegrate && pod install && cd ..

# Rebuild
npm run test:e2e:build:debug
```

### Tests Timeout
```bash
# Increase timeout in e2e/jest.config.js
# Default is 120000ms (2 minutes)
testTimeout: 180000  # 3 minutes
```

### Simulator Not Found
```bash
# List simulators
xcrun simctl list devices

# If iPhone 15 is not available, update .detoxrc.js with an available device
# For example, change to "iPhone 14" or "iPhone 15 Pro"
```

### Tests Fail Due to Mock Issues
1. Check that `E2E_MOCK_MODE` launch arg is being passed
2. Verify mock implementations in the app code
3. Check `e2e/setup.ts` for correct mock configuration

### App Doesn't Respond
```bash
# Enable synchronization debug logging
detox test --loglevel trace

# This will show what Detox is waiting for
```

## Debugging Tests

### Take Screenshots
```typescript
// Add to any test
await device.takeScreenshot('my-test-screenshot');
```

### Enable Detox Logs
```bash
# Verbose logging
npm run test:e2e -- --loglevel trace

# Debug synchronization issues
npm run test:e2e -- --debug-synchronization
```

### Slow Down Tests
```typescript
// Add delays to see what's happening
import { wait } from './helpers';

await wait(2000); // Wait 2 seconds
```

## CI/CD Integration

### GitHub Actions Example
```yaml
- name: Run E2E Tests
  run: |
    npm run test:e2e:build:release
    npm run test:e2e
```

### Environment Variables
Tests use mock data, so no environment variables are needed.

## Performance

**Typical test execution times:**
- Auth tests: ~15 seconds
- Group tests: ~20 seconds
- Recording tests: ~25 seconds
- Play All tests: ~30 seconds

**Total**: ~90 seconds for all 9 tests

## Contributing

When adding new tests:
1. Follow the existing test structure
2. Use helpers from `helpers.ts`
3. Add mock data to `helpers.ts` if needed
4. Use descriptive test names
5. Add testID props to components for easier element selection
6. Document any new mock requirements

## Resources

- [Detox Documentation](https://wix.github.io/Detox/)
- [Jest Documentation](https://jestjs.io/)
- [React Native Testing Guide](https://reactnative.dev/docs/testing-overview)
