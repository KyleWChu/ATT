# Setup Checklist - Ready to Test Tasks 34-44

## ✅ Completed Setup Steps

### Backend Setup
- ✅ Backend dependencies installed (`npm install` completed)
- ✅ `.env` file created at `backend/.env`
- ✅ Placeholder Firebase service account JSON created
- ✅ JWT secret auto-generated

### Mobile Setup
- ✅ Mobile dependencies installed (`npm install` completed)
- ✅ GoogleService-Info.plist exists in `mobile/ios/`
- ✅ Bundle ID correctly configured: `com.kylechu.att`
- ✅ React Navigation fully configured

---

## ⚠️ Action Required Before Testing

### 1. Update Backend Credentials

Edit `/home/user/ATT/backend/.env` and replace these placeholders:

```bash
# MongoDB - Replace <password> with your actual password
MONGODB_URI=mongodb+srv://att-backend:<YOUR_PASSWORD_HERE>@cluster0.mrg6yoc.mongodb.net/att-voice-messaging?appName=Cluster0

# AWS - Replace with your actual AWS credentials
AWS_ACCESS_KEY_ID=your_access_key_here
AWS_SECRET_ACCESS_KEY=your_secret_key_here
```

**How to get these:**
- **MongoDB password:** MongoDB Atlas → Database Access → att-backend user
- **AWS credentials:** AWS Console → IAM → Users → Security credentials

### 2. Update Firebase Service Account JSON

Replace `/home/user/ATT/backend/credentials/firebase-service-account.json` with the actual file:

**Download from:**
1. Firebase Console: https://console.firebase.google.com/
2. Select project: `att-voice-messaging-793d8`
3. Project Settings (gear icon) → Service accounts tab
4. Click "Generate new private key"
5. Save as `firebase-service-account.json` in `backend/credentials/`

### 3. Verify Mobile Firebase Configuration

Replace `/home/user/ATT/mobile/ios/GoogleService-Info.plist` with actual file (if it's currently a placeholder):

**Download from:**
1. Firebase Console: https://console.firebase.google.com/
2. Select project: `att-voice-messaging-793d8`
3. Project Settings → Your apps → iOS app
4. Download GoogleService-Info.plist
5. Replace the file in `mobile/ios/`

---

## 🚀 Ready to Run (On Your Mac)

Once credentials are updated, follow these steps **on your macOS machine**:

### Step 1: Start Backend Server

```bash
cd /path/to/ATT/backend
npm run dev
```

**Expected output:**
```
✅ MongoDB connected: cluster0.mrg6yoc.mongodb.net
🚀 Server running on http://localhost:3000
```

**Test it:**
```bash
curl http://localhost:3000/health
# Should return: {"status":"ok","timestamp":"...","database":"connected"}
```

### Step 2: Install CocoaPods (One-time only)

```bash
cd /path/to/ATT/mobile/ios
pod install
```

**Expected output:**
```
Analyzing dependencies
Downloading dependencies
Installing dependencies
Generating Pods project
```

### Step 3: Run Mobile App

**Option A: iOS Simulator (Limited Testing)**
```bash
cd /path/to/ATT/mobile
npx react-native run-ios
```

⚠️ **Limitation:** Firebase Phone Auth **will not work** in simulator. You can only test:
- App UI
- Navigation
- Screen layouts

**Option B: Physical iPhone (Full E2E Testing - RECOMMENDED)**

1. Connect iPhone to Mac via USB
2. Open Xcode:
   ```bash
   open /path/to/ATT/mobile/ios/AftertheTone.xcworkspace
   ```
3. Select your iPhone from device dropdown
4. Update API URL for device testing:
   ```bash
   # Find your Mac's IP address
   ifconfig | grep "inet " | grep -v 127.0.0.1

   # Example: 192.168.1.100

   # Create .env in mobile directory
   echo "EXPO_PUBLIC_API_BASE_URL=http://192.168.1.100:3000" > /path/to/ATT/mobile/.env
   ```
5. Click "Play" button in Xcode to build and run

---

## 📱 E2E Test Flow (Physical Device Only)

### Test Case: New User Authentication

1. **Launch App**
   - [ ] App launches without crashes
   - [ ] Login screen appears with phone input

2. **Enter Phone Number**
   - [ ] Enter phone in E.164 format: `+1234567890`
   - [ ] Tap "Send Code"
   - [ ] SMS code sent to your phone

3. **Verify Code**
   - [ ] Enter 6-digit code from SMS
   - [ ] Tap "Verify"
   - [ ] Screen navigates to HomeScreen
   - [ ] HomeScreen shows: "Welcome! You're authenticated."

4. **Verify Auth Persistence**
   - [ ] Close and reopen app
   - [ ] App remembers you're logged in (stays on HomeScreen)

---

## 🛠 Troubleshooting

### Backend won't start - "MongoDB connection error"
- Check MongoDB password in `.env` is correct
- Verify network connectivity to MongoDB Atlas
- Check IP whitelist in MongoDB Atlas (should be `0.0.0.0/0` for dev)

### Backend won't start - "Firebase error"
- Verify `firebase-service-account.json` is the actual file (not placeholder)
- Check file path in `.env` is correct: `./credentials/firebase-service-account.json`

### Mobile build fails - "No such module 'Firebase'"
- Run `pod install` in `mobile/ios/` directory
- Clean build folder in Xcode: Product → Clean Build Folder
- Restart Xcode

### Phone auth not working on device
- Verify phone number is in E.164 format: `+1234567890`
- Check Firebase Console → Authentication → Sign-in method → Phone is enabled
- Verify GoogleService-Info.plist bundle ID matches `com.kylechu.att`
- Check Firebase quota limits (free tier: 10 SMS/day)

### Cannot connect to backend from phone
- Verify Mac and iPhone are on same WiFi network
- Check Mac's IP address is correct in mobile `.env`
- Test backend from phone's browser: `http://192.168.1.100:3000/health`
- Check Mac firewall settings (System Preferences → Security → Firewall)

---

## 📚 Documentation

For detailed testing instructions, see:
- `TESTING_GUIDE.md` - Comprehensive E2E testing guide
- `implementation/02-TASK-BREAKDOWN.md` - Task breakdown for reference

---

## ✅ Success Criteria

You've successfully completed testing when:

- ✅ Backend running on localhost:3000
- ✅ Health check returns `{"status":"ok"}`
- ✅ Mobile app builds successfully
- ✅ Can send SMS code to phone
- ✅ Can verify code and reach HomeScreen
- ✅ Auth persists after app restart

**Ready to move to Tasks 45+ (Group features, Recording, Play All)**

---

**Last Updated:** 2025-11-17
