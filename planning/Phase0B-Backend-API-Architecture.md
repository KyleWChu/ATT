# Phase 0B: Backend API Architecture Planning

**Status:** 🚧 IN PROGRESS

**Goal:** Build the absolute bare bones MVP backend - users, groups, voice messages, and Play All. Nothing more.

**See:** [MVP-Bare-Bones-Definition.md](./MVP-Bare-Bones-Definition.md) for what we're actually building.

---

## Overview

Voice messaging app backend - **MVP focus: users can send voice messages to groups and play them all chronologically.**

**MVP Tech Stack (Simplified):**
- Node.js + Express (single monolith)
- MongoDB Atlas (managed, zero ops)
- AWS S3 (for audio files)
- APNs (push notifications)

**Post-MVP (Not Now):**
- ~~AWS SQS~~ - Not needed for MVP
- ~~OpenAI Whisper API~~ - Transcription is post-MVP
- ~~Redis~~ - No caching layer for MVP
- ~~Microservices~~ - Monolith only

---

## Architecture Decisions (Decided for MVP)

### 1. Deployment Strategy

**Decision: ✅ Monolithic Express app on single ECS Fargate task**

**What this means:**
- One Express.js application containing all backend logic
- Single ECS Fargate task (no auto-scaling yet)
- Single region: us-east-1
- Manual deployments for MVP
- All endpoints (auth, groups, messages, notifications) in one codebase

**Why monolith for MVP:**
- **Faster development**: No inter-service communication overhead
- **Simpler deployment**: One Docker image, one container
- **Easier debugging**: All logs in one place, full stack traces
- **No network overhead**: Function calls are in-memory, not HTTP
- **Perfect for 2-3 week timeline**: Microservices add 1-2 weeks of setup

**Future consideration:**
- Can split into microservices post-MVP if scaling demands it
- Example: Extract transcription service later when that feature is added
- Monoliths can be refactored into microservices, but not the reverse

---

### 2. Database Choice

**Decision: ✅ MongoDB Atlas (managed)**

**What this means:**
- MongoDB's official cloud hosting service
- Free tier: 512MB storage (plenty for MVP)
- Automatic backups, updates, security patches
- 5-minute setup with connection string

**Why MongoDB Atlas:**
- **Data model fit**: Your data is naturally document-shaped with nested arrays and objects
  - Users have arrays of deviceTokens
  - Groups have arrays of members
  - Messages have nested transcript objects and playedBy arrays
- **Flexible schema**: Add fields as you iterate without migrations
- **Simple queries**: No joins needed for nested data (e.g., "find groups where user is member")
- **Zero ops overhead**: Managed service means no server maintenance
- **Free for MVP**: $0 cost until you scale past free tier
- **Fast to ship**: Connection string → start coding

**Why not DocumentDB:**
- Not fully MongoDB compatible (will waste time debugging)
- Minimum ~$200/month (vs free)
- More complex AWS setup (VPC, subnets, security groups)
- "AWS-native" benefit not worth the cost/complexity for MVP

**Why not PostgreSQL:**
- Rigid schema requires migrations for every change
- Your nested data (arrays, objects) requires 6+ tables instead of 3 documents
- Complex joins for simple queries
- Slows down iteration speed

---

### 3. Caching Layer

**Decision: ✅ No Redis for MVP**

**Why skip Redis:**
- **JWT handles auth**: Stateless authentication, no session storage needed
- **No performance problem yet**: MongoDB is fast enough for MVP scale
- **No rate limiting needed yet**: Small user base, can add API Gateway rate limiting later if needed
- **No temp storage needed**: Firebase handles verification codes, S3 handles file uploads
- **Simpler infrastructure**: Fewer services to deploy, monitor, and debug
- **Faster to ship**: No Redis setup, configuration, or learning curve

**Future consideration:**
- Add Redis post-MVP if performance testing shows caching needs
- Useful for: API response caching, session invalidation, presence tracking ("who's online")
- Can be added without major architectural changes

---

## API Endpoints

### Authentication

**✅ DECISION: Using Firebase Authentication for phone verification**

#### POST /auth
**Purpose:** Authenticate user (register new users or login existing users)

**Request:**
```json
{
  "firebaseToken": "firebase-id-token"
}
```

**Response:**
```json
{
  "userID": "uuid",
  "token": "jwt-token",
  "user": {
    "phoneNumber": "+1234567890"
  }
}
```

**Flow:**
1. iOS app handles Firebase phone verification (fully managed)
2. Firebase returns ID token to client
3. Client sends Firebase token to our backend
4. Backend verifies Firebase token with Firebase Admin SDK
5. Backend extracts phoneNumber from verified token
6. Backend finds existing user OR creates new user (find-or-create pattern)
7. Backend issues our own JWT for API access

**Why single endpoint:**
- Firebase already verified the user's identity
- Backend doesn't need to know if it's "first time" or "returning"
- Simpler client code (one code path)
- Matches Firebase's recommended pattern

**Implementation note:**
```javascript
// Pseudo-code
const decodedToken = await admin.auth().verifyIdToken(firebaseToken);
const phoneNumber = decodedToken.phoneNumber;

// Find or create user
let user = await User.findOne({ phoneNumber });
if (!user) {
  user = await User.create({ userID: uuid(), phoneNumber });
}

// Issue JWT
const token = jwt.sign({ userID: user.userID }, SECRET);
return { token, user };
```

**MVP Simplifications:**
- No displayName on signup (can add later via profile update endpoint)
- phoneNumber returned in response (confirms registration)
- No separate register/login logic needed

---

### Groups

#### GET /groups
**Purpose:** Get all groups for current user

**Response:**
```json
{
  "groups": [
    {
      "groupID": "uuid",
      "name": "Family",
      "members": [
        {
          "userID": "uuid",
          "phoneNumber": "+1234567890"
        }
      ],
      "unreadCount": 5,
      "lastMessage": {
        "messageID": "uuid",
        "senderID": "uuid",
        "timestamp": "2025-01-15T10:30:00Z"
      }
    }
  ]
}
```

**MVP Decisions:**
- **No pagination**: Return all groups (users typically have <10 groups)
- **Include basic member details**: userID and phoneNumber for display
- **unreadCount calculation**: MongoDB query counts messages where current user NOT in `playedBy` array
  ```javascript
  const unreadCount = await Message.countDocuments({
    groupID: group.groupID,
    playedBy: { $ne: currentUserID }
  });
  ```

---

#### POST /groups
**Purpose:** Create new group

**Request:**
```json
{
  "name": "Family",
  "memberPhoneNumbers": ["+1234567890", "+0987654321"]
}
```

**Response:**
```json
{
  "groupID": "uuid",
  "name": "Family",
  "createdBy": "current-user-id",
  "members": [
    {
      "userID": "current-user-id",
      "phoneNumber": "+1234567890",
      "joinedAt": "2025-01-15T10:30:00Z"
    },
    {
      "userID": "uuid",
      "phoneNumber": "+0987654321",
      "joinedAt": "2025-01-15T10:30:00Z"
    }
  ],
  "createdAt": "2025-01-15T10:30:00Z"
}
```

**MVP Decisions:**
- **Registered users only**: All phone numbers must exist in database before adding to group
- **Max 10 members**: Group size limit of 10 for MVP
- **No admin role**: All members have equal permissions (can add/remove members, send messages)
- **Creator automatically added**: The user creating the group is automatically included as a member

**Validation:**
```javascript
// Check all phone numbers are registered
const users = await User.find({ phoneNumber: { $in: memberPhoneNumbers } });
if (users.length !== memberPhoneNumbers.length) {
  return 400 "All members must be registered users";
}

// Check group size
if (memberPhoneNumbers.length > 10) {
  return 400 "Maximum 10 members per group";
}
```

---

#### GET /groups/:id
**Purpose:** Get group details

**Response:**
```json
{
  "groupID": "uuid",
  "name": "Family",
  "createdBy": "user-id",
  "members": [
    {
      "userID": "uuid",
      "phoneNumber": "+1234567890",
      "joinedAt": "2025-01-15T10:30:00Z"
    }
  ],
  "createdAt": "2025-01-15T10:30:00Z"
}
```

**Authorization:** Must be a member of the group to view details.

---

#### POST /groups/:id/members
**Purpose:** Add member to group

**Request:**
```json
{
  "phoneNumber": "+1234567890"
}
```

**Response:**
```json
{
  "groupID": "uuid",
  "name": "Family",
  "members": [
    // Updated member list
  ]
}
```

**MVP Decisions:**
- **Any member can add**: No admin required, any group member can add new members
- **Registered users only**: Phone number must exist in database
- **Enforce 10 member limit**: Reject if group already has 10 members
- **Auto-add (no invites)**: User is immediately added to group, no invitation flow

**Validation:**
```javascript
// Check user is member of group
if (!group.members.includes(currentUserID)) {
  return 403 "Not a member of this group";
}

// Check phone number is registered
const user = await User.findOne({ phoneNumber });
if (!user) {
  return 404 "User not registered";
}

// Check group size limit
if (group.members.length >= 10) {
  return 400 "Group is full (max 10 members)";
}

// Check user not already in group
if (group.members.includes(user.userID)) {
  return 400 "User already in group";
}
```

---

#### DELETE /groups/:id/members/:userId
**Purpose:** Remove member from group

**Response:**
```json
{
  "groupID": "uuid",
  "name": "Family",
  "members": [
    // Updated member list
  ]
}
```

**MVP Decisions:**
- **Any member can remove any member**: No admin required
- **Can remove yourself**: Members can leave the group by removing themselves
- **Delete group when empty**: If last member leaves, delete the group and all its messages

**Authorization:**
```javascript
// Check user is member of group
if (!group.members.includes(currentUserID)) {
  return 403 "Not a member of this group";
}

// Remove the member
group.members = group.members.filter(m => m.userID !== userIdToRemove);

// If group is empty, delete it
if (group.members.length === 0) {
  await Group.deleteOne({ groupID });
  await Message.deleteMany({ groupID });
}
```

---

### Messages

#### POST /messages/upload
**Purpose:** Get signed S3 URL for audio upload

**Request:**
```json
{
  "groupID": "uuid",
  "fileName": "audio.aac",
  "contentType": "audio/aac",
  "duration": 120
}
```

**Response:**
```json
{
  "uploadURL": "https://s3-presigned-url...",
  "audioURL": "https://s3.amazonaws.com/bucket/groupID/messageID.aac",
  "messageID": "uuid"
}
```

**MVP Decisions:**
- **Generate messageID before upload**: Backend creates messageID and returns it, client uses it for POST /messages
- **15 minute presigned URL**: Enough time for recording + upload, not too long for security
- **Failed uploads**: Client retries or shows error. Don't track orphaned S3 files for MVP (can clean up manually if needed)
- **Validation**:
  - Max duration: 300 seconds (5 minutes) - matches bare-bones doc
  - Max file size: 10MB (reasonable for 5 min audio at 32kbps)
  - Content type: must be audio/* (aac, mp4, m4a, etc.)

**Implementation:**
```javascript
// Validate duration
if (duration > 300) {
  return 400 "Maximum duration is 5 minutes";
}

// Validate content type
if (!contentType.startsWith('audio/')) {
  return 400 "Content type must be audio";
}

// Generate message ID
const messageID = uuid();

// Generate S3 presigned URL (15 min expiration)
const uploadURL = s3.getSignedUrl('putObject', {
  Bucket: 'voice-messages-prod',
  Key: `${groupID}/${messageID}.aac`,
  ContentType: contentType,
  Expires: 900 // 15 minutes
});

const audioURL = `https://s3.amazonaws.com/voice-messages-prod/${groupID}/${messageID}.aac`;

return { uploadURL, audioURL, messageID };
```

---

#### POST /messages
**Purpose:** Create message record after audio upload

**Request:**
```json
{
  "messageID": "uuid",
  "groupID": "uuid",
  "audioURL": "string",
  "duration": 120
}
```

**Response:**
```json
{
  "message": {
    "messageID": "uuid",
    "groupID": "uuid",
    "senderID": "uuid",
    "audioURL": "string",
    "duration": 120,
    "timestamp": "2025-01-15T10:30:00Z",
    "expiresAt": "2025-01-17T10:30:00Z",
    "playedBy": []
  }
}
```

**MVP Decisions:**
- **Two-step upload**: Keep separate endpoints (POST /messages/upload → client uploads to S3 → POST /messages)
  - Allows client to show upload progress
  - Client controls the upload (can retry, pause, etc.)
- **Idempotency**: Check if messageID already exists before creating
- **Race conditions**: Not a concern for MVP (single ECS task, low traffic)
- **48-hour expiration**: `expiresAt = createdAt + 48 hours`
- **No transcription**: Removed transcript field (post-MVP feature)

**Authorization:** Must be a member of the group to send messages.

**Implementation:**
```javascript
// Check user is member of group
const group = await Group.findOne({ groupID });
if (!group.members.includes(currentUserID)) {
  return 403 "Not a member of this group";
}

// Check if message already exists (idempotency)
const existing = await Message.findOne({ messageID });
if (existing) {
  return 200 existing; // Already created, return it
}

// Create message
const message = await Message.create({
  messageID,
  groupID,
  senderID: currentUserID,
  audioURL,
  duration,
  timestamp: new Date(),
  expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000), // 48 hours
  playedBy: []
});

// Send push notifications to group members
await sendNotifications(message, group);

return { message };
```

---

#### GET /groups/:groupId/messages
**Purpose:** Get all messages in a group (for display in UI)

**Response:**
```json
{
  "messages": [
    {
      "messageID": "uuid",
      "groupID": "uuid",
      "senderID": "uuid",
      "senderPhoneNumber": "+1234567890",
      "audioURL": "string",
      "duration": 120,
      "timestamp": "2025-01-15T10:30:00Z",
      "expiresAt": "2025-01-17T10:30:00Z",
      "isPlayedByMe": false
    }
  ]
}
```

**MVP Decisions:**
- **No pagination**: Return all messages (typically <50 per group with 48h expiration)
- **Filter out expired**: Only return messages where `expiresAt > now`
- **Sort order**: Chronological (oldest first) - matches Play All playback order
- **Include sender info**: Denormalize senderPhoneNumber for display ("John: 2m 30s")
- **isPlayedByMe**: Boolean for current user (simpler than returning full playedBy array)
- **UI shows list, but no individual playback**: User can see messages but must use Play All to listen

**Authorization:** Must be a member of the group.

**Implementation:**
```javascript
// Check user is member
const group = await Group.findOne({ groupID: req.params.groupId });
if (!group.members.includes(currentUserID)) {
  return 403 "Not a member of this group";
}

// Get messages (only non-expired)
const messages = await Message.find({
  groupID: req.params.groupId,
  expiresAt: { $gt: new Date() }
}).sort({ timestamp: 1 }); // Oldest first

// Map to response format with isPlayedByMe
const response = messages.map(m => ({
  ...m,
  isPlayedByMe: m.playedBy.includes(currentUserID)
}));

return { messages: response };
```

---

#### GET /groups/:groupId/unheard
**Purpose:** Get unheard messages for "Play All" feature (KEY ENDPOINT!)

**Response:**
```json
{
  "messages": [
    {
      "messageID": "uuid",
      "groupID": "uuid",
      "senderID": "uuid",
      "senderPhoneNumber": "+1234567890",
      "audioURL": "string",
      "duration": 120,
      "timestamp": "2025-01-15T10:30:00Z",
      "expiresAt": "2025-01-17T10:30:00Z"
    }
  ],
  "totalCount": 5,
  "totalDuration": 480
}
```

**MVP Decisions:**
- **Compute duration on-demand**: Sum up message durations when building response (simple, no caching)
- **No caching**: MongoDB is fast enough for MVP scale, skip Redis
- **Chronological order**: Oldest first (Play All plays in order received)
- **Only non-expired**: Filter out expired messages
- **Include sender info**: For "Now playing: John" display during Play All

**Authorization:** Must be a member of the group.

**Implementation:**
```javascript
// Check user is member
const group = await Group.findOne({ groupID: req.params.groupId });
if (!group.members.includes(currentUserID)) {
  return 403 "Not a member of this group";
}

// Get unheard messages (not in playedBy array, not expired)
const messages = await Message.find({
  groupID: req.params.groupId,
  playedBy: { $ne: currentUserID },
  expiresAt: { $gt: new Date() }
}).sort({ timestamp: 1 }); // Oldest first

// Calculate total duration
const totalDuration = messages.reduce((sum, m) => sum + m.duration, 0);

return {
  messages,
  totalCount: messages.length,
  totalDuration
};
```

---

#### PUT /messages/:id/played
**Purpose:** Mark message as played by current user

**Request:** (empty body)

**Response:**
```json
{
  "success": true
}
```

**MVP Decisions:**
- **Mark on completion**: iOS calls this when message finishes playing (not on start)
- **No partial play tracking**: Either played or not, no percentage tracking for MVP
- **Idempotent**: Safe to call multiple times (uses MongoDB $addToSet to avoid duplicates)
- **Simple response**: Just success confirmation

**Authorization:** Must be a member of the group that contains this message.

**Implementation:**
```javascript
// Get message
const message = await Message.findOne({ messageID: req.params.id });
if (!message) {
  return 404 "Message not found";
}

// Check user is member of the group
const group = await Group.findOne({ groupID: message.groupID });
if (!group.members.includes(currentUserID)) {
  return 403 "Not a member of this group";
}

// Add current user to playedBy (idempotent - won't duplicate)
await Message.updateOne(
  { messageID: req.params.id },
  { $addToSet: { playedBy: currentUserID } }
);

return { success: true };
```

---

### Notifications

#### POST /notifications/register
**Purpose:** Register device token for push notifications

**Request:**
```json
{
  "deviceToken": "apns-token",
  "platform": "ios"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Token registered"
}
```

**MVP Decisions:**
- **Multiple devices supported**: User can have multiple devices (iPhone + iPad), store array of tokens
- **Register on every app launch**: iOS calls this endpoint every time app opens (idempotent)
  - If token exists → update `lastUsed` date
  - If token is new → add to array
- **Cleanup on failure**: When push notification fails (invalid token), remove it from array
- **Simple and automatic**: No special "refresh" logic needed

**How it works:**

**iOS side:**
```swift
// Called every time app launches
func application(_ application: UIApplication,
                 didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
    let token = deviceToken.map { String(format: "%02.2hhx", $0) }.joined()

    // Always send to backend (idempotent)
    apiClient.post("/notifications/register", body: ["deviceToken": token])
}
```

**Backend implementation:**
```javascript
router.post('/notifications/register', async (req, res) => {
  const { deviceToken } = req.body;
  const currentUserID = req.user.userID; // From JWT

  const user = await User.findOne({ userID: currentUserID });

  // Check if token already exists
  const existingToken = user.deviceTokens.find(dt => dt.token === deviceToken);

  if (existingToken) {
    // Token already registered - update lastUsed date
    await User.updateOne(
      { userID: currentUserID, 'deviceTokens.token': deviceToken },
      { $set: { 'deviceTokens.$.lastUsed': new Date() } }
    );
    return res.json({ success: true, message: "Token already registered" });
  } else {
    // New token - add to array
    await User.updateOne(
      { userID: currentUserID },
      {
        $push: {
          deviceTokens: {
            token: deviceToken,
            platform: 'ios',
            registeredAt: new Date(),
            lastUsed: new Date()
          }
        }
      }
    );
    return res.json({ success: true, message: "New token registered" });
  }
});
```

**Cleanup on push failure:**
```javascript
// When sending push notification fails
async function sendPushNotification(userID, notification) {
  const user = await User.findOne({ userID });

  for (const deviceToken of user.deviceTokens) {
    try {
      await apnsClient.send(notification, deviceToken.token);
    } catch (error) {
      if (error.statusCode === 410) {
        // Token is invalid/expired - remove it
        await User.updateOne(
          { userID },
          { $pull: { deviceTokens: { token: deviceToken.token } } }
        );
      }
    }
  }
}
```

---

## Data Models

### User Schema

```javascript
{
  _id: ObjectId,
  userID: UUID (indexed),
  phoneNumber: String (unique, indexed),
  deviceTokens: [
    {
      token: String,
      platform: String, // "ios"
      registeredAt: Date,
      lastUsed: Date
    }
  ],
  createdAt: Date,
  updatedAt: Date
}
```

**MVP Decisions:**
- **Phone number stored plain**: Need to query by phone number for group creation, no need to hash for MVP
- **No displayName**: Removed for MVP (can add later via profile update endpoint)
- **No profile picture**: Post-MVP feature
- **deviceTokens array**: Supports multiple devices (iPhone + iPad)

**Indexes:**
- `userID` (unique)
- `phoneNumber` (unique)

**Future fields (post-MVP):**
- `displayName: String`
- `profilePictureURL: String`
- `lastActive: Date`

---

### Group Schema

```javascript
{
  _id: ObjectId,
  groupID: UUID (indexed),
  name: String,
  createdBy: UUID, // userID who created the group
  members: [
    {
      userID: UUID (ref: User),
      joinedAt: Date
    }
  ],
  createdAt: Date,
  updatedAt: Date
}
```

**MVP Decisions:**
- **No role field**: All members have equal permissions (no admin/member distinction)
- **No group avatar**: Post-MVP feature
- **Max 10 members**: Enforced in API validation, not database constraint
- **createdBy for reference**: Track who created group, but doesn't grant special permissions

**Indexes:**
- `groupID` (unique)
- `members.userID` (for finding user's groups)

**Future fields (post-MVP):**
- `avatarURL: String`
- `description: String`
- `members.role: String` (if we add admin role later)

---

### VoiceMessage Schema

```javascript
{
  _id: ObjectId,
  messageID: UUID (indexed),
  groupID: UUID (indexed, ref: Group),
  senderID: UUID (ref: User),
  audioURL: String, // Full S3 URL
  duration: Number, // seconds
  timestamp: Date (indexed),
  expiresAt: Date (indexed, TTL),
  transcript: null, // Post-MVP: { text: String, status: String, processedAt: Date }
  playedBy: [UUID], // Array of userIDs who have played it
  createdAt: Date
}
```

**MVP Decisions:**
- **transcript field set to null**: Keep field for future, but set to `null` for all MVP messages
  - Allows adding transcription post-MVP without schema migration
  - When transcription added, just populate this field for new messages
  - Old messages (without transcript) continue to work
- **Store full S3 URL**: Simpler than storing key and reconstructing
- **No signed URLs in database**: Generate signed URLs on-demand when serving messages
- **playedBy as array**: Simple for MVP (max 10 members = max 10 entries), good enough
- **48-hour TTL**: MongoDB automatically deletes messages where `expiresAt < now`

**What is a VoiceMessage?**
- One VoiceMessage = **one recording by one person** sent to the group
- **NOT an aggregation** - each message is a separate document
- Play All aggregates multiple messages at query time for playback

**How playedBy works for unheard queries:**
```javascript
// Efficient query for unheard messages
Message.find({
  groupID: "group-123",
  playedBy: { $ne: currentUserID }, // Current user NOT in array
  expiresAt: { $gt: new Date() }
});
```

**Indexes:**
- `messageID` (unique)
- `groupID + timestamp` (compound, for chronological retrieval)
- `expiresAt` (TTL index for auto-deletion by MongoDB)
- `groupID + playedBy` (for efficient unheard message queries)

**MongoDB TTL Configuration:**
```javascript
// MongoDB automatically deletes expired documents
db.messages.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
```

**Future fields (post-MVP):**
- `transcript: { text: String, status: String, processedAt: Date }`
- `waveformData: String` (for visualization)
- `editedAt: Date` (if we add message editing)

---

## ~~Job Queue Architecture~~ ❌ POST-MVP

**Decision: No job queue for MVP**

Transcription is post-MVP, so no need for SQS/job queues yet. When we add transcription later:
- Use AWS SQS + Lambda (simple, scales automatically)
- Trigger: POST /messages creates job
- Worker: Lambda calls OpenAI Whisper API
- Update message with transcript when complete

Keep it simple for now!

---

## Push Notification Strategy

### When to Send Notifications

**Trigger:** New message created (in POST /messages endpoint)

**Notification Payload (MVP):**
```javascript
{
  aps: {
    alert: {
      title: `${senderName} (${groupName})`,
      body: "Sent a voice message"
    },
    sound: "default",
    badge: unreadCount
  },
  data: {
    messageID: "...",
    groupID: "...",
    type: "new_message"
  }
}
```

**MVP Decisions:**
- **Generic message body**: Always "Sent a voice message" (no transcript in MVP)
- **Include sender and group**: Title shows who sent it and which group
- **Badge count**: Number of unheard messages across all groups
- **No notification grouping**: Simple one-notification-per-message for MVP
- **No silent notifications**: All notifications shown to user

**Who receives notifications:**
- All group members EXCEPT the sender
- Send to all registered device tokens for each user
- Skip users who have uninstalled app (token cleanup handled automatically)

**Implementation (in POST /messages):**
```javascript
async function sendNotifications(message, group) {
  const sender = await User.findOne({ userID: message.senderID });

  // Get all members except sender
  const recipients = group.members.filter(m => m.userID !== message.senderID);

  for (const recipient of recipients) {
    const user = await User.findOne({ userID: recipient.userID });

    // Calculate unread count for badge
    const unreadCount = await Message.countDocuments({
      groupID: { $in: user.groups }, // All user's groups
      playedBy: { $ne: user.userID }
    });

    // Send to all devices
    for (const deviceToken of user.deviceTokens) {
      try {
        await apnsClient.send({
          aps: {
            alert: {
              title: `${sender.phoneNumber} (${group.name})`,
              body: "Sent a voice message"
            },
            sound: "default",
            badge: unreadCount
          },
          data: {
            messageID: message.messageID,
            groupID: message.groupID,
            type: "new_message"
          }
        }, deviceToken.token);
      } catch (error) {
        // Token cleanup handled here (see POST /notifications/register section)
        if (error.statusCode === 410) {
          await User.updateOne(
            { userID: user.userID },
            { $pull: { deviceTokens: { token: deviceToken.token } } }
          );
        }
      }
    }
  }
}
```

**Post-MVP enhancements:**
- Use transcript text in notification body when available
- Notification grouping/threading by group
- Silent notifications for background sync

---

## File Upload Flow

**See API Endpoints section for full details** (POST /messages/upload and POST /messages)

### MVP Flow (Two-Step)

```
1. Client → POST /messages/upload
   ← Server returns presigned S3 URL (15min) + messageID

2. Client → PUT to S3 presigned URL (direct upload)
   - Client shows upload progress
   - Client can retry on failure

3. Client → POST /messages (create message record)
   - Server creates message in MongoDB
   - Server sends push notifications to group members

Done! Message ready for Play All.
```

**MVP Decisions:**
- **Upload failures**: Client retries or shows error. Don't track orphaned S3 files for MVP
- **No cleanup needed**: S3 lifecycle policy deletes files after 48 hours (same as MongoDB TTL)
- **No multipart upload**: Max 5 min audio = ~10MB file, single upload is fine
- **No rate limiting yet**: Small user base, add later if needed

**Why two-step?**
- ✅ Client controls upload (progress bar, retry, pause)
- ✅ No audio proxy through backend (saves bandwidth/latency)
- ✅ S3 presigned URLs are secure and time-limited

**Future optimization:**
- Add rate limiting on POST /messages/upload
- Track and clean up orphaned uploads
- Multipart upload for longer messages (if we increase limit)

---

## iOS Audio Playback Architecture

### ⚠️ iOS TrackPlayer Compatibility Issue (Solved)

During implementation, we discovered a critical incompatibility between iOS TrackPlayer (react-native-track-player) and AWS S3 presigned URLs that required a fundamental architecture change for audio playback.

---

### The Problem

**Issue:** iOS TrackPlayer failed to play audio from AWS S3 presigned URLs with error codes:
- **Error 4:** "PlaybackError error 4" (authentication/URL parameter issues)
- **Error 1:** "PlaybackError error 1" (missing HTTP Range request support)

**Root Causes:**

1. **AWS Presigned URL Parameters**
   - S3 presigned URLs contain AWS-specific query parameters like:
     - `X-Amz-Algorithm=AWS4-HMAC-SHA256`
     - `X-Amz-Content-Sha256=UNSIGNED-PAYLOAD`
     - `X-Amz-Credential=...`
     - `X-Amz-Date=...`
     - `X-Amz-Signature=...`
   - iOS TrackPlayer couldn't properly handle these complex signed URLs
   - Attempts to simplify the presigned URL configuration made the issue worse

2. **Missing HTTP Range Request Support**
   - iOS TrackPlayer requires HTTP Range request support for seeking and buffering
   - TrackPlayer sends `Range: bytes=0-1023` headers to fetch partial content
   - Presigned URLs worked for full file download but not for partial content
   - Backend needed to return `206 Partial Content` status with proper headers

3. **React Native File Upload Issues**
   - Using `fetch()` to upload audio files from React Native resulted in corrupted uploads
   - Files were only 160 bytes instead of proper size (~175 KB)
   - `fetch()` doesn't properly read `file://` URIs on iOS
   - Needed to use Expo's `FileSystem.uploadAsync()` for proper binary file handling

---

### The Solution: Audio Proxy Endpoint

**Architecture Decision:** Implement an audio proxy endpoint that streams audio from S3 through the backend, completely bypassing AWS presigned URLs for playback.

**Key Components:**

1. **Proxy Endpoint:** `GET /messages/:messageID/audio`
2. **HTTP Range Request Support:** Backend handles partial content requests
3. **JWT Authentication:** TrackPlayer includes auth headers in requests
4. **Clean URLs:** No AWS query parameters, just standard HTTP streaming
5. **FileSystem.uploadAsync:** Proper binary file upload for iOS

---

### Implementation Details

#### 1. Audio Proxy Endpoint

**File:** `/home/user/ATT/backend/src/routes/messages.ts`

```typescript
router.get(
  '/messages/:messageID/audio',
  authMiddleware,
  async (req: Request, res: Response) => {
    // Step 1: Extract messageID from URL
    const { messageID } = req.params;

    // Step 2: Find message in database
    const message = await VoiceMessage.findOne({ messageID });
    if (!message) {
      return res.status(404).json({ error: 'Message not found' });
    }

    // Step 3: Verify user is a group member (authorization)
    const group = await Group.findOne({ groupID: message.groupID });
    if (!group.members.some(m => m.userID === req.user.userID)) {
      return res.status(403).json({ error: 'Not a member of this group' });
    }

    // Step 4: Check for Range header (iOS TrackPlayer uses this for seeking/buffering)
    const rangeHeader = req.headers.range;

    // Step 5: Download audio from S3 (with optional range support)
    const { stream, contentType, contentLength, contentRange, isPartial } =
      await downloadS3Object(message.audioKey, rangeHeader);

    // Step 6: Set response status and headers for audio streaming
    if (isPartial && contentRange) {
      res.status(206); // Partial Content
      res.setHeader('Content-Range', contentRange);
    } else {
      res.status(200); // OK (full file)
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', contentLength);
    res.setHeader('Accept-Ranges', 'bytes'); // Advertise range support
    res.setHeader('Cache-Control', 'private, max-age=3600'); // 1 hour cache

    // Step 7: Stream S3 response body directly to client
    if (stream instanceof Readable) {
      stream.pipe(res);
    } else {
      Readable.from(stream as any).pipe(res);
    }
  }
);
```

**How it works:**
1. Client requests audio via clean URL: `http://10.0.0.134:3000/messages/{messageID}/audio`
2. Backend validates JWT token and group membership
3. Backend streams audio from S3 to client
4. Supports HTTP Range requests for seeking/buffering
5. No AWS query parameters visible to iOS TrackPlayer

---

#### 2. S3 Download with Range Support

**File:** `/home/user/ATT/backend/src/services/s3.ts`

```typescript
export async function downloadS3Object(
  key: string,
  range?: string
): Promise<{
  stream: any;
  contentType: string;
  contentLength: number;
  contentRange?: string;
  isPartial: boolean;
}> {
  const client = getS3Client();

  // Create GetObject command with optional Range parameter
  const command = new GetObjectCommand({
    Bucket: config.s3.bucketName,
    Key: key,
    Range: range, // S3 Range header (e.g., "bytes=0-1023")
  });

  const response = await client.send(command);

  return {
    stream: response.Body,
    contentType: response.ContentType || 'audio/mp4',
    contentLength: response.ContentLength || 0,
    contentRange: response.ContentRange, // e.g., "bytes 0-1023/175270"
    isPartial: !!range,
  };
}
```

**Range Request Example:**
```
Request:
GET /messages/abc-123/audio
Range: bytes=0-1023

Response:
HTTP/1.1 206 Partial Content
Content-Type: audio/mp4
Content-Length: 1024
Content-Range: bytes 0-1023/175270
Accept-Ranges: bytes
[... first 1024 bytes of audio ...]
```

---

#### 3. Message URL Generation

**File:** `/home/user/ATT/backend/src/helpers/messageHelpers.ts`

```typescript
export async function formatMessageWithAudioUrl(
  message: IVoiceMessage,
  senderPhoneNumber: string
): Promise<MessageResponse> {
  // Generate proxy URL instead of presigned URL
  const audioUrl = `${config.server.apiBaseUrl}/messages/${message.messageID}/audio`;

  return {
    messageID: message.messageID,
    groupID: message.groupID,
    senderID: message.senderID,
    senderPhoneNumber,
    duration: message.duration,
    timestamp: message.timestamp.toISOString(),
    expiresAt: message.expiresAt.toISOString(),
    playedBy: message.playedBy,
    audioUrl, // Clean proxy URL, no AWS parameters
  };
}
```

**Environment Configuration:**
```bash
# backend/.env
API_BASE_URL=http://10.0.0.134:3000  # Mac's IP address for iOS development
```

**Why IP address instead of localhost:**
- iOS devices can't access `localhost` (refers to the device itself)
- Development Mac's IP address allows iOS simulator/device to connect
- Production uses actual domain name

---

#### 4. iOS TrackPlayer Authentication

**File:** `/home/user/ATT/mobile/src/services/audioPlayer.ts`

```typescript
import { storage } from './storage';

async function messageToTrack(message: VoiceMessage, index: number): Promise<Track> {
  // Load JWT token from secure storage
  const token = await storage.loadToken();

  const track = {
    id: message.messageID,
    url: message.audioUrl, // Proxy URL: http://10.0.0.134:3000/messages/{id}/audio
    title: `Message from ${message.senderPhoneNumber}`,
    artist: message.senderPhoneNumber,
    duration: message.duration,
    artwork: undefined,
    // Include JWT token in headers for authentication
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  };

  return track;
}
```

**How TrackPlayer authenticates:**
1. iOS app loads JWT token from secure storage
2. TrackPlayer includes `Authorization: Bearer {token}` header in all requests
3. Backend validates token via auth middleware
4. Backend verifies user is group member before streaming audio

---

#### 5. Fixed Audio Upload (FileSystem.uploadAsync)

**File:** `/home/user/ATT/mobile/src/services/api.ts`

**Before (Broken):**
```typescript
// ❌ Using fetch() - resulted in 160 byte corrupted files
const blob = await fetch(audioFileUri).then(r => r.blob());
await fetch(uploadUrl, {
  method: 'PUT',
  body: blob,
  headers: { 'Content-Type': 'audio/mp4' },
});
```

**After (Fixed):**
```typescript
// ✅ Using FileSystem.uploadAsync - proper binary file upload
import * as FileSystem from 'expo-file-system/legacy';

uploadAudioToS3: async (uploadUrl: string, audioFileUri: string): Promise<void> => {
  await retryRequest(async () => {
    const uploadResult = await FileSystem.uploadAsync(uploadUrl, audioFileUri, {
      httpMethod: 'PUT',
      headers: {
        'Content-Type': 'audio/mp4', // AAC audio in MP4 container
      },
    });

    if (uploadResult.status < 200 || uploadResult.status >= 300) {
      throw new Error(`S3 upload failed with status ${uploadResult.status}`);
    }

    return uploadResult;
  });
},
```

**Why this fixed uploads:**
- `fetch()` doesn't properly handle `file://` URIs on React Native iOS
- Creates empty or corrupted blobs
- `FileSystem.uploadAsync()` is designed for React Native file operations
- Properly reads binary data from local file URIs
- Results in correct file size (175 KB instead of 160 bytes)

---

### Complete Audio Flow Architecture

#### Upload Flow (3-Step Pattern)

```
1. Mobile app → Backend: POST /messages/upload
   ← Backend returns presigned PUT URL + messageID

2. Mobile app → S3: Direct upload using FileSystem.uploadAsync()
   - Properly handles file:// URIs on iOS
   - Creates correct binary file in S3
   - Status 200 on success

3. Mobile app → Backend: POST /messages
   - Creates message record in MongoDB
   - Sends push notifications
   - Returns message with proxy URL
```

#### Playback Flow (Proxy Pattern)

```
1. Mobile app → Backend: GET /groups/:groupId/messages
   ← Backend returns messages with proxy URLs
   Example: { audioUrl: "http://10.0.0.134:3000/messages/{messageID}/audio" }

2. iOS TrackPlayer → Backend: GET /messages/:messageID/audio
   Headers: Authorization: Bearer {jwt}, Range: bytes=0-1023
   ← Backend validates JWT and group membership

3. Backend → S3: GetObject with Range parameter
   ← S3 returns partial content stream

4. Backend → TrackPlayer: 206 Partial Content
   Headers: Content-Range, Accept-Ranges, Content-Type
   Body: Audio stream (1024 bytes)

5. TrackPlayer plays audio and makes additional Range requests as needed
```

---

### Why This Architecture Works

**Benefits:**

1. **Clean URLs for TrackPlayer**
   - No AWS query parameters that confuse iOS
   - Standard HTTP streaming protocol
   - TrackPlayer sees simple endpoint: `/messages/{id}/audio`

2. **HTTP Range Request Support**
   - Backend properly handles `Range` headers
   - Returns `206 Partial Content` when needed
   - Enables seeking and buffering in iOS TrackPlayer
   - Production-ready audio streaming

3. **Proper Authentication**
   - JWT tokens protect audio endpoints
   - Group membership verified on every request
   - No need for temporary presigned URLs
   - Audio URLs work for 60 minutes (or until JWT expires)

4. **Correct File Uploads**
   - `FileSystem.uploadAsync()` handles iOS file:// URIs
   - Full binary file uploaded to S3
   - No corruption or truncation

5. **Separation of Concerns**
   - Upload: Direct to S3 (saves backend bandwidth)
   - Download: Through backend proxy (compatibility + auth)
   - Backend only streams, doesn't buffer entire file

**Trade-offs:**

- **Backend bandwidth:** Audio streams through backend instead of direct S3
  - Impact: Minimal for MVP scale (<100 users)
  - Cost: Included in ECS Fargate pricing (no extra charge)
- **Latency:** One extra hop (client → backend → S3 → backend → client)
  - Impact: ~50-100ms additional latency
  - Acceptable for audio playback (not real-time)

---

### Security Considerations

**Audio Proxy Security:**

1. **Authentication Required**
   - All requests must include valid JWT token
   - Expired tokens rejected with 401 Unauthorized

2. **Authorization Enforced**
   - Backend verifies user is group member
   - Non-members receive 403 Forbidden
   - Prevents unauthorized audio access

3. **No Direct S3 Access**
   - S3 bucket remains private
   - No presigned GET URLs exposed to clients
   - Backend controls all audio access

4. **Caching Headers**
   - `Cache-Control: private, max-age=3600`
   - Client can cache for 1 hour
   - Reduces bandwidth for repeated playback
   - `private` ensures no shared cache storage

---

### Configuration Requirements

**Backend Environment Variables:**
```bash
# API base URL for generating proxy URLs
API_BASE_URL=http://10.0.0.134:3000  # Development (Mac IP)
API_BASE_URL=https://api.yourapp.com  # Production
```

**Mobile Dependencies:**
```json
{
  "dependencies": {
    "expo-file-system": "^19.0.19",  // For FileSystem.uploadAsync
    "react-native-track-player": "^4.1.2"  // iOS audio player
  }
}
```

---

### Debugging Tips

**Successful playback logs:**
```
✅ Audio proxy streaming: {
  timestamp: '2025-11-19T03:01:54.335Z',
  userId: '370f6dfa-6bee-4cc3-90a3-81f5d9bd8e1e',
  messageID: 'd11c454d-ab79-4622-a42f-5033b2b7e5c4',
  groupID: '7717d881-07ac-41ac-89dc-f38dde685125',
  contentType: 'audio/mp4',
  contentLength: 175270,  // ← Proper file size
  isPartial: true,
  range: 'bytes=31280-175269'  // ← Range requests working
}
```

**Common issues:**

1. **TrackPlayer error 4:** Check JWT token is being sent in headers
2. **TrackPlayer error 1:** Verify Range request support in proxy endpoint
3. **160 byte files:** Use `FileSystem.uploadAsync()`, not `fetch()`
4. **localhost errors on iOS:** Use Mac IP address, not localhost
5. **401 errors:** JWT expired or not included in TrackPlayer headers

---

### Post-MVP Optimizations

**Potential improvements:**

1. **CDN Integration**
   - Put CloudFront in front of audio proxy endpoint
   - Cache audio at edge locations
   - Reduce backend bandwidth
   - Faster playback for distant users

2. **Direct S3 Playback (If Compatible)**
   - Generate simpler presigned URLs
   - Use S3 Transfer Acceleration
   - Requires TrackPlayer to support AWS URLs

3. **Audio Compression**
   - Compress audio files before S3 upload
   - Use lower bitrate for voice (32 kbps sufficient)
   - Reduce file sizes and bandwidth

4. **Streaming Optimization**
   - Implement chunked transfer encoding
   - Add progressive download support
   - Optimize buffer sizes

**For now:** Current proxy architecture is production-ready and works perfectly for MVP scale.

---

## Authentication & Authorization

**See POST /auth endpoint for full authentication details**

### ✅ Firebase + JWT Strategy

**Flow:**
1. Client authenticates with Firebase (phone verification)
2. Client receives Firebase ID token
3. Client exchanges Firebase token for our JWT (POST /auth)
4. Client uses our JWT for all API requests

**Our JWT Contents:**
```json
{
  "userID": "uuid",
  "phoneNumber": "+1234567890",
  "iat": 1234567890,
  "exp": 1234567890  // 30 days
}
```

**Why this hybrid approach?**
- Firebase handles complex phone verification (free, secure, managed, FREE)
- Our JWT for API access (simpler, stateless, no Firebase dependency on every request)
- Best of both worlds for MVP

### Authorization Rules (MVP)

**Groups:**
- ✅ Can only view/message groups you're a member of
- ✅ **Any member can add/remove members** (no admin role for MVP)
- ✅ Members can remove themselves to leave group
- ✅ Delete group when last member leaves

**Messages:**
- ✅ Can only send to groups you're in
- ✅ Can only mark messages as played for yourself
- ✅ Can only view messages in groups you're in

**Middleware for auth:**
```javascript
// JWT verification middleware
async function authenticateJWT(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1]; // Bearer token

  if (!token) {
    return res.status(401).json({ error: "No token provided" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { userID: decoded.userID, phoneNumber: decoded.phoneNumber };
    next();
  } catch (error) {
    return res.status(401).json({ error: "Invalid token" });
  }
}

// Group membership check (used in endpoints)
async function checkGroupMembership(userID, groupID) {
  const group = await Group.findOne({ groupID });
  return group && group.members.some(m => m.userID === userID);
}
```

**Apply to all protected routes:**
```javascript
app.use('/groups', authenticateJWT);
app.use('/messages', authenticateJWT);
app.use('/notifications', authenticateJWT);
```

---

## Error Handling

### Error Response Format (MVP)

```json
{
  "error": {
    "code": "INVALID_PHONE_NUMBER",
    "message": "Phone number format is invalid",
    "details": {}
  }
}
```

**MVP Error Codes:**
```javascript
// Authentication
INVALID_TOKEN = 401
NO_TOKEN_PROVIDED = 401
FIREBASE_TOKEN_INVALID = 401

// Authorization
NOT_GROUP_MEMBER = 403
FORBIDDEN = 403

// Validation
INVALID_PHONE_NUMBER = 400
INVALID_DURATION = 400
GROUP_SIZE_EXCEEDED = 400
USER_NOT_FOUND = 404
GROUP_NOT_FOUND = 404
MESSAGE_NOT_FOUND = 404

// Server
INTERNAL_SERVER_ERROR = 500
```

**MVP Decisions:**
- **Same messages for dev and production**: Keep it simple, show helpful errors
- **Log all errors**: Use `console.error()` for MVP (CloudWatch Logs will capture)
- **No rate limiting errors yet**: Skip for MVP

**Error handling middleware:**
```javascript
// Global error handler (Express)
app.use((error, req, res, next) => {
  console.error('Error:', error);

  // Default to 500 if no status code
  const statusCode = error.statusCode || 500;
  const errorCode = error.code || 'INTERNAL_SERVER_ERROR';

  res.status(statusCode).json({
    error: {
      code: errorCode,
      message: error.message || 'An unexpected error occurred',
      details: process.env.NODE_ENV === 'development' ? error.stack : {}
    }
  });
});
```

**Common error patterns:**
```javascript
// Validation error
if (!phoneNumber) {
  throw { statusCode: 400, code: 'INVALID_PHONE_NUMBER', message: 'Phone number is required' };
}

// Not found error
if (!group) {
  throw { statusCode: 404, code: 'GROUP_NOT_FOUND', message: 'Group not found' };
}

// Authorization error
if (!group.members.includes(userID)) {
  throw { statusCode: 403, code: 'NOT_GROUP_MEMBER', message: 'Not a member of this group' };
}
```

---

## API Versioning

**Decision: ✅ No API versioning for MVP**

**Why skip versioning:**
- MVP has small user base (controlled testing)
- Can make breaking changes quickly
- Less complexity in routing and deployment
- Faster iteration speed

**When to add versioning:**
- When app is in production with many users
- When backward compatibility becomes important
- Use URL versioning (`/v1/groups`, `/v2/groups`) when needed

**MVP approach:** Move fast, break things if needed. Communicate changes to beta testers.

---

## Rate Limiting

**Decision: ✅ No rate limiting for MVP**

**Why skip for MVP:**
- Small, controlled user base (no abuse risk yet)
- **Firebase already rate limits** phone verification (prevents auth abuse)
- Adds complexity and testing overhead
- Can add later when traffic patterns are understood

**When to add rate limiting:**
- After launch with real user traffic
- Use **AWS API Gateway rate limiting** (simplest option):
  - No code changes needed
  - Configure in AWS Console
  - Per-user or per-IP limits
- Or use **express-rate-limit** middleware if needed

**MVP approach:** Trust your users during beta, add protection at scale.

---

## Environment Configuration

### ✅ MVP Approach: Simple .env + ECS Environment Variables

**Decision:**
- **Local dev**: `.env` file with `dotenv` package
- **Production**: ECS task definition environment variables (set in AWS Console)
- **No Secrets Manager for MVP**: Keep it simple, can migrate post-MVP
- **Why**: Zero setup overhead, works immediately, perfect for 2-3 week timeline

---

### Required Environment Variables (MVP)

```javascript
{
  // Server
  PORT: 3000,
  NODE_ENV: "development" | "production",

  // Database
  MONGODB_URI: "mongodb+srv://user:pass@cluster.mongodb.net/dbname",

  // AWS
  AWS_REGION: "us-east-1",
  S3_BUCKET_NAME: "voice-messages-prod",

  // Auth - JWT
  JWT_SECRET: "your-secret-key-min-32-chars",

  // Auth - Firebase (3 fields only)
  FIREBASE_PROJECT_ID: "my-app-12345",
  FIREBASE_PRIVATE_KEY: "-----BEGIN PRIVATE KEY-----\nMIIEv...\n-----END PRIVATE KEY-----\n",
  FIREBASE_CLIENT_EMAIL: "firebase-adminsdk-xyz@my-app-12345.iam.gserviceaccount.com",

  // Push Notifications - APNs
  APNS_KEY_ID: "ABC123XYZ",
  APNS_TEAM_ID: "TEAM123",
  APNS_KEY: "-----BEGIN PRIVATE KEY-----\n..." // .p8 file content as base64 or raw

  // Features
  MESSAGE_EXPIRATION_HOURS: 48,
  MAX_AUDIO_DURATION_SECONDS: 300
}
```

**Removed from MVP (Post-MVP):**
```javascript
// ❌ Not needed for MVP
SQS_QUEUE_URL: "...",      // No transcription yet
OPENAI_API_KEY: "...",     // No transcription yet
```

---

### Configuration Management Code

**Loading config (src/config/index.js):**
```javascript
require('dotenv').config();

module.exports = {
  port: process.env.PORT || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',

  mongodb: {
    uri: process.env.MONGODB_URI
  },

  aws: {
    region: process.env.AWS_REGION,
    s3BucketName: process.env.S3_BUCKET_NAME
  },

  auth: {
    jwtSecret: process.env.JWT_SECRET,
    firebase: {
      projectId: process.env.FIREBASE_PROJECT_ID,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL
    }
  },

  apns: {
    keyId: process.env.APNS_KEY_ID,
    teamId: process.env.APNS_TEAM_ID,
    key: process.env.APNS_KEY
  },

  features: {
    messageExpirationHours: parseInt(process.env.MESSAGE_EXPIRATION_HOURS) || 48,
    maxAudioDurationSeconds: parseInt(process.env.MAX_AUDIO_DURATION_SECONDS) || 300
  }
};
```

**Firebase Admin SDK initialization:**
```javascript
const admin = require('firebase-admin');
const config = require('./config');

admin.initializeApp({
  credential: admin.credential.cert({
    projectId: config.auth.firebase.projectId,
    privateKey: config.auth.firebase.privateKey,
    clientEmail: config.auth.firebase.clientEmail
  })
});
```

---

### Local Development (.env file example)

```bash
# Server
PORT=3000
NODE_ENV=development

# Database
MONGODB_URI=mongodb+srv://dev:password@cluster.mongodb.net/voice-messages-dev

# AWS
AWS_REGION=us-east-1
S3_BUCKET_NAME=voice-messages-dev

# Auth
JWT_SECRET=dev-secret-key-change-in-production-min-32-chars

# Firebase (get from Firebase Console > Project Settings > Service Accounts)
FIREBASE_PROJECT_ID=my-app-dev
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvQ...\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-abc@my-app-dev.iam.gserviceaccount.com

# APNs (get from Apple Developer Portal)
APNS_KEY_ID=ABC123XYZ
APNS_TEAM_ID=TEAM123
APNS_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

# Features
MESSAGE_EXPIRATION_HOURS=48
MAX_AUDIO_DURATION_SECONDS=300
```

---

### Production Setup (ECS Task Definition)

In AWS ECS Console, add environment variables to task definition:

```json
{
  "environment": [
    { "name": "PORT", "value": "3000" },
    { "name": "NODE_ENV", "value": "production" },
    { "name": "MONGODB_URI", "value": "mongodb+srv://prod:..." },
    { "name": "AWS_REGION", "value": "us-east-1" },
    { "name": "S3_BUCKET_NAME", "value": "voice-messages-prod" },
    { "name": "JWT_SECRET", "value": "production-secret-..." },
    { "name": "FIREBASE_PROJECT_ID", "value": "my-app-prod" },
    { "name": "FIREBASE_PRIVATE_KEY", "value": "-----BEGIN PRIVATE KEY-----\n..." },
    { "name": "FIREBASE_CLIENT_EMAIL", "value": "firebase-adminsdk-xyz@..." },
    { "name": "APNS_KEY_ID", "value": "..." },
    { "name": "APNS_TEAM_ID", "value": "..." },
    { "name": "APNS_KEY", "value": "..." },
    { "name": "MESSAGE_EXPIRATION_HOURS", "value": "48" },
    { "name": "MAX_AUDIO_DURATION_SECONDS", "value": "300" }
  ]
}
```

**Post-MVP:** Migrate to AWS Secrets Manager for better security and rotation.

---

## Project Structure

### ✅ Decision: TypeScript

**Why TypeScript:**
- Type safety catches errors at compile time
- Better IDE autocomplete and refactoring
- Industry standard for Node.js projects
- Better for long-term maintainability

**Build setup:**
- Use `ts-node` for development
- Compile to `dist/` for production
- Source maps for debugging

---

### MVP Structure (TypeScript)

```
backend/
├── src/
│   ├── index.ts              # App entry point
│   ├── config/
│   │   └── index.ts          # Configuration management
│   ├── models/
│   │   ├── User.ts
│   │   ├── Group.ts
│   │   └── VoiceMessage.ts
│   ├── routes/
│   │   ├── auth.ts
│   │   ├── groups.ts
│   │   ├── messages.ts
│   │   └── notifications.ts
│   ├── middleware/
│   │   ├── auth.ts           # JWT verification
│   │   ├── errorHandler.ts
│   │   └── validation.ts
│   ├── services/
│   │   ├── s3Service.ts      # S3 operations
│   │   ├── apnsService.ts    # Push notifications
│   │   └── authService.ts    # Firebase verification
│   ├── types/
│   │   ├── express.d.ts      # Express type extensions
│   │   └── index.ts          # Shared types
│   └── utils/
│       ├── logger.ts
│       └── validators.ts
├── dist/                      # Compiled output (gitignored)
├── tests/
├── Dockerfile
├── package.json
├── tsconfig.json
└── README.md
```

**Removed for MVP (Post-MVP):**
```
├── services/
│   ├── ~~sqsService.ts~~            # ❌ No transcription queue for MVP
├── workers/
│   └── ~~transcriptionWorker.ts~~   # ❌ No transcription for MVP
```

---

### TypeScript Configuration (tsconfig.json)

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "moduleResolution": "node",
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

---

### Package.json Scripts

```json
{
  "scripts": {
    "dev": "ts-node-dev --respawn --transpile-only src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "type-check": "tsc --noEmit"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "@types/node": "^20.10.0",
    "ts-node": "^10.9.2",
    "ts-node-dev": "^2.0.0",
    "typescript": "^5.3.3"
  }
}
```

---

### ✅ Decision: Zod for Validation

**Why Zod:**
- TypeScript-native with automatic type inference
- Define schema once, get types for free
- Modern, growing ecosystem
- Lightweight and fast

**Example validation:**
```typescript
import { z } from 'zod';

const createGroupSchema = z.object({
  name: z.string().min(1).max(50),
  memberPhoneNumbers: z.array(z.string().regex(/^\+[1-9]\d{1,14}$/)).max(10)
});

// Automatic type inference
type CreateGroupRequest = z.infer<typeof createGroupSchema>;

// Use in endpoint
app.post('/groups', async (req, res) => {
  const result = createGroupSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  const { name, memberPhoneNumbers } = result.data; // Fully typed!
});
```

---

### ✅ Decision: Mongoose ODM

**Why Mongoose:**
- Built specifically for MongoDB (not SQL-first like Prisma)
- Excellent support for nested arrays (`deviceTokens[]`, `members[]`, `playedBy[]`)
- Schema validation at database level (complements Zod)
- Easy TTL indexes for 48-hour message expiration
- Huge community (26M downloads/week)

**Example model:**
```typescript
import { Schema, model } from 'mongoose';

interface IUser {
  userID: string;
  phoneNumber: string;
  deviceTokens: Array<{
    token: string;
    platform: string;
    registeredAt: Date;
  }>;
  createdAt: Date;
}

const UserSchema = new Schema<IUser>({
  userID: { type: String, required: true, unique: true },
  phoneNumber: { type: String, required: true },
  deviceTokens: [{
    token: String,
    platform: String,
    registeredAt: Date
  }],
  createdAt: { type: Date, default: Date.now }
});

export const User = model<IUser>('User', UserSchema);

// Usage
const user = await User.findOne({ phoneNumber: '+1234567890' });
const newUser = await User.create({ userID: uuid(), phoneNumber: '+1234567890' });
```

**TTL index for message expiration:**
```typescript
const VoiceMessageSchema = new Schema({
  // ... other fields
  expiresAt: { type: Date, expires: 0 } // Auto-delete when expiresAt is reached!
});
```

---

### ✅ Decision: Critical Path Integration Tests Only

**Testing Philosophy:**
- **Test user-facing behavior, not implementation details**
- **Keep test suite lean: ~12 tests for entire MVP**
- **Integration tests > Unit tests** (tests survive refactoring)
- **Strict gatekeeper process for adding new tests**

**Why this approach with AI assistants:**
- AI loves to write exhaustive tests (100+ tests for simple apps)
- Implementation-detail tests break when AI refactors code
- Lean test suites run fast and stay maintainable
- Focus on critical paths only

---

### The 12 Core Tests (MVP)

**File: `tests/integration/critical-paths.test.ts`**

```typescript
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import app from '../src/index';

// Mock external services only
jest.mock('firebase-admin');
jest.mock('aws-sdk');
jest.mock('apn');

describe('MVP Critical Paths', () => {

  // ✅ 1. Authentication (2 tests)
  describe('POST /auth', () => {
    it('should authenticate valid Firebase user and return JWT');
    it('should reject invalid Firebase token');
  });

  // ✅ 2. Group Management (3 tests)
  describe('Groups', () => {
    it('should create group with valid members');
    it('should add member to existing group');
    it('should remove member from group');
  });

  // ✅ 3. Voice Messages (4 tests)
  describe('Messages', () => {
    it('should generate presigned upload URL');
    it('should create message record after upload');
    it('should reject message with duration > 300 seconds');
    it('should send push notification to group members');
  });

  // ✅ 4. Play All Feature (3 tests) - MOST CRITICAL
  describe('GET /groups/:id/unheard', () => {
    it('should return unheard messages in chronological order');
    it('should exclude messages already played by user');
    it('should exclude messages older than 48 hours');
  });
});
```

**Total: 12 tests. That's it.**

---

### Test Rules (Non-Negotiable)

**✅ DO Test:**
- Critical user paths (auth, groups, messages, Play All)
- Full HTTP request/response with supertest
- Real MongoDB (mongodb-memory-server)
- Happy path + 1-2 error cases per feature

**⛔ DON'T Test:**
- Individual functions (unless complex algorithm)
- Mongoose models
- Validation schemas (Zod handles this)
- Utilities (uuid, formatters)
- Configuration loading
- Simple middleware

**🎯 Mock Only External Services:**
- ✅ Firebase Admin SDK
- ✅ AWS S3
- ✅ APNs
- ❌ Your own services/models/middleware

---

### Test Justification Template (REQUIRED)

**Before adding ANY new test, fill out this template:**

```markdown
## Test Justification Request

**Proposed Test:**
[Describe the test you want to add]

**Critical Path Checklist:**
- [ ] Does this test a critical user-facing feature? (auth, groups, messages, Play All)
- [ ] Would a USER notice if this broke? (not just developers)
- [ ] Is this an integration test? (not unit test of individual function)
- [ ] Can this NOT be covered by existing tests?
- [ ] Does this test behavior, not implementation?

**Justification:**
[Explain why this test is necessary in 2-3 sentences]

**Why existing tests don't cover this:**
[Explain the gap in current test coverage]

**Rejection Criteria Review:**
- [ ] This is NOT testing a utility function
- [ ] This is NOT testing Mongoose model methods
- [ ] This is NOT testing Zod validation
- [ ] This is NOT testing internal implementation details
- [ ] This is NOT testing "nice to have" edge cases
- [ ] This will NOT make the test suite >20 tests

**Estimated value vs cost:**
- **Bug prevention value:** [High / Medium / Low]
- **Test maintenance cost:** [High / Medium / Low]
- **Verdict:** [APPROVE / REJECT]
```

**Rejection bar is HIGH:** If any checklist item fails, REJECT the test.

---

### Test Justification Examples

#### ❌ REJECTED Example 1: Testing Utility Function

```markdown
**Proposed Test:** Unit test for `formatPhoneNumber()` utility

**Critical Path Checklist:**
- [ ] Does this test a critical user-facing feature? → NO (internal utility)
- [ ] Would a USER notice if this broke? → NO (caught by integration tests)
- [ ] Is this an integration test? → NO (unit test)

**Verdict:** REJECT
**Reason:** Utility functions are tested via integration tests. If phone formatting breaks,
POST /auth integration test will fail. No need for dedicated test.
```

#### ❌ REJECTED Example 2: Testing Model Method

```markdown
**Proposed Test:** Test `User.findByPhoneNumber()` Mongoose method

**Critical Path Checklist:**
- [ ] Does this test a critical user-facing feature? → NO (implementation detail)
- [ ] Is this NOT testing Mongoose model methods? → NO (explicitly testing model)

**Verdict:** REJECT
**Reason:** This tests Mongoose ORM functionality, not our business logic. Covered by
integration tests that use User model.
```

#### ❌ REJECTED Example 3: Edge Case for Non-Critical Feature

```markdown
**Proposed Test:** Test that group names can't contain emoji

**Critical Path Checklist:**
- [ ] Does this test a critical user-facing feature? → MAYBE
- [ ] Would a USER notice if this broke? → NO (emoji group names work fine)
- [ ] This is NOT testing "nice to have" edge cases → NO (this is nice-to-have)

**Verdict:** REJECT
**Reason:** Not critical for MVP. Zod validation handles this. If important post-MVP,
add validation rule + let integration test catch it.
```

#### ✅ APPROVED Example: Critical Play All Logic

```markdown
**Proposed Test:** Test Play All returns messages from multiple senders in chronological order

**Critical Path Checklist:**
- [x] Does this test a critical user-facing feature? → YES (Play All is MVP core)
- [x] Would a USER notice if this broke? → YES (broken playback order)
- [x] Is this an integration test? → YES (full API request)
- [x] Can this NOT be covered by existing tests? → YES (existing test uses single sender)
- [x] Does this test behavior, not implementation? → YES (tests API response)

**Justification:**
Current Play All test only checks single sender. Need to verify chronological ordering
across multiple senders since that's the primary use case.

**Why existing tests don't cover this:**
Existing test creates messages from one sender. Multi-sender chronological ordering
is different logic path.

**Rejection Criteria Review:** All pass ✓

**Estimated value vs cost:**
- **Bug prevention value:** HIGH (Play All is core feature)
- **Test maintenance cost:** LOW (integration test, survives refactoring)
- **Verdict:** APPROVE
```

---

### Prompt Template for AI Assistants

**When asking AI to write tests:**

```
Write integration tests for [feature] following these STRICT rules:

RULES (Non-negotiable):
1. Maximum 3 test cases per feature
2. Integration tests only (supertest + real MongoDB)
3. Mock ONLY external services (Firebase, S3, APNs)
4. Test behavior, not implementation
5. No unit tests for functions/models/utilities
6. Keep total test suite under 20 tests

TEST STRUCTURE:
- Use mongodb-memory-server for real MongoDB
- Use supertest for HTTP requests
- Test: happy path + 1-2 critical error cases
- Assert: response body + database state

DO NOT:
- Write unit tests
- Test Mongoose models
- Test Zod schemas
- Test utility functions
- Test more than 3 cases

Example:
describe('POST /groups', () => {
  it('creates group with members', async () => {
    const res = await request(app).post('/groups').send({...});
    expect(res.status).toBe(200);
    const group = await Group.findOne({...});
    expect(group).toBeDefined();
  });
});
```

---

### Testing Setup

**Install dependencies:**
```bash
npm install --save-dev jest ts-jest supertest mongodb-memory-server
npm install --save-dev @types/jest @types/supertest
```

**jest.config.js:**
```javascript
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.ts'],
  collectCoverageFrom: ['src/**/*.ts'],
  coverageThreshold: {
    global: {
      statements: 70,  // Aim for 70%+ with just 12 tests
      branches: 60,
      functions: 70,
      lines: 70
    }
  }
};
```

**package.json scripts:**
```json
{
  "scripts": {
    "test": "jest",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage"
  }
}
```

---

### When to Add Tests Post-MVP

**Add tests ONLY when:**
1. **Critical bug found in production** → Add regression test
2. **Adding complex feature** → Add test for new critical path
3. **User reported bug** → Add test to prevent regression

**Process:**
1. Fill out Test Justification Template
2. Get explicit approval (review checklist)
3. Write test following rules
4. Keep total tests under 20

**Red flags that indicate test bloat:**
- Test suite takes >10 seconds to run
- More than 20 tests total
- Tests breaking during refactoring
- Tests for non-user-facing code

---

### Summary: Your Testing Mantra

> **"If a user wouldn't notice it broke, don't test it."**

- 12 integration tests for MVP
- Test critical paths only
- Strict gatekeeper for new tests
- Behavior over implementation
- Reject by default, approve rarely



---

## Deployment Considerations

### Docker Container Configuration

#### ✅ Decision Summary
- **Build:** Single-stage (simple, can optimize later)
- **Base image:** `node:20-slim` (200MB, good compatibility)
- **Health check:** Yes, simple GET /health endpoint
- **Graceful shutdown:** Yes, handle SIGTERM signal

---

#### Dockerfile (Single-Stage)

```dockerfile
# Use slim base image (200MB, compatible)
FROM node:20-slim

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies (production + dev for building)
RUN npm install

# Copy source code
COPY . .

# Build TypeScript
RUN npm run build

# Remove dev dependencies (save space)
RUN npm prune --production

# Expose port
EXPOSE 3000

# Health check (ECS will ping this)
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Start application
CMD ["node", "dist/index.js"]
```

**Why single-stage for MVP:**
- Simpler to understand and debug
- 100MB savings not critical for side project
- Can switch to multi-stage later in 10 minutes

**Why node:20-slim:**
- Good balance: 200MB (vs 900MB full, 120MB alpine)
- Compatible with all npm packages (Mongoose, Firebase, AWS SDK)
- Has bash for debugging

---

#### Health Check Endpoint

**Add to src/index.ts:**

```typescript
import express from 'express';
import mongoose from 'mongoose';

const app = express();

// Health check endpoint (ECS pings this every 30s)
app.get('/health', async (req, res) => {
  try {
    // Check database connection
    await mongoose.connection.db.admin().ping();

    res.json({
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      database: 'disconnected',
      timestamp: new Date().toISOString()
    });
  }
});

// ... rest of your routes
```

**ECS Health Check Configuration:**
- Health check path: `/health`
- Interval: 30 seconds
- Timeout: 5 seconds
- Healthy threshold: 2 consecutive successes
- Unhealthy threshold: 3 consecutive failures

**What ECS does:**
- Pings `/health` every 30 seconds
- If 3 failures in a row → Restart container
- If database disconnects → App reports unhealthy → Auto-restart

---

#### Graceful Shutdown

**Add to src/index.ts:**

```typescript
import express from 'express';
import mongoose from 'mongoose';
import http from 'http';

const app = express();
const server = http.createServer(app);

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});

// Graceful shutdown handler
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');

  // Stop accepting new connections
  server.close(() => {
    console.log('HTTP server closed');

    // Close database connection
    mongoose.connection.close(false, () => {
      console.log('MongoDB connection closed');
      process.exit(0);
    });
  });

  // Force exit after 30 seconds (ECS kills after 30s anyway)
  setTimeout(() => {
    console.error('Forced shutdown after timeout');
    process.exit(1);
  }, 30000);
});

// Handle unexpected errors
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled rejection at:', promise, 'reason:', reason);
  process.exit(1);
});
```

**What this does:**
1. **SIGTERM signal** → ECS sends this when stopping container
2. **Stop new requests** → `server.close()` stops accepting connections
3. **Finish in-flight requests** → Waits for current requests to complete
4. **Close MongoDB** → Prevents connection leak warnings
5. **Safety timeout** → Force exit after 30s if something hangs

**Why this matters:**
- Prevents "connection reset" errors during deploys
- Prevents database connection leaks
- Professional production behavior

---

#### Docker Build Commands

**Local development:**
```bash
# Build image
docker build -t voice-messages-backend .

# Run locally
docker run -p 3000:3000 --env-file .env voice-messages-backend

# Test health check
curl http://localhost:3000/health
```

**Production (AWS ECR):**
```bash
# Login to ECR
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin <account-id>.dkr.ecr.us-east-1.amazonaws.com

# Build for production
docker build -t voice-messages-backend:latest .

# Tag for ECR
docker tag voice-messages-backend:latest <account-id>.dkr.ecr.us-east-1.amazonaws.com/voice-messages-backend:latest

# Push to ECR
docker push <account-id>.dkr.ecr.us-east-1.amazonaws.com/voice-messages-backend:latest
```

---

### ECS Configuration

#### ✅ Decision Summary
- **CPU/Memory:** 0.25 vCPU / 512 MB (smallest Fargate size)
- **Tasks:** 1 task, no auto-scaling
- **Load Balancer:** Application Load Balancer (ALB)
- **Service Discovery:** No (only one service)

**Total cost: ~$23/month**
- ECS Fargate task: $7/month
- Application Load Balancer: $16/month

---

#### Task Configuration

**Resources:**
```yaml
CPU: 256 (0.25 vCPU)
Memory: 512 MB
```

**Why this is enough for MVP:**
- Node.js is memory-efficient (~100-200MB at rest)
- Your app is I/O-bound (waiting on MongoDB, S3, Firebase), not CPU-bound
- Handles <100 concurrent users comfortably
- Can scale up to 0.5 vCPU / 1 GB later if needed

**When to scale up:**
- Memory usage consistently >400MB (80% utilization)
- Response times >1 second
- CloudWatch shows CPU >70%

---

#### Task Count & Auto-Scaling

**MVP Configuration:**
- **Desired count:** 1 task
- **Minimum:** 1 task
- **Maximum:** 1 task
- **Auto-scaling:** Disabled

**Why single task for MVP:**
- Side project, not mission-critical
- Save money ($7/mo vs $14+/mo for 2 tasks)
- If container crashes, ECS restarts in ~30 seconds
- Acceptable downtime for MVP phase

**Post-MVP scaling options:**
```yaml
# When you need high availability
Desired: 2
Min: 2
Max: 4

# Auto-scaling policy (CPU-based)
Scale up when: CPU > 70% for 2 minutes
Scale down when: CPU < 30% for 5 minutes
```

---

#### Application Load Balancer (ALB)

**Configuration:**

**Listeners:**
- HTTP (port 80) → Redirect to HTTPS
- HTTPS (port 443) → Forward to ECS tasks

**Target Group:**
```yaml
Protocol: HTTP
Port: 3000
Health check path: /health
Health check interval: 30 seconds
Healthy threshold: 2
Unhealthy threshold: 3
Timeout: 5 seconds
```

**SSL Certificate:**
- Use AWS Certificate Manager (ACM) - FREE
- Request certificate for your domain (e.g., api.yourapp.com)
- ACM auto-renews certificates

**Why ALB is essential:**
- ✅ **HTTPS required:** iOS apps require secure API endpoints
- ✅ **Health checks:** Auto-restarts unhealthy containers
- ✅ **Future-proof:** Enables multiple tasks and path-based routing later
- ✅ **Free SSL:** AWS Certificate Manager provides free SSL certificates

**Cost:** ~$16/month (includes ~1 million requests)

---

#### Service Discovery

**Decision: Not needed for MVP**

**Why:**
- Only one service (monolithic backend)
- iOS app connects via public ALB URL
- No internal service-to-service communication

**When you'd need it:**
- Microservices architecture (post-MVP)
- Multiple services that need to communicate
- Separate transcription worker service

---

#### Networking Setup

**VPC Configuration:**
```yaml
VPC: Default VPC (or create new)
Subnets: 2+ public subnets (different availability zones)
Security Groups:
  - ALB security group:
      Inbound: 443 (HTTPS) from 0.0.0.0/0
      Outbound: 3000 to ECS tasks
  - ECS security group:
      Inbound: 3000 from ALB only
      Outbound: All (for MongoDB, S3, Firebase)
```

**Why 2+ subnets:**
- ALB requires subnets in 2+ availability zones
- Provides redundancy if one AZ goes down

---

#### ECS Task Definition (JSON)

```json
{
  "family": "voice-messages-backend",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "256",
  "memory": "512",
  "containerDefinitions": [
    {
      "name": "backend",
      "image": "<account-id>.dkr.ecr.us-east-1.amazonaws.com/voice-messages-backend:latest",
      "portMappings": [
        {
          "containerPort": 3000,
          "protocol": "tcp"
        }
      ],
      "environment": [
        { "name": "PORT", "value": "3000" },
        { "name": "NODE_ENV", "value": "production" }
      ],
      "secrets": [
        {
          "name": "MONGODB_URI",
          "valueFrom": "arn:aws:ssm:us-east-1:123456:parameter/prod/mongodb-uri"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/voice-messages-backend",
          "awslogs-region": "us-east-1",
          "awslogs-stream-prefix": "ecs"
        }
      },
      "healthCheck": {
        "command": ["CMD-SHELL", "curl -f http://localhost:3000/health || exit 1"],
        "interval": 30,
        "timeout": 5,
        "retries": 3,
        "startPeriod": 60
      }
    }
  ]
}
```

---

#### Deployment Process

**Initial Setup (One-time):**
1. Create ECR repository
2. Create ECS cluster
3. Create ALB + target group
4. Request SSL certificate in ACM
5. Create task definition
6. Create ECS service

**Continuous Deployment:**
```bash
# 1. Build new Docker image
docker build -t voice-messages-backend:latest .

# 2. Tag for ECR
docker tag voice-messages-backend:latest <account-id>.dkr.ecr.us-east-1.amazonaws.com/voice-messages-backend:latest

# 3. Push to ECR
docker push <account-id>.dkr.ecr.us-east-1.amazonaws.com/voice-messages-backend:latest

# 4. Update ECS service (triggers rolling deployment)
aws ecs update-service \
  --cluster voice-messages-cluster \
  --service voice-messages-service \
  --force-new-deployment
```

**What happens during deployment:**
1. ECS starts new task with new image
2. New task passes health checks
3. ALB starts sending traffic to new task
4. Old task drains connections (30 second timeout)
5. Old task shuts down gracefully (SIGTERM)
6. Zero-downtime deployment!

---

#### Monitoring Setup

**CloudWatch Logs:**
- Log group: `/ecs/voice-messages-backend`
- Retention: 7 days (MVP), 30 days (production)
- Auto-captured from `console.log()` statements

**CloudWatch Metrics (automatic):**
- CPU utilization
- Memory utilization
- Network in/out
- Task count

**CloudWatch Alarms (recommended):**
```yaml
# High memory usage
MemoryUtilization > 80% for 5 minutes → SNS notification

# Task stopped unexpectedly
TaskCount < 1 for 1 minute → SNS notification

# High error rate (requires custom metric)
5xx errors > 10 per minute → SNS notification
```

---

#### Cost Breakdown

**Monthly costs (MVP):**
```
ECS Fargate:
- 0.25 vCPU: $0.04048/hour × 730 hours = $29.55/month
- 512 MB: $0.004445/GB-hour × 0.5 GB × 730 hours = $1.62/month
- Total Fargate: ~$7/month

Application Load Balancer:
- Fixed: $0.0225/hour × 730 hours = $16.43/month
- LCU charges: ~$0.50-2/month (low traffic)
- Total ALB: ~$16-18/month

Data Transfer:
- First 100 GB free
- Minimal for MVP: ~$0-1/month

Total: ~$23-26/month
```

**Post-MVP with 2 tasks:** ~$30/month (double ECS cost)

**Comparison to alternatives:**
- Heroku (1 dyno): $7/month (no HTTPS, shared infra)
- Render: $7/month (no load balancer, 512MB)
- Railway: $5/month (resource-limited)
- **ECS Fargate: $23/month but production-ready with HTTPS, health checks, auto-restart**

---

## Monitoring & Logging

### ✅ Decision Summary
- **Monitoring:** CloudWatch only (no Datadog/New Relic)
- **Metrics:** Built-in only (CPU, memory, task count)
- **Alerting:** Basic email alerts via SNS
- **Logging format:** Structured JSON
- **Log retention:** 7 days
- **PII handling:** Never log phone numbers or sensitive data

---

### CloudWatch Metrics (Built-in)

**Automatic metrics from ECS:**
- CPU utilization (%)
- Memory utilization (%)
- Network in/out (bytes)
- Task count

**Automatic metrics from ALB:**
- Request count
- Target response time
- HTTP 4xx/5xx errors
- Active connection count

**Why built-in metrics are enough for MVP:**
- Free (included in ECS/ALB pricing)
- Cover all critical performance indicators
- Custom metrics cost $0.30/metric/month (not worth it yet)

**Post-MVP custom metrics:**
- Messages sent per day
- Play All usage count
- Average message duration
- Push notification delivery rate

---

### CloudWatch Alarms

**Set up basic email alerts:**

```yaml
# High memory usage
Alarm: MemoryUtilization > 80%
Period: 5 minutes
Action: Send email via SNS

# Task stopped unexpectedly
Alarm: TaskCount < 1
Period: 1 minute
Action: Send email via SNS

# High error rate
Alarm: ALB 5xx errors > 10
Period: 5 minutes
Action: Send email via SNS

# High response time
Alarm: Target response time > 2 seconds
Period: 5 minutes
Action: Send email via SNS (warning, not critical)
```

**SNS Topic setup:**
```bash
# Create SNS topic
aws sns create-topic --name voice-messages-alerts

# Subscribe your email
aws sns subscribe \
  --topic-arn arn:aws:sns:us-east-1:123456:voice-messages-alerts \
  --protocol email \
  --notification-endpoint your-email@example.com
```

---

### Structured JSON Logging

**Logger utility (src/utils/logger.ts):**

```typescript
export const logger = {
  info: (message: string, metadata?: Record<string, any>) => {
    console.log(JSON.stringify({
      level: 'info',
      message,
      timestamp: new Date().toISOString(),
      ...metadata
    }));
  },

  error: (message: string, error?: Error, metadata?: Record<string, any>) => {
    console.error(JSON.stringify({
      level: 'error',
      message,
      error: error?.message,
      stack: error?.stack,
      timestamp: new Date().toISOString(),
      ...metadata
    }));
  },

  warn: (message: string, metadata?: Record<string, any>) => {
    console.warn(JSON.stringify({
      level: 'warn',
      message,
      timestamp: new Date().toISOString(),
      ...metadata
    }));
  }
};
```

**Usage examples:**

```typescript
// ✅ Good: Structured, no PII
logger.info('User authenticated', {
  userID: user.userID,
  method: 'firebase'
});

// ✅ Good: Error logging with context
logger.error('Message creation failed', error, {
  groupID: group.groupID,
  duration: duration
});

// ❌ Bad: Logging PII
logger.info('User registered', {
  phoneNumber: '+1234567890'  // NEVER LOG PHONE NUMBERS
});
```

---

### PII Handling Rules

**NEVER log:**
- ❌ Phone numbers
- ❌ Full names (if added later)
- ❌ Device tokens
- ❌ JWT tokens
- ❌ Firebase tokens
- ❌ Audio file URLs (contains user content)

**Safe to log:**
- ✅ User IDs (UUIDs)
- ✅ Group IDs
- ✅ Message IDs
- ✅ HTTP status codes
- ✅ Error messages (without user data)
- ✅ Durations, counts, timestamps

**Request logging middleware:**

```typescript
app.use((req, res, next) => {
  const start = Date.now();

  res.on('finish', () => {
    logger.info('API request', {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration: Date.now() - start,
      userID: req.user?.userID,  // ✅ ID only, not phone
      ip: req.ip
    });
  });

  next();
});
```

---

### CloudWatch Logs

**Configuration:**
- Log group: `/ecs/voice-messages-backend`
- Retention: 7 days (free tier)
- Cost: Free tier includes 5GB ingestion + 5GB storage

**Querying with CloudWatch Logs Insights:**

```sql
-- Find all errors
fields @timestamp, level, message, error
| filter level = "error"
| sort @timestamp desc
| limit 20

-- Find slow requests
fields @timestamp, message, metadata.duration
| filter message = "API request"
| filter metadata.duration > 1000
| sort metadata.duration desc

-- Count requests by endpoint
fields metadata.path
| filter message = "API request"
| stats count() by metadata.path
```

**Post-MVP:** Increase retention to 30 days (~$3/month)

---

## Security Considerations

### ✅ Decision Summary
- **HTTPS:** Yes, via ALB with free SSL certificate
- **S3 Encryption:** Yes, encryption at rest enabled
- **Input validation:** Zod validation on all endpoints
- **CORS:** Yes, configured for iOS app
- **API Key:** No, JWT is sufficient
- **Rate Limiting:** No for MVP (Firebase handles auth rate limiting)

---

### Data Security (MVP)

#### ✅ HTTPS Only

**Implementation:**
- ALB terminates HTTPS (port 443)
- Free SSL certificate from AWS Certificate Manager
- HTTP (port 80) redirects to HTTPS
- iOS app enforces HTTPS (App Transport Security)

**ALB Listener configuration:**
```yaml
Listeners:
  - Port: 80 (HTTP)
    Action: Redirect to HTTPS
  - Port: 443 (HTTPS)
    SSL Certificate: ACM certificate
    Action: Forward to ECS target group
```

---

#### ✅ S3 Encryption at Rest

**Enable in S3 bucket settings:**
```bash
aws s3api put-bucket-encryption \
  --bucket voice-messages-prod \
  --server-side-encryption-configuration '{
    "Rules": [{
      "ApplyServerSideEncryptionByDefault": {
        "SSEAlgorithm": "AES256"
      }
    }]
  }'
```

**Why:**
- Free (no extra cost)
- Protects audio files at rest
- Automatic encryption/decryption
- Meets basic compliance requirements

**S3 presigned URLs:**
- 15 minute expiration (already decided)
- Short-lived access prevents URL sharing
- Each upload gets unique URL

---

#### ✅ Input Validation (Zod)

**Already covered in API Endpoints section:**
- Zod validates all request bodies
- Type checking prevents injection
- Sanitizes inputs automatically

**MongoDB injection protection:**
```typescript
// ✅ Safe: Mongoose + Zod prevent injection
const user = await User.findOne({ userID: validatedUserID });

// ❌ Would be unsafe without validation
const user = await User.findOne({ userID: req.body.userID }); // Raw input
```

**Why Zod + Mongoose = Safe:**
- Zod validates types (string, number, etc.)
- Mongoose parameterizes queries (no string interpolation)
- No need for additional sanitization

---

#### ✅ File Upload Validation

**Presigned URL generation validates:**
```typescript
const uploadSchema = z.object({
  duration: z.number().min(1).max(300), // 1-300 seconds
  contentType: z.enum(['audio/m4a', 'audio/mp4', 'audio/mpeg']) // Only audio
});

// Generate presigned URL only if valid
const { duration, contentType } = uploadSchema.parse(req.body);
const url = await s3.getSignedUrl('putObject', {
  Bucket: 'voice-messages',
  Key: `${uuid()}.m4a`,
  Expires: 900, // 15 minutes
  ContentType: contentType,
  ContentLength: 10 * 1024 * 1024 // Max 10MB
});
```

**S3 bucket policy enforces:**
- Max file size: 10MB
- Only audio MIME types
- Presigned URL required (no public uploads)

---

### Access Control (MVP)

#### ✅ JWT Token Validation

**Already documented in Authentication & Authorization section:**

```typescript
// JWT middleware on all protected routes
app.use('/groups', authenticateJWT);
app.use('/messages', authenticateJWT);
app.use('/notifications', authenticateJWT);

async function authenticateJWT(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: "No token provided" });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { userID: decoded.userID, phoneNumber: decoded.phoneNumber };
    next();
  } catch (error) {
    return res.status(401).json({ error: "Invalid token" });
  }
}
```

---

#### ✅ Group Membership Verification

**Check membership before any group operation:**

```typescript
async function checkGroupMembership(userID, groupID) {
  const group = await Group.findOne({ groupID });
  if (!group) {
    throw { statusCode: 404, code: 'GROUP_NOT_FOUND', message: 'Group not found' };
  }

  const isMember = group.members.some(m => m.userID === userID);
  if (!isMember) {
    throw { statusCode: 403, code: 'NOT_GROUP_MEMBER', message: 'Not a member of this group' };
  }

  return group;
}
```

**Used in all group endpoints:**
- GET /groups/:id
- GET /groups/:id/messages
- POST /messages
- PUT /groups/:id/members

---

#### ✅ CORS Configuration

**Configure for iOS app:**

```typescript
import cors from 'cors';

app.use(cors({
  origin: [
    'http://localhost:3000', // Local development
    'capacitor://localhost', // iOS app (if using Capacitor)
    'ionic://localhost'      // iOS app (if using Ionic)
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
```

**For native iOS app (not web-based):**
- CORS not strictly needed (iOS doesn't enforce CORS)
- But good practice to configure anyway
- Update origins when you get production domain

---

#### ✅ IAM Roles (Principle of Least Privilege)

**ECS Task Role permissions:**

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject"
      ],
      "Resource": "arn:aws:s3:::voice-messages-prod/*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "sns:Publish"
      ],
      "Resource": "arn:aws:sns:us-east-1:123456:*"
    }
  ]
}
```

**What this role CANNOT do:**
- ❌ Delete S3 objects (not needed)
- ❌ List all S3 buckets (too broad)
- ❌ Access other AWS services
- ❌ Modify IAM roles

**ECS Execution Role permissions:**
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "ecr:GetAuthorizationToken",
        "ecr:BatchCheckLayerAvailability",
        "ecr:GetDownloadUrlForLayer",
        "ecr:BatchGetImage",
        "logs:CreateLogStream",
        "logs:PutLogEvents"
      ],
      "Resource": "*"
    }
  ]
}
```

---

### Security Checklist (MVP)

**✅ Completed:**
- [x] HTTPS only via ALB
- [x] S3 encryption at rest
- [x] JWT token validation on protected routes
- [x] Zod input validation on all endpoints
- [x] Group membership verification
- [x] S3 presigned URLs (15 min expiration)
- [x] File upload validation (size, type, duration)
- [x] CORS configuration
- [x] IAM least privilege roles
- [x] PII not logged
- [x] Firebase handles auth rate limiting

**⏸️ Skipped for MVP (Post-MVP):**
- [ ] Rate limiting (AWS API Gateway later)
- [ ] Web Application Firewall (WAF)
- [ ] DDoS protection (AWS Shield)
- [ ] Audit logging (CloudTrail)
- [ ] Secrets rotation (AWS Secrets Manager)
- [ ] Penetration testing

**Why MVP security is sufficient:**
- Small user base (<100 users)
- Phone verification via Firebase (prevents fake accounts)
- JWT prevents unauthorized API access
- S3 presigned URLs prevent unauthorized uploads
- All critical security measures in place

**When to add more security:**
- After MVP launch with real users
- If you get security-conscious users
- Before public launch
- If you add payment processing

---

## Open Questions Summary

### All Decisions Made ✅

**Architecture & Stack:**
1. ✅ **Auth:** Firebase Authentication + custom JWT (30-day expiration)
2. ✅ **Deployment:** Monolithic Express app on single ECS Fargate task
3. ✅ **Database:** MongoDB Atlas (managed, no Redis)
4. ✅ **Language:** TypeScript with strict mode
5. ✅ **Validation:** Zod (TypeScript-native with automatic type inference)
6. ✅ **ORM/ODM:** Mongoose (best for MongoDB with nested arrays)

**API Design:**
7. ✅ **API Endpoints:** Single POST /auth, no admin role, Play All focus
8. ✅ **Data Models:** Simplified schemas, transcript field as null (future-proof)
9. ✅ **API Versioning:** No versioning for MVP
10. ✅ **Rate Limiting:** No rate limiting for MVP (Firebase handles auth)

**Testing:**
11. ✅ **Testing:** Critical path integration tests only (12 tests total)
12. ✅ **Test Gatekeeper:** Strict Test Justification Template required

**Deployment:**
13. ✅ **Docker Build:** Single-stage build with node:20-slim
14. ✅ **Health Check:** GET /health endpoint with database ping
15. ✅ **Graceful Shutdown:** SIGTERM handler with 30s timeout
16. ✅ **ECS Resources:** 0.25 vCPU / 512 MB (1 task, no auto-scaling)
17. ✅ **Load Balancer:** Application Load Balancer with HTTPS
18. ✅ **Service Discovery:** No (monolithic architecture)

**Environment & Config:**
19. ✅ **Environment Config:** Simple .env + ECS environment variables (no Secrets Manager)
20. ✅ **Firebase Config:** 3 separate env vars (project ID, private key, client email)
21. ✅ **APNs Config:** Environment variables (key ID, team ID, key)

**Monitoring & Logging:**
22. ✅ **Monitoring:** CloudWatch only (no Datadog/New Relic)
23. ✅ **Metrics:** Built-in only (CPU, memory, ALB stats)
24. ✅ **Alerting:** Email alerts via SNS (memory, errors, response time)
25. ✅ **Logging Format:** Structured JSON with PII handling rules
26. ✅ **Log Retention:** 7 days (free tier)
27. ✅ **PII Handling:** Never log phone numbers, tokens, or sensitive data

**Security:**
28. ✅ **HTTPS:** Via ALB with free SSL certificate
29. ✅ **S3 Encryption:** Encryption at rest enabled (AES256)
30. ✅ **CORS:** Configured for iOS app origins
31. ✅ **API Key:** No (JWT is sufficient)
32. ✅ **IAM Roles:** Least privilege (S3 read/write, SNS publish only)

---

### Post-MVP Features ❌

**Transcription:**
- ❌ Job queue (SQS)
- ❌ Lambda vs ECS worker
- ❌ OpenAI Whisper integration

**Performance & Scale:**
- ❌ Redis caching layer
- ❌ Multiple ECS tasks with auto-scaling
- ❌ Multi-stage Docker build
- ❌ Custom CloudWatch metrics

**Security & Compliance:**
- ❌ Rate limiting (AWS API Gateway or express-rate-limit)
- ❌ AWS Secrets Manager
- ❌ Web Application Firewall (WAF)
- ❌ DDoS protection (AWS Shield)
- ❌ Audit logging (CloudTrail)
- ❌ Penetration testing

**API Evolution:**
- ❌ API versioning (URL-based /v1/, /v2/)
- ❌ API documentation (Swagger/OpenAPI)

---

### MVP Cost Summary

**Monthly infrastructure costs:**
```
ECS Fargate (0.25 vCPU / 512 MB):     $7/month
Application Load Balancer:            $16/month
MongoDB Atlas (free tier or paid):    $0-25/month
S3 storage (audio files):             $1-5/month
Data transfer (first 100GB free):     $0-1/month
CloudWatch Logs (7-day retention):    $0 (free tier)

Total: ~$25-50/month
```

**Why this is production-ready:**
- HTTPS with free SSL
- Health checks and auto-restart
- Structured logging
- Email alerts for issues
- All security measures in place
- Scales to ~100 users

---

## Next Steps

### Phase 1: Backend Implementation

**✅ Architecture Complete** - All 32 decisions documented

**Ready to build:**

1. **Set up project structure**
   - Initialize TypeScript project
   - Install dependencies (Express, Mongoose, Zod, Firebase Admin, AWS SDK)
   - Create folder structure (models, routes, middleware, services, utils)
   - Add Dockerfile and docker-compose.yml

2. **Implement core features** (in order)
   - Health check endpoint (GET /health)
   - Authentication (POST /auth with Firebase)
   - JWT middleware
   - User model (Mongoose schema)
   - Group CRUD (5 endpoints)
   - Message endpoints (5 endpoints)
   - Push notifications (1 endpoint)

3. **Write tests**
   - Set up Jest + supertest + mongodb-memory-server
   - Write 12 integration tests (critical paths only)
   - Use Test Justification Template for any additions

4. **Deploy to AWS**
   - Create ECR repository
   - Build and push Docker image
   - Set up ECS Fargate cluster
   - Configure ALB with HTTPS
   - Set up CloudWatch alarms + SNS
   - Configure environment variables

5. **Validate MVP**
   - Test all endpoints with Postman
   - Verify health checks working
   - Check CloudWatch logs
   - Test push notifications
   - Verify 48-hour message expiration

---

### iOS Architecture (Next)

After backend is deployed, work on:
- `Phase0B-iOS-Architecture.md` alignment with MVP scope
- SwiftUI architecture decisions
- AVQueuePlayer implementation for Play All
- Firebase Authentication integration
- API client with JWT handling

---

**Last Updated:** November 12, 2025
