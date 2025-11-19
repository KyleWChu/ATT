# E2E Tests with Detox

End-to-end tests for the After the Tone mobile app using Detox.

## Overview

This test suite covers:
- ✅ Authentication flow (login with phone number, error handling)
- ✅ Group management (create, list groups)
- ✅ Voice message recording (record, cancel, send, permissions)
- ✅ Play All feature (playback, pause, mark as played)

**Total Tests**: 8 core tests across 4 test suites (critical functionality only)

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
├── setup.ts                # Global test setup and mock integration guide
├── helpers.ts              # Test utilities and mock data
├── mocks/                  # Mock audio files
│   └── README.md
├── auth.test.ts            # Authentication tests (2 tests)
├── groups.test.ts          # Group management tests (2 tests)
├── recording.test.ts       # Recording tests (3 tests: record, cancel, permissions)
└── playall.test.ts         # Play All tests (3 tests: start, pause, mark played)
```

## Mocking Strategy

To prevent E2E tests from creating test data in your real Firebase project, the tests use **mocked Firebase Auth**.

### What's Mocked:
1. **Firebase Auth** (REQUIRED): Mock phone verification to prevent SMS spam and test data
   - Valid code: `123456`
   - Invalid code: Any other code
   - No real SMS sent, no Firebase data created

2. **API Client** (OPTIONAL): You can choose to mock or use real backend
   - **Option A (Recommended)**: Use REAL local backend for full integration testing
   - **Option B**: Mock API for pure UI testing without backend dependency

3. **Audio Services** (Future): Can be mocked for UI-only testing

### Mock Integration:

**Step 1:** The mock files are already created in:
- `src/config/e2eConfig.ts` - Detects E2E mode
- `src/services/mocks/mockFirebaseAuth.ts` - Mock Firebase auth
- `src/services/mocks/mockApiClient.ts` - Mock API (optional)

**Step 2:** Update your `src/services/auth.ts`:
```typescript
import { isE2EMode } from '../config/e2eConfig';
import { mockFirebaseAuth } from './mocks/mockFirebaseAuth';

export const authService = {
  async sendVerificationCode(phoneNumber: string) {
    if (isE2EMode) {
      return mockFirebaseAuth.sendVerificationCode(phoneNumber);
    }
    // Real Firebase code...
  },
};
```

**Step 3:** Run tests! They'll use mocks automatically when `E2E_MOCK_MODE` is set.

See `e2e/setup.ts` for complete integration instructions.

## Test Details

### Auth Flow Tests (2 tests)
**File**: `e2e/auth.test.ts`

1. **Successful login flow** - Complete phone verification and navigate to home
2. **Invalid code handling** - Show error when verification code is wrong

### Group Management Tests (2 tests)
**File**: `e2e/groups.test.ts`

1. **Create group** - Create new group and verify it appears in list
2. **Group list display** - Display groups with unheard counts and navigate to chat

### Recording Tests (3 tests)
**File**: `e2e/recording.test.ts`

1. **Record and send flow** - Complete recording flow and send message
2. **Cancel recording** - Discard recording without sending
3. **Microphone permission** ⚠️ **CRITICAL** - Handle denied microphone permission (App Store requirement)

### Play All Tests (3 tests)
**File**: `e2e/playall.test.ts`

1. **Play All starts playback** - Fetch unheard messages and start playing
2. **Pause and resume** - Control playback with pause/play buttons
3. **Mark as played** - Mark messages as played and auto-advance to next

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
- Auth tests: ~15 seconds (2 tests)
- Group tests: ~20 seconds (2 tests)
- Recording tests: ~30 seconds (3 tests)
- Play All tests: ~30 seconds (3 tests)

**Total**: ~95 seconds for all 8 core tests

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
