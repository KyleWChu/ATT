# Firebase Setup Guide

**Task #1: Create Firebase project with phone auth**
**Status:** ✅ Complete
**Date:** 2025-11-13
**Time Spent:** ~45 minutes

---

## Summary

This guide documents the Firebase project setup for the ATT Voice Messaging MVP, including phone authentication configuration, backend service account creation, and iOS app registration.

---

## Firebase Project Details

| Property | Value |
|----------|-------|
| **Project Name** | att-voice-messaging |
| **Project ID** | att-voice-messaging-793d8 |
| **Region** | us-east1 (Northeast US) |
| **Plan** | Spark (Free tier with Blaze pay-as-you-go capability) |
| **Google Analytics** | Enabled |

---

## Authentication Setup

### Phone Authentication

**Status:** ✅ Enabled

**Configuration:**
- Authentication method: Phone (SMS-based)
- Production mode: Enabled (for real phone numbers)
- Test mode: Enabled (for simulator testing)

**Test Phone Numbers:**

For development and testing without sending actual SMS messages:

| Phone Number | Verification Code |
|--------------|-------------------|
| +15555550100 | 123456 |
| +15555550101 | 654321 |

**Usage:**
- Use test numbers for iOS Simulator testing
- Use real phone numbers for TestFlight and production testing
- First 10k verifications/month are free on Blaze plan

---

## Backend Configuration

### Service Account

**Purpose:** Allows backend to verify Firebase ID tokens and access Firebase Admin SDK

**File Location:**
```
backend/credentials/firebase-service-account.json
```

**Environment Variable:**
```bash
FIREBASE_PROJECT_ID=att-voice-messaging-793d8
FIREBASE_SERVICE_ACCOUNT_PATH=./credentials/firebase-service-account.json
```

**Security:**
- File is gitignored and will NOT be committed to repository
- If compromised, regenerate immediately via Firebase Console

**How to Regenerate:**
1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select project: `att-voice-messaging-793d8`
3. Go to Project Settings (⚙️) → Service accounts tab
4. Click "Generate new private key"
5. Download and rename to `firebase-service-account.json`
6. Place in `backend/credentials/`

---

## Mobile App Configuration (React Native)

### App Registration

**Bundle ID:** `com.kylewchu.afterthetone`
**App Nickname:** After the Tone
**Platform:** iOS (React Native - bare workflow)

**Configuration File:**
```
mobile/ios/GoogleService-Info.plist
```

**Security:**
- File is gitignored and will NOT be committed to repository
- Contains Firebase API keys and project configuration
- Required for Firebase SDK initialization in React Native app

**How to Re-download:**
1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select project: `att-voice-messaging-793d8`
3. Go to Project Settings (⚙️) → General tab
4. Scroll to "Your apps" → iOS app (com.kylewchu.afterthetone)
5. Click "GoogleService-Info.plist" to download
6. Place in `mobile/ios/` and replace the placeholder file

**Setup Status (Tasks #34-36):**
- ✅ React Native project created with Expo + TypeScript
- ✅ Ejected to bare workflow (npx expo prebuild)
- ✅ Firebase SDK packages installed (@react-native-firebase/app, @react-native-firebase/auth)
- ✅ Placeholder GoogleService-Info.plist created with instructions
- ⏳ Waiting for actual GoogleService-Info.plist file (download from Firebase Console)
- ⏳ Pod install required (run locally on macOS: `cd mobile/ios && pod install`)

---

## Additional Firebase Setup Required

### APNs Configuration (Task #4)

Phone authentication on iOS requires Apple Push Notification service (APNs) for silent push notifications during verification.

**What's needed:**
1. Apple Developer account enrollment
2. APNs authentication key (.p8 file)
3. Upload APNs key to Firebase Console

**Where to configure:**
- Firebase Console → Project Settings → Cloud Messaging tab
- Upload APNs auth key (Key ID, Team ID, .p8 file)

**Status:** ⏳ Pending (Task #4)

---

## Repository Structure

```
ATT/
├── backend/
│   ├── credentials/
│   │   ├── README.md                        # ✅ Tracked
│   │   └── firebase-service-account.json    # ❌ Gitignored (sensitive)
│   └── .env.example                         # ✅ Tracked (template)
│
├── mobile/
│   └── ios/
│       └── GoogleService-Info.plist         # ⚠️ Placeholder (replace with actual)
│
└── docs/
    └── firebase-setup.md                    # ✅ This file
```

---

## Environment Variables

All Firebase-related environment variables are documented in `backend/.env.example`:

```bash
# Firebase Configuration
FIREBASE_PROJECT_ID=att-voice-messaging-793d8
FIREBASE_SERVICE_ACCOUNT_PATH=./credentials/firebase-service-account.json
```

**Setup Instructions:**
1. Copy `backend/.env.example` to `backend/.env`
2. Values are already correct for Firebase
3. Update other variables (MongoDB, AWS, etc.) as you complete Tasks #2-#4

---

## Testing Checklist

Once backend and iOS development begins (Phase 2-5):

### Backend Testing (Task #11)
- [ ] Initialize Firebase Admin SDK with service account
- [ ] Verify Firebase ID tokens successfully
- [ ] Test token validation endpoint

### iOS Testing (Task #40)
- [ ] Phone number entry and SMS sending
- [ ] Verification code validation
- [ ] Test numbers work in simulator (no actual SMS)
- [ ] Real phone numbers work on physical device
- [ ] Firebase ID token exchange with backend

---

## Useful Links

- **Firebase Console:** https://console.firebase.google.com/project/att-voice-messaging-793d8
- **Firebase iOS Phone Auth Docs:** https://firebase.google.com/docs/auth/ios/phone-auth
- **Firebase Admin SDK Docs:** https://firebase.google.com/docs/admin/setup
- **APNs Setup Guide:** https://firebase.google.com/docs/cloud-messaging/ios/client#upload_your_apns_authentication_key

---

## Troubleshooting

### Common Issues

**Backend: "Error: Could not load service account"**
- Verify `firebase-service-account.json` exists in `backend/credentials/`
- Check `FIREBASE_SERVICE_ACCOUNT_PATH` in `.env`
- Ensure file is valid JSON

**iOS: "GoogleService-Info.plist not found"**
- Verify file exists in `ios/Resources/`
- Ensure it's added to Xcode project target
- Check file is named exactly `GoogleService-Info.plist`

**Phone Auth: "APNs device token not set"**
- This is expected until APNs is configured (Task #4)
- Test numbers will still work for development

---

## Cost Estimates

**Phone Authentication:**
- First 10,000 verifications/month: FREE
- Additional verifications: ~$0.06/verification
- Test phone numbers: Always FREE

**Firebase Hosting/Database:**
- Not used in this MVP (using MongoDB + S3)

**Expected Monthly Cost (MVP):**
- Development: $0 (under free tier limits)
- Production (100-500 users): $0-$5/month

---

## Next Steps

- [x] Task #1: Create Firebase project with phone auth ✅
- [ ] Task #2: Setup MongoDB Atlas cluster
- [ ] Task #3: Create AWS account and S3 bucket
- [ ] Task #4: Setup Apple Developer account (required for APNs)
- [ ] Task #5: Local development environment setup
- [ ] Task #11: Setup Firebase Admin SDK in backend
- [ ] Task #35: Add Firebase SDK to iOS project
- [ ] Task #40: Implement FirebaseAuthService in iOS

---

**Document Version:** 1.0
**Last Updated:** 2025-11-13
**Maintained By:** Kyle Chu
