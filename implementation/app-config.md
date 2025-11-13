# App Configuration

**Created by:** Task #4 - Document app identity
**Session:** claude/task-planning-session-01Qbxuesxodfod3hrGBLCdvc
**Date:** 2025-11-13

---

## App Identity

### App Name
**"After the Tone"**

### Bundle Identifier
**`com.kylewchu.afterthetone`**

**Convention:** `com.<github-username>.<app-name-lowercase-no-spaces>`

---

## Platform Details

### iOS
- **Platform:** React Native (bare/ejected from Expo)
- **Minimum iOS Version:** iOS 13+ (React Native default)
- **Language:** TypeScript
- **UI Framework:** React Native

### Android (Post-MVP)
- **Bundle ID:** Same as iOS (`com.kylewchu.afterthetone`)
- **React Native:** Same codebase as iOS
- **Status:** Not in MVP, can be added later with minimal effort

---

## Apple Developer Account

### Status
**NOT ENROLLED YET** - Payment intentionally delayed

### Enrollment Plan
- **Cost:** $99/year
- **When to enroll:** **Day 6-7** (right before implementing push notifications)
- **Required for:**
  - APNs (Apple Push Notification service)
  - TestFlight beta testing
  - App Store submission
  - Long-term device testing (beyond 7 days)

### What You Can Do WITHOUT Paying $99
✅ Build and run app in Xcode
✅ Test on iOS Simulator (unlimited, free)
✅ Test on physical iPhone (with 7-day limit)
✅ Develop entire app (all features except push notifications)
✅ Use Firebase authentication
✅ Call backend APIs
✅ Test audio recording and playback

### What Requires $99 Payment
❌ Push notifications (APNs) - **Needed for Phase 3, Task #26**
❌ TestFlight distribution
❌ App Store submission
❌ Device testing beyond 7 days without re-installing

### APNs Credentials (Generate After Enrollment)
When you enroll in the Apple Developer Program on Day 6-7, you'll need to generate:
1. **APNs Auth Key** (.p8 file)
2. **Key ID** (10-character string)
3. **Team ID** (10-character string)

These will be used in the backend APNs service (Task #26).

---

## Firebase Configuration

### Project Name
**ATT** (or your Firebase project name)

### iOS App Configuration
- **Bundle ID:** `com.kylewchu.afterthetone` (must match above)
- **GoogleService-Info.plist:** Download from Firebase Console
- **Location:** `mobile/ios/` (after ejecting from Expo)

### Firebase Services Enabled
- ✅ **Authentication** - Phone number provider
- ✅ **Admin SDK** (backend) - For token verification

---

## Environment-Specific Configuration

### Development
```typescript
// app.json (Expo config)
{
  "expo": {
    "name": "After the Tone",
    "slug": "after-the-tone",
    "ios": {
      "bundleIdentifier": "com.kylewchu.afterthetone",
      "supportsTablet": false
    },
    "android": {
      "package": "com.kylewchu.afterthetone"
    }
  }
}
```

### Production
- Same bundle ID
- Production Firebase config
- Production backend URL: TBD (will be set after AWS deployment)

---

## Deep Linking

### URL Scheme
**`afterthetone://`**

**Usage:**
- Push notification tap → Navigate to specific group
- Future: Share group invites

**Configuration:**
```json
// app.json
{
  "expo": {
    "scheme": "afterthetone"
  }
}
```

---

## Assets

### App Icon
- **Status:** To be created (Task #63)
- **Format:** PNG, 1024x1024px
- **Location:** `mobile/assets/icon.png`

### Splash Screen
- **Status:** To be created (Task #63)
- **Format:** PNG, 1284x2778px (iPhone 13 Pro Max)
- **Location:** `mobile/assets/splash.png`

---

## Notes

- Bundle ID cannot be changed after App Store submission
- Firebase iOS app must use same bundle ID
- APNs certificates are tied to bundle ID
- Keep this document updated as configuration changes

---

**Last Updated:** 2025-11-13
