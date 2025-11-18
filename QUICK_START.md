# Quick Start Guide - Run & Test ATT App Locally

Follow these steps in order. I'll show you exactly what to do.

---

## PART 1: Setup Backend (10 minutes)

### Step 1: Get Your MongoDB Password

1. Go to https://cloud.mongodb.com/
2. Click on your cluster (Cluster0)
3. Left sidebar → **Database Access**
4. Find user `att-backend` → Click **Edit**
5. Copy or reset the password
6. **Save this password** - you'll need it in Step 2

### Step 2: Get Your AWS Credentials

1. Go to https://console.aws.amazon.com/
2. Search for "IAM" in the top search bar
3. Left sidebar → **Users** → Click your user
4. Click **Security credentials** tab
5. Scroll to **Access keys**
   - If you have an existing key, copy it
   - If not, click **Create access key**
6. **Save these two values:**
   - `Access key ID` (e.g., AKIAIOSFODNN7EXAMPLE)
   - `Secret access key` (e.g., wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY)

### Step 3: Get Firebase Service Account JSON

1. Go to https://console.firebase.google.com/
2. Select project: **att-voice-messaging-793d8**
3. Click the ⚙️ **Settings** icon (top left) → **Project settings**
4. Click **Service accounts** tab
5. Click **Generate new private key** button
6. Click **Generate key** to download
7. **Save the downloaded file** (it's named something like `att-voice-messaging-793d8-firebase-adminsdk-xxxxx.json`)

### Step 4: Update Backend Configuration

Open your terminal and run these commands:

```bash
# Navigate to backend
cd /Users/YOUR_USERNAME/ATT/backend

# Edit the .env file
nano .env
```

**Update these 3 lines** (use arrow keys to navigate, then type):

```bash
# Replace <password> with your MongoDB password from Step 1
MONGODB_URI=mongodb+srv://att-backend:YOUR_MONGODB_PASSWORD@cluster0.mrg6yoc.mongodb.net/att-voice-messaging?appName=Cluster0

# Replace with your AWS Access Key ID from Step 2
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE

# Replace with your AWS Secret Key from Step 2
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
```

**Save the file:**
- Press `Ctrl + X`
- Press `Y` to confirm
- Press `Enter`

### Step 5: Add Firebase Service Account File

```bash
# Copy the Firebase JSON file you downloaded in Step 3 to the credentials folder
# Replace the path with where your downloaded file is
cp ~/Downloads/att-voice-messaging-793d8-firebase-adminsdk-xxxxx.json \
   /Users/YOUR_USERNAME/ATT/backend/credentials/firebase-service-account.json
```

### Step 6: Start Backend Server

```bash
# Make sure you're in the backend directory
cd /Users/YOUR_USERNAME/ATT/backend

# Start the server
npm run dev
```

**✅ Expected output:**
```
✅ MongoDB connected: cluster0.mrg6yoc.mongodb.net
🚀 Server running on http://localhost:3000
Environment: development
```

**❌ If you see errors:**
- "MongoDB connection error" → Check MongoDB password in `.env` is correct
- "Firebase error" → Check the Firebase JSON file was copied correctly

### Step 7: Test Backend (Open New Terminal Tab)

```bash
# Test health endpoint
curl http://localhost:3000/health
```

**✅ Expected response:**
```json
{"status":"ok","timestamp":"2025-11-17T23:45:00.000Z","database":"connected"}
```

**✅ Backend is ready!** Keep this terminal running.

---

## PART 2: Setup Mobile App (15 minutes)

### Step 8: Install CocoaPods Dependencies

Open a **new terminal tab** and run:

```bash
# Navigate to iOS folder
cd /Users/YOUR_USERNAME/ATT/mobile/ios

# Install dependencies (this takes 2-3 minutes)
pod install
```

**✅ Expected output:**
```
Analyzing dependencies
Downloading dependencies
Installing RNFirebase (18.6.2)
...
Pod installation complete! There are 51 dependencies from the Podfile
```

### Step 9: Get Your Mac's IP Address

We need this so your iPhone can talk to your backend server.

```bash
# Get your Mac's local IP address
ifconfig | grep "inet " | grep -v 127.0.0.1
```

**✅ Example output:**
```
inet 192.168.1.100 netmask 0xffffff00 broadcast 192.168.1.255
```

**Copy your IP address** (e.g., `192.168.1.100`) - you'll need it in Step 10.

### Step 10: Configure Mobile App to Use Your Backend

```bash
# Navigate to mobile directory
cd /Users/YOUR_USERNAME/ATT/mobile

# Create .env file with your Mac's IP address
# Replace 192.168.1.100 with YOUR IP from Step 9
echo "EXPO_PUBLIC_API_BASE_URL=http://192.168.1.100:3000" > .env
```

**Verify it worked:**
```bash
cat .env
```

Should show: `EXPO_PUBLIC_API_BASE_URL=http://192.168.1.100:3000`

---

## PART 3: Run on iPhone (Option A - Recommended)

### Step 11: Connect Your iPhone

1. Connect your iPhone to your Mac with a USB cable
2. Unlock your iPhone
3. If prompted on iPhone: **"Trust This Computer?"** → Tap **Trust**
4. If prompted: Enter your iPhone passcode

### Step 12: Open Xcode and Run

```bash
# Open the Xcode workspace
cd /Users/YOUR_USERNAME/ATT/mobile
open ios/AftertheTone.xcworkspace
```

**In Xcode:**

1. At the top, next to the Play button, click the device dropdown
2. Select your iPhone (e.g., "Kyle's iPhone")
3. Click the ▶️ **Play button** (or press `Cmd + R`)

**First time only:**
- Xcode will ask to enable Developer Mode on your iPhone
- On iPhone: Go to **Settings → Privacy & Security → Developer Mode** → Turn ON
- Restart your iPhone if prompted
- In Xcode, click ▶️ again

**✅ The app should build and install on your iPhone!**

⏱ **Build time:** 2-5 minutes (first time only)

---

## PART 4: Test the App

### Step 13: Test Login Flow

**On your iPhone:**

1. **App launches** → You should see the Login screen
   - White screen with "After the Tone" title
   - Phone number input field

2. **Enter your phone number:**
   - Format: `+1234567890` (include country code)
   - Example: `+14155551234`
   - Tap **"Send Verification Code"**

3. **Check your SMS:**
   - You should receive a text message with a 6-digit code
   - ⏱ May take 5-30 seconds

4. **Enter verification code:**
   - App should automatically show the verification screen
   - Enter the 6-digit code
   - Tap **"Verify Code"**

5. **Success!**
   - App navigates to Home screen
   - Shows: **"Welcome! You're authenticated."**

### Step 14: Test Auth Persistence

1. **Close the app** (swipe up from bottom)
2. **Reopen the app** from home screen
3. **✅ Should go straight to Home screen** (not Login)
   - This means auth token is persisted

---

## PART 3B: Run on Simulator (Option B - Limited)

**⚠️ WARNING:** Firebase Phone Auth **does not work** in iOS Simulator. You can only test UI.

If you want to try anyway:

```bash
cd /Users/YOUR_USERNAME/ATT/mobile
npx react-native run-ios
```

This will:
- ✅ Show you the Login screen UI
- ✅ Let you test navigation
- ❌ **Cannot send SMS codes**
- ❌ **Cannot complete authentication**

**Recommended:** Use physical iPhone (Option A) for full testing.

---

## Troubleshooting

### Problem: Backend won't start

**Error:** `MongoDB connection error`
```bash
# Check your MongoDB password in .env
cat /Users/YOUR_USERNAME/ATT/backend/.env | grep MONGODB_URI
# Make sure <password> is replaced with actual password
```

**Error:** `Firebase credentials not found`
```bash
# Check the file exists
ls -la /Users/YOUR_USERNAME/ATT/backend/credentials/firebase-service-account.json
# Should show a file, not empty
```

### Problem: Pod install fails

```bash
# Update CocoaPods
sudo gem install cocoapods

# Try again
cd /Users/YOUR_USERNAME/ATT/mobile/ios
pod install --repo-update
```

### Problem: Xcode build fails

**Error:** "No such module 'Firebase'"
```bash
# Clean and reinstall pods
cd /Users/YOUR_USERNAME/ATT/mobile/ios
rm -rf Pods Podfile.lock
pod install
```

In Xcode:
- **Product → Clean Build Folder** (`Cmd + Shift + K`)
- **Product → Build** (`Cmd + B`)

### Problem: App can't connect to backend

**Error in app:** "Network error" or "Cannot connect"

1. **Check both devices are on same WiFi:**
   - Mac and iPhone must be on the same network
   - Not using VPN

2. **Verify IP address:**
   ```bash
   # On Mac - get your IP again
   ifconfig | grep "inet " | grep -v 127.0.0.1

   # Check mobile .env matches
   cat /Users/YOUR_USERNAME/ATT/mobile/.env
   ```

3. **Test from iPhone's Safari:**
   - Open Safari on your iPhone
   - Go to: `http://YOUR_MAC_IP:3000/health`
   - Should show: `{"status":"ok"...}`

4. **Check Mac firewall:**
   - **System Preferences → Security & Privacy → Firewall**
   - If ON: Click **Firewall Options**
   - Make sure Node.js is allowed

### Problem: SMS code not received

1. **Check phone number format:**
   - Must include country code: `+1234567890`
   - Not: `(234) 567-8900`

2. **Check Firebase Console:**
   - https://console.firebase.google.com/
   - Select your project
   - **Authentication → Sign-in method**
   - Verify **Phone** is **Enabled**

3. **Check Firebase quota:**
   - Firebase free tier: 10 SMS per day per number
   - Try a different phone number if you've hit the limit

---

## Quick Reference Commands

**Start backend:**
```bash
cd /Users/YOUR_USERNAME/ATT/backend
npm run dev
```

**Test backend:**
```bash
curl http://localhost:3000/health
```

**Open Xcode:**
```bash
cd /Users/YOUR_USERNAME/ATT/mobile
open ios/AftertheTone.xcworkspace
```

**Run on simulator (UI only):**
```bash
cd /Users/YOUR_USERNAME/ATT/mobile
npx react-native run-ios
```

---

## Success Checklist

- [ ] Backend running on `http://localhost:3000`
- [ ] Health check returns `{"status":"ok"}`
- [ ] CocoaPods installed successfully
- [ ] App builds in Xcode without errors
- [ ] App runs on iPhone
- [ ] Login screen appears
- [ ] SMS code received on phone
- [ ] Verification succeeds
- [ ] Home screen shows "Welcome! You're authenticated."
- [ ] Auth persists after closing/reopening app

**✅ All done? You've successfully tested Tasks 34-44!**

---

## What to Do Next

Once everything works, you can:

1. **Continue building features** (Tasks 45+):
   - Group list screen
   - Create group
   - Record voice messages
   - Play All feature

2. **See detailed docs:**
   - `TESTING_GUIDE.md` - Comprehensive testing guide
   - `implementation/02-TASK-BREAKDOWN.md` - Full task list

3. **Need help?**
   - Share the error message
   - I can help debug specific issues

---

**Last Updated:** 2025-11-17
