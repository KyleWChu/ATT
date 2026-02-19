# ATT Backend — API Reference

**Base URL (dev):** `http://localhost:3000`
**Auth:** All endpoints except `POST /auth` and `GET /health` require `Authorization: Bearer <jwt>`
**Errors:** All errors return `{ error: string, message: string }`

---

## Authentication

### `POST /auth`
Exchange a Firebase ID token for an app JWT.

**No auth required.**

**Request**
```json
{ "firebaseToken": "firebase-id-token" }
```

**Response `200`**
```json
{
  "token": "app-jwt-7-day-expiry",
  "user": {
    "userID": "uuid",
    "phoneNumber": "+1234567890",
    "lastLoginAt": "2026-02-18T..."
  },
  "joinedGroups": ["group-uuid"]  // only present for new users with pending invites
}
```

**Notes**
- Verifies Firebase token via Firebase Admin SDK
- Creates new user if first login, updates `lastLoginAt` if returning
- On new user creation: auto-joins any groups they were invited to via `pendingInvites`
- Dev bypass: accepts `"test-user-1"` / `"test-user-2"` / `"test-user-3"` as tokens when `NODE_ENV=development`

**Errors:** `400` missing token · `401` invalid Firebase token · `500` DB error

---

## Groups

### `POST /groups`
Create a new group.

**Request**
```json
{
  "name": "My Group",
  "memberPhoneNumbers": ["+1234567890", "+0987654321"]
}
```

**Response `201`**
```json
{
  "groupID": "uuid",
  "name": "My Group",
  "createdBy": "user-uuid",
  "members": [
    { "userID": "uuid", "phoneNumber": "+1234567890", "joinedAt": "2026-02-18T..." }
  ],
  "pendingInvites": [
    { "phoneNumber": "+1111111111", "invitedBy": "user-uuid", "createdAt": "2026-02-18T..." }
  ],
  "createdAt": "2026-02-18T...",
  "updatedAt": "2026-02-18T..."
}
```

**Notes**
- Creator is automatically added to members even if not in `memberPhoneNumbers`
- Unregistered numbers → creates `PendingInvite` (7-day expiry); they auto-join on first login
- Max 50 members · Group name max 100 chars

**Errors:** `400` validation · `500` DB error

---

### `GET /groups`
List all groups the authenticated user is a member of.

**Response `200`**
```json
{
  "groups": [
    {
      "groupID": "uuid",
      "name": "My Group",
      "createdBy": "user-uuid",
      "members": [{ "userID": "uuid", "phoneNumber": "+1234567890" }],
      "pendingInvites": [],
      "unheardCount": 3,
      "createdAt": "2026-02-18T...",
      "updatedAt": "2026-02-18T..."
    }
  ]
}
```

**Notes**
- Sorted newest first
- `unheardCount` = messages not in `playedBy` for this user, not sent by this user, not expired

---

### `GET /groups/:id`
Get a single group by ID.

**Response `200`** — same shape as a single group object from `GET /groups` (without `unheardCount`)

**Notes**
- Returns `404` if group doesn't exist **or** user is not a member (privacy-first)

---

### `PUT /groups/:id/members`
Add members to an existing group.

**Request**
```json
{ "phoneNumbers": ["+1234567890"] }
```

**Response `200`** — full updated group object with all members and pending invites

**Notes**
- Only existing group members can add new members
- Unregistered numbers become `PendingInvite`s
- Idempotent — adding an existing member is a no-op

---

### `DELETE /groups/:id/members/:userId`
Remove a member from a group.

**Response `200`**
```json
{ "message": "Member removed successfully", "userId": "uuid" }
// OR if last member:
{ "message": "Group deleted (last member removed)", "groupId": "uuid" }
```

**Notes**
- Any member can remove any member (including themselves — self-removal to leave)
- No admin role — all members are equal
- Removing the last member deletes the group entirely

---

## Messages

### `POST /messages/upload` — Step 1 of 3
Request a presigned S3 PUT URL to upload audio.

**Request**
```json
{ "groupID": "uuid" }
```

**Response `200`**
```json
{
  "uploadUrl": "https://s3.amazonaws.com/att-voice-messages-dev/audio/group-uuid/msg-uuid.m4a?X-Amz-...",
  "messageID": "uuid",
  "expiresIn": 900
}
```

**Notes**
- `messageID` is server-generated — client cannot tamper with the S3 key structure
- Presigned URL expires in 15 minutes
- Client uploads directly to S3 with `PUT {uploadUrl}`, `Content-Type: audio/mp4`

---

### `POST /messages` — Step 3 of 3
Create the message record after audio has been uploaded to S3.

**Request**
```json
{
  "groupID": "uuid",
  "messageID": "uuid-from-upload-step",
  "duration": 45,
  "transcript": null
}
```

**Response `201`**
```json
{
  "message": {
    "messageID": "uuid",
    "groupID": "uuid",
    "senderID": "uuid",
    "senderPhoneNumber": "+1234567890",
    "duration": 45,
    "timestamp": "2026-02-18T...",
    "expiresAt": "2026-02-20T...",
    "playedBy": []
  },
  "audioUrl": "https://s3-presigned-get-url..."
}
```

**Notes**
- Backend reconstructs S3 key from `groupID + messageID` (client never sends the key)
- **Verifies audio file exists in S3** before creating the DB record
- Sets `expiresAt = timestamp + 48h` automatically
- Sends push notifications to all group members (async, non-blocking)
- `duration` must be 1–300 seconds

**Errors:** `404 AudioNotFound` if S3 file doesn't exist

---

### `GET /groups/:groupId/messages`
List all messages in a group (chat history view).

**Response `200`**
```json
{
  "messages": [
    {
      "messageID": "uuid",
      "senderID": "uuid",
      "senderPhoneNumber": "+1234567890",
      "duration": 45,
      "timestamp": "2026-02-18T...",
      "expiresAt": "2026-02-20T...",
      "playedBy": ["user-uuid-1"],
      "audioUrl": "https://s3-presigned-get-url...",
      "transcript": null
    }
  ]
}
```

**Notes**
- Sorted newest first (chat convention)
- Excludes expired messages (`expiresAt < now`)
- Presigned GET URLs expire after 60 minutes

---

### `GET /groups/:groupId/unheard`
Get unheard messages for the Play All feature.

**Response `200`** — same shape as `GET /groups/:groupId/messages`

**Notes**
- Sorted **oldest first** (sequential playback order)
- Filters: `playedBy` does not include current user + `senderID` is not current user + not expired
- This is the queue loaded when user taps "Play All"

---

### `PUT /messages/:id/played`
Mark a message as played by the current user.

**Response `200`**
```json
{ "success": true }
```

**Notes**
- Uses MongoDB `$addToSet` — idempotent, safe to call multiple times
- Called automatically by the mobile app as each track completes in Play All

---

### `GET /messages/:messageID/audio`
Stream audio directly from S3 through the backend.

**Response `200` / `206`**
- `Content-Type: audio/mp4`
- `Accept-Ranges: bytes`
- Body: audio stream

**Notes**
- Supports HTTP Range requests for seeking (`206 Partial Content`)
- Streams directly from S3 — no buffering in backend memory
- Cleans up S3 stream if client disconnects (prevents memory leak)
- Used as a fallback for iOS compatibility when presigned URLs have issues

---

## Users

### `POST /users/check-phones`
Check which phone numbers are registered in the app.

**Request**
```json
{ "phoneNumbers": ["+1234567890", "+0987654321"] }
```

**Response `200`**
```json
{
  "registered": [
    { "userID": "uuid", "phoneNumber": "+1234567890" }
  ],
  "unregistered": ["+0987654321"]
}
```

**Notes**
- Used by the mobile app when selecting contacts to add to a group
- Max 50 phone numbers per request

---

## Notifications

### `POST /notifications/register`
Register a device token for push notifications.

**Request**
```json
{
  "deviceToken": "fcm-or-apns-token",
  "platform": "ios"
}
```

**Response `200`**
```json
{ "success": true, "message": "Device registered successfully" }
```

**Notes**
- Called automatically after login
- Deduplicates tokens — re-registering the same token updates `lastUsed`
- Max 5 tokens per user; oldest (by `lastUsed`) is evicted when limit is reached
- Invalid tokens are cleaned up automatically when FCM returns errors during notification delivery

---

## Health

### `GET /health`
Check server and MongoDB connection status.

**No auth required.**

**Response `200`** (healthy)
```json
{
  "status": "ok",
  "timestamp": "2026-02-18T...",
  "uptime": 1234.5,
  "services": {
    "server": "ok",
    "mongodb": { "status": "connected" }
  }
}
```

**Response `200`** (degraded — MongoDB down)
```json
{
  "status": "degraded",
  "services": {
    "server": "ok",
    "mongodb": { "status": "disconnected", "error": "Not connected to database" }
  }
}
```

---

## Error Reference

| Code | `error` field | Meaning |
|------|--------------|---------|
| `400` | `BadRequest` | Validation failed — check `message` for details |
| `401` | `Unauthorized` | Missing or invalid JWT |
| `404` | `NotFound` | Resource not found **or** user not authorized (privacy-first) |
| `404` | `AudioNotFound` | Audio file missing from S3 (Step 3 only) |
| `500` | `InternalServerError` | Unexpected server error |

**Privacy-first 404:** Unauthorized access returns `404` (not `403`) so callers cannot determine whether a group or message exists.
