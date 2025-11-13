# iOS Resources

This directory contains iOS app resources including Firebase configuration.

## Required Files

### GoogleService-Info.plist
**Purpose:** Firebase configuration for the iOS app (Authentication, Analytics, etc.)

**How to obtain:**
1. Go to Firebase Console: https://console.firebase.google.com/
2. Select your project: `att-voice-messaging`
3. Go to Project Settings (gear icon) → General tab
4. Scroll down to "Your apps" section
5. Find the iOS app (bundle ID: `com.kylechu.att`)
6. Click "GoogleService-Info.plist" to download
7. Place it in this directory: `ios/Resources/GoogleService-Info.plist`

**Current project:** `att-voice-messaging-793d8`
**Bundle ID:** `com.kylechu.att`

## Security Notes

- This file is listed in `.gitignore` and will NOT be tracked by git
- While less sensitive than the backend service account, it should still not be committed
- Contains API keys and configuration specific to your Firebase project
- If you need to regenerate it, download a fresh copy from Firebase Console

## Usage in Xcode

When you create the Xcode project (Task #34), you'll need to:
1. Add this file to your Xcode project
2. Ensure it's included in the app target
3. The file must be named exactly `GoogleService-Info.plist`
