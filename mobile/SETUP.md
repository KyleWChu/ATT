# Mobile App Setup Instructions

## What Was Completed (Tasks #34-36)

✅ React Native project created with Expo + TypeScript
✅ Ejected to bare workflow (bare React Native with native code)
✅ App configured with bundle ID: `com.kylewchu.afterthetone`
✅ Deep linking configured: `afterthetone://`
✅ Core dependencies installed (React Navigation, Zustand, Axios, expo-secure-store)
✅ Audio libraries installed (react-native-track-player, react-native-audio-recorder-player)
✅ Playback service configured for background audio
✅ Background audio capabilities added to iOS Info.plist
✅ Firebase SDK installed (@react-native-firebase/app, @react-native-firebase/auth)
✅ Basic project structure created (screens, services, stores, types)
✅ Placeholder GoogleService-Info.plist created

## What You Need to Do Locally (macOS Required)

### Step 1: Install CocoaPods Dependencies

CocoaPods installation must be done on macOS because it requires native iOS tooling.

```bash
cd mobile/ios
pod install
cd ../..
```

**Expected output:**
- Pods will be installed (React Native, Firebase, audio libraries)
- `mobile/ios/Pods/` directory will be created
- `mobile/ios/Podfile.lock` will be generated

**Troubleshooting:**
- If pod install fails, try: `pod repo update && pod install`
- If Firebase pods fail, ensure GoogleService-Info.plist is in place (see Step 2)

### Step 2: Add GoogleService-Info.plist

The placeholder file at `mobile/ios/GoogleService-Info.plist` needs to be replaced with your actual Firebase configuration.

**How to get it:**
1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select project: `att-voice-messaging-793d8`
3. Click the gear icon (⚙️) → Project Settings
4. Scroll to "Your apps" section
5. Find the iOS app with bundle ID: `com.kylewchu.afterthetone`
   - If it doesn't exist, click "Add app" and create it with that bundle ID
6. Click "GoogleService-Info.plist" to download
7. Replace `mobile/ios/GoogleService-Info.plist` with the downloaded file

**After replacing:**
- Re-run `pod install` in the `mobile/ios/` directory
- This is required for Firebase to initialize correctly

### Step 3: Test the App

Once pods are installed and GoogleService-Info.plist is in place:

```bash
# From the mobile/ directory
npm run ios
```

This will:
- Build the app using Xcode
- Launch the iOS Simulator
- Start Metro bundler
- Display "After the Tone" splash screen with setup checklist

**What you should see:**
- App launches without errors
- TrackPlayer initializes successfully
- Screen shows: "After the Tone - Voice Messaging MVP"

**Common errors:**
- "GoogleService-Info.plist not found" → Complete Step 2
- "pod install required" → Complete Step 1
- Metro bundler errors → Try `npm start --reset-cache`

## Project Structure Created

```
mobile/
├── src/
│   ├── screens/          # UI screens (placeholders for future tasks)
│   │   ├── auth/         # Login, phone verification (Tasks #42-43)
│   │   ├── groups/       # Group list, create, chat (Tasks #46-48)
│   │   └── messages/     # Recording, Play All (Tasks #50, #53)
│   ├── services/         # Business logic
│   │   ├── playback-service.ts  ✅ Track player service (configured)
│   │   ├── api.ts        # API client (placeholder)
│   │   └── storage.ts    # Secure storage (placeholder)
│   ├── stores/           # Zustand state management
│   │   ├── authStore.ts  # Auth state (placeholder)
│   │   └── groupStore.ts # Group state (placeholder)
│   ├── types/            # TypeScript definitions
│   │   └── index.ts      # Basic types (User, Group, VoiceMessage)
│   ├── components/       # Reusable UI components (empty)
│   └── navigation/       # React Navigation (Task #44)
├── ios/                  # Native iOS code
│   ├── AftertheTone/     # Xcode project
│   ├── GoogleService-Info.plist  ⚠️ REPLACE THIS
│   └── Podfile           # CocoaPods dependencies
├── App.tsx              ✅ Entry point with TrackPlayer setup
├── app.json             ✅ Configured with bundle ID, deep linking
└── package.json         ✅ All dependencies installed
```

## Configuration Summary

| Setting | Value |
|---------|-------|
| **App Name** | After the Tone |
| **Bundle ID** | com.kylewchu.afterthetone |
| **Deep Link Scheme** | afterthetone:// |
| **iOS Deployment Target** | 15.1+ |
| **Backend API URL** | http://localhost:3000 |
| **Firebase Project** | att-voice-messaging-793d8 |

## Next Steps After Local Testing

Once the app runs successfully:

1. **Task #37:** Create TypeScript type definitions (already have basic types)
2. **Task #38-41:** Implement core services (API client, storage, Firebase auth)
3. **Task #42-43:** Build authentication screens
4. **Task #44-48:** Build group screens and navigation
5. **Task #49-53:** Implement audio recording and Play All feature

## Backend Integration

The mobile app expects the backend to be running at `http://localhost:3000`.

To start the backend:
```bash
cd backend
npm run dev
```

**Required backend endpoints (already implemented):**
- POST /auth - Phone authentication
- GET/POST /groups - Group management
- GET/POST /messages - Voice messages
- GET /groups/:groupId/unheard - Play All feature

## Troubleshooting

### "Command PhaseScriptExecution failed"
- This usually means pod install wasn't run
- Solution: `cd mobile/ios && pod install`

### "Firebase/Core module not found"
- GoogleService-Info.plist is missing or invalid
- Solution: Complete Step 2 above

### "react-native-track-player" errors
- Pods not installed or outdated
- Solution: `cd mobile/ios && pod install --repo-update`

### Metro bundler won't start
- Port 8081 might be in use
- Solution: `lsof -ti:8081 | xargs kill` then `npm start`

### Simulator won't launch
- Xcode command line tools not installed
- Solution: `xcode-select --install`

## Notes

- **Pod install is required** after any changes to native dependencies
- **GoogleService-Info.plist is gitignored** for security (never commit it)
- The app uses React Native's new architecture (newArchEnabled: true)
- Background audio is configured in Info.plist for Play All feature
- Deep linking is set up for push notification navigation

## Questions?

Refer to:
- [mobile/README.md](./README.md) - Project overview
- [/docs/firebase-setup.md](/docs/firebase-setup.md) - Firebase configuration
- [/implementation/02-TASK-BREAKDOWN.md](/implementation/02-TASK-BREAKDOWN.md) - All tasks
