# End-to-End Testing Guide - Tasks 34-44
## Testing Authentication Flow (Login → Phone Verification → Home Screen)

This guide will walk you through testing the mobile app (Tasks 34-44) end-to-end on your local machine or physical device.

---

## Prerequisites

### Required:
- ✅ macOS with Xcode 15+ installed
- ✅ Node.js 20+ installed
- ✅ CocoaPods installed
- ✅ Firebase project configured with Phone Authentication enabled
- ✅ MongoDB Atlas cluster running
- ✅ AWS S3 bucket configured

### Files you'll need:
- `backend/credentials/firebase-service-account.json` (from Firebase Console)
- `backend/.env` (copy from `.env.example` and fill in values)
- `mobile/ios/GoogleService-Info.plist` (already present - from Firebase Console)

---

## Step 1: Backend Setup

### 1.1 Create Backend Environment File

```bash
cd /home/user/ATT/backend

# Copy the example file
cp .env.example .env

# Edit .env and fill in these values:
# - MONGODB_URI: Your MongoDB Atlas connection string (replace <password>)
# - AWS_ACCESS_KEY_ID: Your AWS access key
# - AWS_SECRET_ACCESS_KEY: Your AWS secret key
# - JWT_SECRET: Any random 32+ character string
# - FIREBASE_PROJECT_ID: Already set to "att-voice-messaging-793d8"
```

**Important credentials to update in `.env`:**
1. `MONGODB_URI` - Replace `<password>` with your actual MongoDB password
2. `AWS_ACCESS_KEY_ID` - Your AWS access key
3. `AWS_SECRET_ACCESS_KEY` - Your AWS secret key
4. `JWT_SECRET` - Generate a random 32-character string (e.g., use `openssl rand -base64 32`)

### 1.2 Verify Firebase Service Account File

Make sure this file exists:
```bash
ls backend/credentials/firebase-service-account.json
```

If missing, download it from Firebase Console:
1. Go to Firebase Console → Project Settings → Service Accounts
2. Click "Generate New Private Key"
3. Save as `backend/credentials/firebase-service-account.json`

### 1.3 Install Backend Dependencies

```bash
cd /home/user/ATT/backend
npm install
```

### 1.4 Start Backend Server

```bash
npm run dev
```

**Expected output:**
```
✅ MongoDB connected: cluster0.mrg6yoc.mongodb.net
🚀 Server running on http://localhost:3000
Environment: development
```

**Verify backend is running:**
```bash
# In a new terminal:
curl http://localhost:3000/health
```

You should see:
```json
{"status":"ok","timestamp":"...","database":"connected"}
```

---

## Step 2: Mobile App Setup

### 2.1 Install Mobile Dependencies

```bash
cd /home/user/ATT/mobile
npm install
```

### 2.2 Install CocoaPods Dependencies (MUST RUN ON macOS)

⚠️ **CRITICAL:** This step MUST be run on your local macOS machine (not in this environment):

```bash
cd mobile/ios
pod install
```

**Expected output:**
```
Analyzing dependencies
Downloading dependencies
Installing dependencies
Generating Pods project
```

### 2.3 Verify GoogleService-Info.plist

The file already exists at:
```
mobile/ios/GoogleService-Info.plist
```

**Verify it contains the correct Firebase configuration:**
```bash
cat mobile/ios/GoogleService-Info.plist | grep BUNDLE_ID
```

Should show: `<string>com.kylechu.att</string>`

---

## Step 3: Testing Options

You have two testing options:

### Option A: iOS Simulator (Limited Testing)
### Option B: Physical iPhone (Full E2E Testing)

---

## Option A: iOS Simulator Testing

⚠️ **LIMITATION:** Firebase Phone Authentication **does not work** in iOS Simulator. You can only test:
- App launching
- Navigation structure
- UI rendering
- Login screen UI (but cannot send SMS)

### Steps:

1. **Open Xcode project:**
   ```bash
   open mobile/ios/AftertheTone.xcworkspace
   ```

2. **Select a simulator:**
   - Choose iPhone 15 Pro (or any recent iPhone model)
   - iOS 17.0+

3. **Build and Run:**
   - Click the "Play" button in Xcode
   - OR run from terminal:
     ```bash
     cd /home/user/ATT/mobile
     npx react-native run-ios
     ```

4. **What you'll see:**
   - ✅ App launches successfully
   - ✅ Login screen appears with phone input
   - ✅ Material Design UI with React Native Paper
   - ❌ **CANNOT TEST:** SMS sending (Firebase limitation)
   - ❌ **CANNOT TEST:** Code verification
   - ❌ **CANNOT TEST:** Auth flow completion

### Simulator Testing Checklist:
- [ ] App builds without errors
- [ ] Login screen displays correctly
- [ ] Phone input field accepts numbers
- [ ] "Send Code" button is visible
- [ ] No crashes on launch

---

## Option B: Physical iPhone Testing (RECOMMENDED)

✅ **This is the ONLY way to fully test Firebase Phone Authentication**

### Requirements:
- iPhone with iOS 15.1+
- Connected to same WiFi network as your Mac
- Valid phone number for receiving SMS codes

### Setup Steps:

#### 1. Connect iPhone to Mac

1. Connect iPhone via USB cable
2. Trust the computer on iPhone when prompted
3. In Xcode, select your iPhone from device list (instead of simulator)

#### 2. Configure Code Signing (if not already done)

**In Xcode:**
1. Select `AftertheTone` project in navigator
2. Select `AftertheTone` target
3. Go to "Signing & Capabilities" tab
4. Check "Automatically manage signing"
5. Select your Apple Developer Team
   - If you don't have a team, you can use a free Personal Team (limited to 7 days)

#### 3. Update Backend URL for Physical Device Testing

Since `localhost:3000` won't work from your phone, you need to use your Mac's local IP address:

**Find your Mac's IP address:**
```bash
ifconfig | grep "inet " | grep -v 127.0.0.1
```

Example output: `192.168.1.100`

**Update mobile app to use your Mac's IP:**

Create a `.env` file in the mobile directory:
```bash
cd /home/user/ATT/mobile
echo "EXPO_PUBLIC_API_BASE_URL=http://192.168.1.100:3000" > .env
```

Replace `192.168.1.100` with your actual Mac IP address.

#### 4. Ensure Backend Allows Connections from Your Network

Make sure your backend is listening on `0.0.0.0` instead of `127.0.0.1`:

In `backend/src/index.ts`, verify the server starts like this:
```typescript
app.listen(config.server.port, '0.0.0.0', () => {
  console.log(`🚀 Server running on http://0.0.0.0:${config.server.port}`);
});
```

#### 5. Build and Run on iPhone

**Option 1: Via Xcode**
1. Open `mobile/ios/AftertheTone.xcworkspace`
2. Select your iPhone from the device dropdown
3. Click "Play" button to build and run
4. First time: Allow installation on iPhone (Settings → General → VPN & Device Management)

**Option 2: Via Terminal**
```bash
cd /home/user/ATT/mobile
npx react-native run-ios --device "Your iPhone Name"
```

---

## Full E2E Test Flow (Physical Device Only)

### Test Scenario: New User Authentication

#### Step 1: Launch App
- [ ] App launches without crashes
- [ ] Login screen appears

#### Step 2: Phone Number Entry
- [ ] Enter your phone number in E.164 format: `+1234567890`
- [ ] "Send Code" button becomes enabled
- [ ] Tap "Send Code"
- [ ] Loading indicator appears

**Expected behavior:**
- SMS code sent to your phone (check your messages)
- Screen automatically navigates to PhoneVerificationScreen
- 6-digit code input field appears

#### Step 3: Code Verification
- [ ] Enter the 6-digit code from SMS
- [ ] Code input field accepts digits
- [ ] "Verify" button becomes enabled
- [ ] Tap "Verify"
- [ ] Loading indicator appears

**Expected behavior:**
- Code verified with Firebase
- Firebase ID token exchanged for JWT token
- Token saved to secure storage (expo-secure-store)
- User data saved to auth store (Zustand)
- Screen navigates to HomeScreen
- HomeScreen shows "Welcome! You're authenticated."

#### Step 4: Verify Navigation
- [ ] HomeScreen is displayed
- [ ] Auth state persists (close and reopen app - should stay logged in)

#### Step 5: Test Logout (if implemented)
- [ ] Tap logout button (if available)
- [ ] Token cleared from secure storage
- [ ] Navigates back to LoginScreen

---

## Debugging Common Issues

### Issue 1: Backend not reachable from phone

**Symptoms:** Network errors, "Cannot connect to server"

**Solutions:**
1. Verify both Mac and iPhone are on same WiFi
2. Check Mac's IP address is correct in `.env`
3. Try accessing backend from phone's browser: `http://192.168.1.100:3000/health`
4. Check firewall settings on Mac (System Preferences → Security → Firewall)
5. Ensure backend is listening on `0.0.0.0` not `127.0.0.1`

### Issue 2: Firebase Phone Auth not working

**Symptoms:** "Invalid phone number" or "SMS not sent"

**Solutions:**
1. Verify phone number is in E.164 format: `+1234567890`
2. Check Firebase Console → Authentication → Sign-in method → Phone is enabled
3. Check Firebase Console → Authentication → Settings → Authorized domains
4. Verify `GoogleService-Info.plist` bundle ID matches `app.json`: `com.kylechu.att`
5. Check Firebase quota limits (free tier: 10 SMS/day per number)

### Issue 3: Xcode build errors

**Symptoms:** "No such module" or "Pod not found"

**Solutions:**
1. Run `pod install` in `mobile/ios/` directory
2. Clean build folder: Xcode → Product → Clean Build Folder
3. Restart Xcode
4. Delete `mobile/ios/Pods` and `mobile/ios/Podfile.lock`, then run `pod install` again

### Issue 4: "Could not connect to development server"

**Symptoms:** Red screen with Metro bundler error

**Solutions:**
1. Ensure Metro bundler is running:
   ```bash
   cd /home/user/ATT/mobile
   npx react-native start
   ```
2. Reset Metro cache:
   ```bash
   npx react-native start --reset-cache
   ```

### Issue 5: TypeScript errors

**Symptoms:** Build fails with type errors

**Solutions:**
1. Verify all dependencies are installed:
   ```bash
   cd /home/user/ATT/mobile
   npm install
   ```
2. Check TypeScript compilation:
   ```bash
   npx tsc --noEmit
   ```

---

## Success Criteria for Tasks 34-44

### Task #34: React Native Project ✅
- [x] Project created in `mobile/` directory
- [x] Bare workflow (ejected from Expo)
- [x] Bundle ID configured: `com.kylechu.att`
- [x] Deep linking configured: `afterthetone://`

### Task #35: Audio Libraries ✅
- [x] `react-native-track-player` installed
- [x] `react-native-audio-recorder-player` installed
- [x] Playback service configured
- [x] Background audio modes in Info.plist
- [ ] **TODO:** Verify pods installed locally

### Task #36: Firebase SDK ✅
- [x] Firebase packages installed
- [x] GoogleService-Info.plist added
- [x] Firebase initialized in App.tsx
- [ ] **TODO:** Verify with actual Firebase Console plist (not placeholder)

### Task #37: TypeScript Types ✅
- [x] User, Group, VoiceMessage types defined
- [x] API request/response types defined

### Task #38: Storage Service ✅
- [x] JWT token storage with expo-secure-store
- [x] Save/load/delete functions implemented

### Task #39: API Client ✅
- [x] Axios instance configured
- [x] JWT auth interceptor
- [x] All API functions implemented
- [x] Error handling

### Task #40: Firebase Auth Service ✅
- [x] Phone auth wrapper (send code, verify code)
- [x] Firebase ID token exchange
- [x] Integration with API client for JWT

### Task #41: Zustand Auth Store ✅
- [x] Auth store with login/logout
- [x] User and token state
- [x] Storage service integration

### Task #42: LoginScreen ✅
- [x] Phone number input with E.164 validation
- [x] Send code button
- [x] Firebase SMS integration
- [x] Material Design UI (React Native Paper)
- [x] Navigation to PhoneVerificationScreen

### Task #43: PhoneVerificationScreen ✅
- [x] 6-digit code input
- [x] Verify button
- [x] Firebase token exchange for JWT
- [x] JWT saved to secure storage
- [x] Auth store integration
- [x] Navigation to HomeScreen

### Task #44: React Navigation ✅
- [x] RootNavigator with Auth/Main stack switching
- [x] Auth stack: Login → PhoneVerification
- [x] Main stack: Home screen
- [x] Deep linking configured
- [x] useNavigation hooks in all screens
- [x] TypeScript compilation passes

---

## Next Steps After Successful Testing

Once you've verified Tasks 34-44 work end-to-end:

1. **Move to Task #45:** Create Zustand group store
2. **Move to Task #46:** Build GroupListScreen
3. **Continue with Tasks 47+:** Complete remaining mobile features

---

## Quick Start Commands

### Terminal 1: Backend
```bash
cd /home/user/ATT/backend
npm run dev
```

### Terminal 2: Mobile (Metro Bundler)
```bash
cd /home/user/ATT/mobile
npx react-native start
```

### Terminal 3: iOS Build
```bash
# Simulator:
cd /home/user/ATT/mobile
npx react-native run-ios

# Physical Device:
npx react-native run-ios --device "Your iPhone Name"
```

---

## Testing Completed ✅

Once you've successfully tested on a physical device, you can confirm:

- ✅ Tasks 34-44 are **fully functional**
- ✅ Firebase Phone Auth works end-to-end
- ✅ JWT token exchange works
- ✅ React Navigation works
- ✅ Auth state persistence works

**Ready to move forward with Tasks 45+ (Group features, Recording, Play All)**

---

**Last Updated:** 2025-11-17
