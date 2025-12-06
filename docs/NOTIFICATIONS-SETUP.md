# Push Notifications Setup & Testing Guide

**Last Updated:** 2025-12-06
**Status:** ✅ Device registration working, ready for notification testing

---

## Overview

This document tracks the setup, configuration, and testing of push notifications for the ATT (After the Tone) mobile app using Firebase Cloud Messaging (FCM).

---

## Architecture

### Components

1. **Firebase Cloud Messaging (FCM)** - Push notification delivery service
2. **Apple Push Notification service (APNs)** - iOS notification infrastructure
3. **Backend API** - Node.js/Express server that sends notifications
4. **Mobile App** - React Native app that receives notifications

### Flow

```
Backend → Firebase Admin SDK → FCM → APNs → iOS Device → React Native App
```

---

## Configuration

### Firebase Console

**Project:** att-voice-messaging-793d8
**Firebase Console:** https://console.firebase.google.com

#### APNs Authentication Keys

**Location:** Project Settings → Cloud Messaging → Apple app configuration

| Type | Key ID | Team ID | Status |
|------|--------|---------|--------|
| Development | 873R53559H | T5ADL2SA9K | ✅ Active |
| Production | 873R53559H | T5ADL2SA9K | ✅ Active |

#### iOS App Configuration

- **Bundle ID:** `com.kylechu.att`
- **App ID:** `1:135420294860:ios:f8cc29ffe326a0f504b469`
- **Team ID:** `T5ADL2SA9K`

#### Authorized Domains

- `localhost`
- `att-voice-messaging-793d8.firebaseapp.com`
- `att-voice-messaging-793d8.web.app`

---

## iOS Configuration

### Xcode Project Settings

**Target:** AftertheTone
**Bundle Identifier:** `com.kylechu.att`
**Team:** Kyle Chu (T5ADL2SA9K)

### Capabilities

**Signing & Capabilities tab:**
- ✅ Push Notifications
- ✅ Background Modes
  - ✅ Audio, AirPlay, and Picture in Picture
  - ✅ Remote notifications

### Entitlements

**File:** `/mobile/ios/AftertheTone/AftertheTone.entitlements`

```xml
<key>aps-environment</key>
<string>development</string>
```

### Info.plist Settings

**File:** `/mobile/ios/AftertheTone/Info.plist`

```xml
<!-- Background modes for audio playback and remote notifications -->
<key>UIBackgroundModes</key>
<array>
  <string>audio</string>
  <string>remote-notification</string>
</array>

<!-- Firebase App Delegate Proxy disabled (we handle APNs manually) -->
<key>FirebaseAppDelegateProxyEnabled</key>
<false/>
```

### AppDelegate.swift Implementation

**Key Changes Made:**

1. **Imports:**
   ```swift
   import Firebase
   import FirebaseAuth
   import FirebaseMessaging
   ```

2. **Firebase Initialization (didFinishLaunchingWithOptions):**
   ```swift
   FirebaseApp.configure()
   application.registerForRemoteNotifications()
   ```

3. **APNs Token Handling:**
   ```swift
   // Set token for BOTH Firebase Auth and Firebase Messaging
   Auth.auth().setAPNSToken(deviceToken, type: .unknown)
   Messaging.messaging().apnsToken = deviceToken
   ```

4. **Remote Notification Handling:**
   - Forwards to Firebase Auth for phone authentication
   - Handles background notifications for FCM

---

## Podfile Configuration

**Firebase Messaging Build Fix:**

```ruby
post_install do |installer|
  installer.pods_project.targets.each do |target|
    target.build_configurations.each do |config|
      if target.name.start_with?('RNFB')
        config.build_settings['CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES'] = 'YES'
        # Disable modules for RNFBMessaging to fix import errors
        if target.name == 'RNFBMessaging'
          config.build_settings['CLANG_ENABLE_MODULES'] = 'NO'
          config.build_settings['DEFINES_MODULE'] = 'NO'
        end
      end
    end
  end
end
```

**Reason:** React Native Firebase Messaging v23.5.0 has compatibility issues with `use_frameworks! :linkage => :static`

---

## Mobile App Implementation

### Notification Service

**File:** `/mobile/src/services/notifications.ts`

**Key Features:**
- Permission request (iOS system dialog)
- Device token retrieval with retry logic (waits for APNs registration)
- Backend registration via `POST /notifications/register`
- Token refresh listener
- Foreground/background notification handlers
- Deep linking support

**Critical Fix - APNs Token Timing:**
```typescript
// Wait for APNs registration before getting FCM token
if (Platform.OS === 'ios') {
  await messaging().registerDeviceForRemoteMessages();
  await new Promise(resolve => setTimeout(resolve, 1000));
}

// Retry up to 3 times if APNs token not ready
while (!token && attempts < maxAttempts) {
  // ...retry logic with 2-second delays
}
```

### Integration Point

**File:** `/mobile/src/screens/auth/PhoneVerificationScreen.tsx`

After successful authentication:
```typescript
const hasPermission = await notificationService.requestPermission();
if (hasPermission) {
  await notificationService.registerDeviceWithBackend();
}
```

---

## Backend Implementation

### API Endpoint

**POST /notifications/register**

**Request:**
```json
{
  "deviceToken": "e1g-nczbVUBqt1XJReAMOu:APA91b...",
  "platform": "ios"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Device registered successfully"
}
```

### Database Schema

**Collection:** `users`

```javascript
{
  "userID": "aab7accb-ddb1-4991-b23d-267e6a20b6a3",
  "phoneNumber": "+11234567890",
  "deviceTokens": [
    {
      "token": "e1g-nczbVUBqt1XJReAMOu:APA91bH9Dfu...",
      "platform": "ios",
      "registeredAt": "2025-12-06T14:39:56.024Z",
      "lastUsed": "2025-12-06T14:39:56.024Z"
    }
  ]
}
```

### Firebase Admin SDK

**Initialization:**
```typescript
import admin from 'firebase-admin';

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});
```

**Sending Notifications:**
```typescript
await admin.messaging().send({
  token: deviceToken,
  notification: {
    title: 'New Voice Message',
    body: `${senderPhone} sent you a message in ${groupName}`,
  },
  data: {
    type: 'new_message',
    groupId: message.groupID,
    messageId: message.messageID,
  },
  apns: {
    payload: {
      aps: {
        sound: 'default',
      },
    },
  },
});
```

---

## Testing

### Test Setup

**Test Phone Numbers (Firebase Console):**

| Phone Number | Verification Code | Purpose |
|--------------|-------------------|---------|
| +1 555 123 4567 | 123456 | Bypass APNs rate limiting |

**Location:** Firebase Console → Authentication → Sign-in method → Phone → Phone numbers for testing

### Verified Test Results

#### ✅ Device Registration (2025-12-06)

**Test User:**
- Phone: `+11234567890`
- UserID: `aab7accb-ddb1-4991-b23d-267e6a20b6a3`
- Device Token: `e1g-nczbVUBqt1XJReAMOu:APA91bH9DfuZ66SjIz6oI980FKs0nl826hH9lzoZiKHgfx32PXtpOT-jR2ETvmadZ8x-gpVXuuDkpwQ8Y_2Oo2tyMvFYxU1Z8aziVsvSeTt_0Rmzi-nK9xQ`
- Platform: `ios`
- Registered: `2025-12-06T14:39:56.024Z`

**Console Logs:**
```
✅ [AppDelegate] didRegisterForRemoteNotificationsWithDeviceToken called
✅ [AppDelegate] Device token length: 32 bytes
✅ [AppDelegate] APNs token set in Firebase Auth
✅ [AppDelegate] APNs token set in Firebase Messaging
[Notifications] Registering device for remote messages...
[Notifications] Device registered for remote messages
[Notifications] Waiting for APNs registration to complete...
[Notifications] Attempting to get FCM token (attempt 1/3)...
[Notifications] FCM token obtained: e1g-nczbVUBqt1XJ...
[Notifications] Device token registered with backend successfully
```

**Status:** ✅ **SUCCESS** - Device token registered in MongoDB

---

## Next Testing Steps

### 1. Test Firebase Console Test Message

**Steps:**
1. Go to Firebase Console → Engage → Messaging
2. Click "New campaign" → "Firebase Notification messages"
3. Fill in notification title and text
4. Click "Send test message" (right side)
5. Add FCM registration token (remove any spaces!)
6. Click "Test"

**Expected Result:**
- Notification appears on iPhone
- App handles notification correctly

**Actual Result (2025-12-06):**
- ✅ Notification banner appeared on locked iPhone
- ✅ Firebase successfully delivered to device

**Status:** ✅ **SUCCESS**

**Important Note:** Token must not contain any spaces. MongoDB token display may add line breaks - copy carefully!

---

### 2. Test Backend Notification Sending

**Steps:**
1. Create a test group with the registered user
2. Have another user send a voice message to that group
3. Backend should trigger notification via Firebase Admin SDK

**Expected Result:**
- User receives push notification
- Tapping notification opens app to group chat
- Deep linking works correctly

**Status:** ⬜ NOT TESTED YET

---

### 3. Test Notification Scenarios

| Scenario | Status | Notes |
|----------|--------|-------|
| App in foreground | ⬜ | Should show in-app alert |
| App in background | ⬜ | Should show banner, tap opens app |
| App killed/quit | ⬜ | Should show banner, tap opens app |
| Multiple messages | ⬜ | Should batch or show separately |
| Token refresh | ⬜ | Verify new token registers |
| Permission denied | ⬜ | Handle gracefully, no crash |
| Device offline | ⬜ | Notification queued by FCM |

---

## Troubleshooting

### Common Issues & Solutions

#### "No APNS token specified before fetching FCM Token"

**Cause:** Firebase Messaging tries to get FCM token before APNs registration completes

**Solution:** ✅ Fixed by:
1. Adding `Messaging.messaging().apnsToken = deviceToken` in AppDelegate
2. Adding retry logic with delays in `getDeviceToken()`

---

#### "auth/too-many-requests" Error

**Cause:** Too many failed phone authentication attempts

**Solution:** Use Firebase test phone numbers or wait 1-2 hours

---

#### "Build failed" with RNFBMessaging errors

**Cause:** React Native Firebase Messaging module import conflicts with `use_frameworks!`

**Solution:** ✅ Fixed in Podfile by disabling modules for RNFBMessaging target

---

#### Empty deviceTokens array in MongoDB

**Cause:**
1. APNs token not set in Firebase Messaging
2. Timing issue with token retrieval
3. Permission denied

**Solution:** ✅ Fixed - see verified test results above

---

## Known Limitations

1. **Simulator:** Push notifications don't work on iOS Simulator - **must use physical device**
2. **Rate Limiting:** Firebase Phone Auth has rate limits - use test numbers for development
3. **APNs Certificates:** Must be valid and match Bundle ID exactly
4. **Token Expiration:** FCM tokens can expire, app handles refresh via listener

---

## References

### Documentation

- [React Native Firebase Messaging](https://rnfirebase.io/messaging/usage)
- [Firebase Cloud Messaging iOS Setup](https://firebase.google.com/docs/cloud-messaging/ios/client)
- [Apple Push Notification Service](https://developer.apple.com/documentation/usernotifications)
- [Firebase Admin SDK - Send Messages](https://firebase.google.com/docs/cloud-messaging/send-message)

### File Locations

| Component | File Path |
|-----------|-----------|
| Notification Service | `/mobile/src/services/notifications.ts` |
| AppDelegate | `/mobile/ios/AftertheTone/AppDelegate.swift` |
| Entitlements | `/mobile/ios/AftertheTone/AftertheTone.entitlements` |
| Info.plist | `/mobile/ios/AftertheTone/Info.plist` |
| Podfile | `/mobile/ios/Podfile` |
| Backend Route | `/backend/src/routes/notifications.ts` |
| Firebase Service | `/backend/src/services/firebase.ts` |

---

## Update Log

| Date | Change | Author |
|------|--------|--------|
| 2025-12-06 | Initial setup, device registration working | Claude |
| 2025-12-06 | Fixed APNs token timing issue | Claude |
| 2025-12-06 | Fixed RNFBMessaging build errors | Claude |
| 2025-12-06 | Verified device token registration in MongoDB | Claude |
| 2025-12-06 | Firebase Console test message successful | Claude |

---

**Next Update:** After testing backend notification sending (real message flow)
