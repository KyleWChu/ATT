# After the Tone - Mobile App

React Native mobile application for the ATT voice messaging MVP.

## Setup Status

✅ Expo project created with TypeScript
✅ Ejected to bare workflow
✅ Bundle ID configured: `com.kylewchu.afterthetone`
✅ Core dependencies installed (React Navigation, Zustand, Axios)
✅ Audio libraries installed (react-native-track-player, react-native-audio-recorder-player)
✅ Firebase SDK installed
✅ Background audio capabilities configured

## Next Steps (To Run Locally)

### 1. Install CocoaPods Dependencies

```bash
cd mobile/ios
pod install
cd ..
```

### 2. Add GoogleService-Info.plist

- Download from Firebase Console: https://console.firebase.google.com/
- Project: `att-voice-messaging-793d8`
- Bundle ID: `com.kylewchu.afterthetone`
- Place file at: `mobile/ios/GoogleService-Info.plist`
- Replace the existing placeholder file

### 3. Run the App

```bash
# iOS (requires macOS + Xcode)
npm run ios

# Start Metro bundler separately (optional)
npm start
```

## Project Structure

```
mobile/
├── src/
│   ├── screens/          # UI screens
│   │   ├── auth/         # Login, verification
│   │   ├── groups/       # Group list, create, chat
│   │   └── messages/     # Recording, Play All
│   ├── services/         # API client, storage, audio
│   ├── stores/           # Zustand state management
│   ├── types/            # TypeScript definitions
│   ├── components/       # Reusable UI components
│   └── navigation/       # React Navigation setup
├── ios/                  # Native iOS code (generated)
├── App.tsx              # App entry point
├── app.json             # Expo configuration
└── package.json         # Dependencies
```

## Configuration

- **App Name:** After the Tone
- **Bundle ID:** com.kylewchu.afterthetone
- **Deep Linking:** afterthetone://
- **iOS Deployment Target:** 15.1+
- **Backend API:** http://localhost:3000 (development)

## Tasks Completed

- ✅ #34: Create and setup React Native project
- ✅ #35: Install and configure audio libraries
- ✅ #36: Setup Firebase SDK and configure

## Upcoming Tasks

- [ ] #37: Create TypeScript type definitions
- [ ] #38-41: Implement core services
- [ ] #42-43: Build auth screens
- [ ] #44-48: Build group screens
- [ ] #49-53: Implement audio features
- [ ] #54-56: Add push notifications

## Dependencies

See `package.json` for full list. Key packages:

- React Native (via Expo bare workflow)
- @react-navigation/native - Navigation
- zustand - State management
- axios - HTTP client
- react-native-track-player - Audio playback
- react-native-audio-recorder-player - Audio recording
- @react-native-firebase/app - Firebase core
- @react-native-firebase/auth - Phone authentication
- expo-secure-store - Secure token storage

## Notes

- This is a bare React Native app (ejected from Expo)
- Pod install must be run on macOS before iOS testing
- GoogleService-Info.plist is required for Firebase
- Backend must be running at http://localhost:3000
