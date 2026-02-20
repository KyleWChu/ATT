# Push Notifications - Minor Improvements

**Last Updated:** 2025-12-07
**Status:** Non-blocking recommendations for future enhancements

---

## Overview

This document outlines non-critical improvements for the push notifications implementation. These items were identified during code review but are not blocking the initial release. They should be addressed in future iterations to improve robustness, maintainability, and user experience.

---

## Should Fix Soon

### 1. Add Rate Limiting to /notifications/register

**Current State:** The device registration endpoint has no rate limiting, allowing unlimited registration attempts.

**Why It Matters:** A malicious client could spam this endpoint to:
- Fill the database with device tokens
- Cause excessive MongoDB writes
- Trigger the token limit enforcement repeatedly

**Recommendation:** Implement rate limiting middleware (e.g., 10 requests per minute per user) on the `POST /notifications/register` endpoint.

**Priority:** Medium - Protects against abuse but unlikely in MVP phase.

---

### 2. Add MongoDB Index for deviceTokens.token

**Current State:** The invalid token cleanup query `{ 'deviceTokens.token': { $in: invalidTokens } }` may perform poorly without an index.

**Why It Matters:** As the user base grows, token cleanup queries could slow down significantly, affecting notification delivery performance.

**Recommendation:** Add the following index to the User schema:
```typescript
UserSchema.index({ 'deviceTokens.token': 1 });
```

**Priority:** Medium - Important for scalability but not critical at current user count.

---

### 3. Extract Duplicate FCM Message Construction Logic

**Current State:** The FCM message payload construction logic is duplicated in:
- `sendPushNotification()` (single device)
- `sendPushNotificationToMultipleDevices()` (multicast)

**Why It Matters:** Code duplication makes maintenance harder and increases the risk of inconsistencies when updating notification formats.

**Recommendation:** Extract the message construction into a shared helper function:
```typescript
function buildFCMMessage(
  deviceToken: string | string[],
  payload: PushNotificationPayload
): Message | MulticastMessage {
  // Shared logic here
}
```

**Priority:** Low - Improves code quality but doesn't affect functionality.

---

### 4. Add Integration Tests for Notification Endpoints

**Current State:** No automated tests for the new notification functionality.

**Why It Matters:** According to the project's testing philosophy, critical user-facing paths should be tested. Notifications are a core feature that users would immediately notice if broken.

**Recommendation:** Add integration tests for:
- Device token registration (POST /notifications/register)
- Token deduplication
- Token limit enforcement
- Notification sending when messages are created (mock FCM)

**Priority:** Medium - Important for preventing regressions in core functionality.

---

### 5. Fix Single-Token Failure Being Marked as Invalid

**Current State:** In `sendPushNotification()`, any failure marks the token as invalid, even if the failure is transient (network error, FCM service down).

**Why It Matters:** Legitimate device tokens could be incorrectly removed from the database due to temporary issues, preventing users from receiving notifications.

**Recommendation:** Only mark tokens as invalid for specific FCM error codes:
- `messaging/invalid-registration-token`
- `messaging/registration-token-not-registered`

For other errors, log the failure but don't remove the token.

**Priority:** Medium - Affects user experience if transient errors occur.

---

## Nice to Have

### 1. Increase MAX_TOKENS_PER_USER or Make Configurable

**Current State:** Hardcoded limit of 5 tokens per user.

**Why It Matters:** This limit might be too restrictive for:
- Developers testing on multiple devices
- Users with multiple phones/tablets
- Frequent app reinstalls during beta testing

**Recommendation:** Either increase to 10 tokens or make it configurable via environment variable:
```typescript
const MAX_TOKENS_PER_USER = parseInt(process.env.MAX_DEVICE_TOKENS || '10', 10);
```

**Priority:** Low - Current limit is reasonable for MVP.

---

### 2. Create Structured Logging Utility for Mobile

**Current State:** Mobile app uses `console.log` while backend uses structured logging with timestamps and severity indicators.

**Why It Matters:** Inconsistent logging makes debugging harder when issues span mobile and backend.

**Recommendation:** Create a shared logging utility for the mobile app that matches the backend's format:
```typescript
// mobile/src/utils/logger.ts
export const logger = {
  info: (message: string, data?: any) => console.log(`ℹ️ [${timestamp()}] ${message}`, data),
  error: (message: string, data?: any) => console.error(`❌ [${timestamp()}] ${message}`, data),
  // ...
};
```

**Priority:** Low - Improves developer experience but doesn't affect functionality.

---

### 3. Add Troubleshooting Documentation

**Current State:** NOTIFICATIONS-SETUP.md has comprehensive setup instructions but no troubleshooting section.

**Why It Matters:** Common issues (APNs registration failures, token not generating, notifications not appearing) require debugging steps that aren't documented.

**Recommendation:** Add a "Troubleshooting" section to NOTIFICATIONS-SETUP.md covering:
- APNs registration failures on iOS
- FCM token not generating (timing issues)
- Notifications not appearing (permissions, payload issues)
- Invalid token cleanup not working

**Priority:** Low - Can be added as issues are encountered in production.

---

### 4. Validate FCM Payload Size Before Sending

**Current State:** No validation that the notification payload stays under FCM's 4KB limit.

**Why It Matters:** Long group names or other dynamic content could cause payloads to exceed the limit, resulting in silent notification failures.

**Recommendation:** Add payload size validation before sending:
```typescript
const payloadSize = JSON.stringify(message).length;
if (payloadSize > 4096) {
  console.warn('Payload exceeds 4KB limit, truncating group name');
  // Truncate groupName or other fields
}
```

**Priority:** Low - Unlikely with current payload structure, but good safety check.

---

## Implementation Notes

- These improvements are **non-blocking** for the initial release
- They should be prioritized based on user feedback and production metrics
- Consider creating GitHub issues for "Should Fix Soon" items to track progress
- "Nice to Have" items can be implemented opportunistically when working on related features
