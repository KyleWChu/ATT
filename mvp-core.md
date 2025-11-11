# Voice Messaging App - MVP Core Architecture
## Essential Features to Launch

---

## Executive Summary

A mobile application enabling **voice-only group communication** with these MVP features:

- **Asynchronous voice messages** (record and send)
- **2-day message expiration** (automatic deletion after 48 hours)
- **Automatic transcription** for accessibility and search
- **Group-based** organization
- **Play All mode** - Continuous playback of unheard messages
- **Simple push notifications** - No WebSocket complexity

**Target Timeline: 8-10 weeks**

---

## Core MVP Features

### Must-Have for Launch
1. ✅ Voice recording (up to 5 minutes)
2. ✅ Asynchronous playback (individual messages)
3. ✅ **"Play All"** - Continuous playback of unheard messages
4. ✅ 48-hour auto-expiration
5. ✅ Automatic transcription (background, non-blocking)
6. ✅ Group creation and messaging
7. ✅ Unlimited replays (within 2 days)
8. ✅ Push notifications (APNs, simple)
9. ✅ Pull-to-refresh for new messages

### Explicitly NOT in MVP
❌ WebSocket/real-time connections
❌ Typing indicators
❌ Read receipts
❌ Message threading
❌ Playback speed control
❌ Waveform visualization
❌ Search functionality
❌ Background audio (lock screen controls)
❌ Smart ordering algorithms
❌ Message forwarding

---

## System Architecture

### High-Level Components

```
┌─────────────┐
│  iOS App    │
│  (Swift)    │
└──────┬──────┘
       │
       │ REST API + APNs
       │
┌──────▼──────┐     ┌──────────────┐
│   API       │────▶│  Transcription│
│   Gateway   │     │  Service      │
└──────┬──────┘     └──────────────┘
       │
       ├────────┬────────┬─────────┐
       │        │        │         │
┌──────▼───┐ ┌─▼─────┐ ┌▼──────┐ ┌▼──────┐
│ Database │ │Storage│ │ APNs  │ │Cache  │
│(Messages)│ │ (S3)  │ │       │ │(Redis)│
└──────────┘ └───────┘ └───────┘ └───────┘
```

---

## Data Models

### User
```json
{
  "userID": "uuid",
  "phoneNumber": "string",
  "displayName": "string",
  "deviceTokens": [
    {
      "token": "apns-token",
      "platform": "ios",
      "registeredAt": "timestamp"
    }
  ],
  "createdAt": "timestamp"
}
```

### Group
```json
{
  "groupID": "uuid",
  "name": "string",
  "createdBy": "userID",
  "members": [
    {
      "userID": "uuid",
      "role": "admin|member",
      "joinedAt": "timestamp"
    }
  ],
  "createdAt": "timestamp"
}
```

### VoiceMessage
```json
{
  "messageID": "uuid",
  "groupID": "uuid",
  "senderID": "uuid",
  "audioURL": "string (signed URL, 48h expiration)",
  "duration": "integer (seconds)",
  "timestamp": "timestamp",
  "expiresAt": "timestamp (created + 48 hours)",
  "transcript": {
    "text": "string",
    "status": "pending|completed|failed"
  },
  "playedBy": ["userID1", "userID2"]
}
```

---

## Core User Flows

### 1. Send Voice Message
```
1. User taps record button in group
2. Records voice message (up to 5 min)
3. Taps send
4. App compresses audio locally (AAC ~32kbps)
5. Upload to S3 → get signed URL
6. Create message record in database
7. Trigger transcription job (async)
8. Send push notifications to group members
9. Done
```

### 2. Play Individual Message
```
1. User opens group
2. Sees list of messages with sender/duration
3. Taps message to play
4. Download audio if not cached
5. Play with AVAudioPlayer
6. Show transcript below player
7. Mark as played in database
```

### 3. Play All Messages (Key Feature!)
```
1. User opens group
2. Badge shows "5 new messages"
3. Prominent "▶ Play All (8 min)" button
4. User taps Play All
5. Fetch unheard messages (chronological order)
6. Download first 2-3 messages immediately
7. Create AVQueuePlayer with all messages
8. Start playback - auto-advance between messages
9. Brief 0.5s pause between messages
10. Show "Playing message 3 of 5"
11. Mark each as played when it finishes
12. User can skip forward/back or stop
```

---

## Technical Implementation

### iOS Client (Swift + SwiftUI)

**Key Components:**
- AVAudioRecorder for recording
- AVAudioPlayer for individual playback
- AVQueuePlayer for Play All mode
- URLSession for API calls
- UserNotifications for push

**File Structure:**
```
/VoiceApp
  /Models
    - User.swift
    - Group.swift
    - VoiceMessage.swift
  /Views
    - GroupListView.swift
    - GroupChatView.swift
    - RecordingView.swift
    - PlayAllView.swift
  /ViewModels
    - GroupViewModel.swift
    - MessageViewModel.swift
    - PlayAllViewModel.swift
  /Services
    - APIClient.swift
    - AudioRecorder.swift
    - AudioPlayer.swift
    - NotificationManager.swift
```

**Play All Implementation:**
```swift
class PlayAllViewModel: ObservableObject {
    private var queuePlayer: AVQueuePlayer?
    private var messages: [VoiceMessage] = []
    
    @Published var currentIndex: Int = 0
    @Published var isPlaying: Bool = false
    @Published var totalCount: Int = 0
    
    func playAll(messages: [VoiceMessage]) {
        self.messages = messages
        self.totalCount = messages.count
        
        // Create player items
        let items = messages.map { AVPlayerItem(url: $0.audioURL) }
        queuePlayer = AVQueuePlayer(items: items)
        
        // Observe when messages finish
        NotificationCenter.default.addObserver(
            forName: .AVPlayerItemDidPlayToEndTime,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.onMessageFinished()
        }
        
        queuePlayer?.play()
        isPlaying = true
    }
    
    func skipForward() {
        queuePlayer?.advanceToNextItem()
        currentIndex += 1
    }
    
    func stop() {
        queuePlayer?.pause()
        queuePlayer = nil
        isPlaying = false
    }
    
    private func onMessageFinished() {
        currentIndex += 1
        
        // Mark as played
        let message = messages[currentIndex - 1]
        APIClient.markAsPlayed(messageID: message.id)
        
        // Check if done
        if currentIndex >= totalCount {
            stop()
        }
    }
}
```

### Backend (Node.js + Express)

**Core Services:**
1. **Auth Service** - Firebase phone verification + JWT issuance
2. **Group Service** - CRUD for groups and membership
3. **Message Service** - Message metadata and delivery
4. **Storage Service** - S3 integration for audio files
5. **Transcription Service** - Queue-based Whisper API calls
6. **Notification Service** - APNs push notifications

**API Endpoints (MVP):**
```
POST   /auth/register          # Exchange Firebase token for JWT
POST   /auth/login             # Exchange Firebase token for JWT

GET    /groups
POST   /groups
GET    /groups/:id
POST   /groups/:id/members

POST   /messages/upload          # Get signed S3 URL
POST   /messages                 # Create message record
GET    /groups/:id/messages      # Get all messages
GET    /groups/:id/unheard       # For Play All
PUT    /messages/:id/played      # Mark as played

POST   /notifications/register   # Register device token
```

**Key Backend Code:**

**Message Creation:**
```javascript
router.post('/messages', async (req, res) => {
  const { groupID, senderID, audioURL, duration } = req.body;
  
  // Create message
  const message = await Message.create({
    groupID,
    senderID,
    audioURL,
    duration,
    expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
    transcript: { status: 'pending' }
  });
  
  // Queue transcription job
  await transcriptionQueue.add({ messageID: message.id, audioURL });
  
  // Send notifications
  const group = await Group.findById(groupID).populate('members');
  await sendNotifications(message, group);
  
  res.json({ message });
});
```

**Unheard Messages (for Play All):**
```javascript
router.get('/groups/:groupID/unheard', async (req, res) => {
  const { userID } = req.query;
  
  // Get all messages in group
  const messages = await Message.find({
    groupID: req.params.groupID,
    expiresAt: { $gt: new Date() }
  }).sort({ timestamp: 1 }); // Chronological (oldest first)
  
  // Filter to unheard
  const unheard = messages.filter(m => !m.playedBy.includes(userID));
  
  res.json({
    messages: unheard,
    totalCount: unheard.length,
    totalDuration: unheard.reduce((sum, m) => sum + m.duration, 0)
  });
});
```

**Push Notifications:**
```javascript
async function sendNotifications(message, group) {
  const sender = await User.findById(message.senderID);
  
  // Get recipients (all members except sender)
  const recipients = group.members.filter(
    m => m.userID.toString() !== message.senderID.toString()
  );
  
  // Collect device tokens
  const tokens = [];
  for (let recipient of recipients) {
    const user = await User.findById(recipient.userID);
    tokens.push(...user.deviceTokens.map(dt => dt.token));
  }
  
  // Create notification
  const notification = {
    aps: {
      alert: {
        title: sender.displayName,
        body: message.transcript.text || "Sent a voice message"
      },
      sound: "default",
      badge: 1
    },
    data: {
      messageID: message.id,
      groupID: message.groupID,
      type: "new_message"
    }
  };
  
  // Send via APNs
  await apnsClient.send(notification, tokens);
}
```

---

## Storage Architecture

### Audio Files (S3)
```
Bucket: voice-messages-prod
Path: /{groupID}/{messageID}.aac
Lifecycle: Delete after 2 days
Access: Signed URLs (48-hour expiration)
CDN: CloudFront for fast delivery
```

**File Upload Flow:**
```
1. Client requests upload URL
   POST /messages/upload
   
2. Server generates signed S3 URL (48h expiration)
   Returns: { uploadURL, audioURL }
   
3. Client uploads directly to S3
   PUT to uploadURL
   
4. Client creates message record
   POST /messages with audioURL
```

### Database (MongoDB)

**Collections:**
- `users` - User accounts and device tokens
- `groups` - Group info and membership
- `messages` - Message metadata and transcripts

**Indexes:**
```javascript
// Messages
messages.createIndex({ groupID: 1, timestamp: -1 });
messages.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL

// Groups
groups.createIndex({ 'members.userID': 1 });
```

---

## Message Expiration System

### 48-Hour TTL Implementation

**Database TTL:**
```javascript
// MongoDB automatically deletes documents where expiresAt < now
messageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
```

**S3 Lifecycle Policy:**
```json
{
  "Rules": [
    {
      "Id": "DeleteAfter2Days",
      "Status": "Enabled",
      "Expiration": {
        "Days": 2
      }
    }
  ]
}
```

**Client-Side Display:**
```swift
func timeRemaining(for message: VoiceMessage) -> String {
    let remaining = message.expiresAt.timeIntervalSinceNow
    let hours = Int(remaining / 3600)
    
    if hours < 6 {
        return "Expiring in \(hours)h"
    } else if hours < 24 {
        return "\(hours)h remaining"
    } else {
        let days = hours / 24
        return "\(days)d remaining"
    }
}
```

---

## Transcription Service

### Simple Queue-Based Architecture

**Technologies:**
- OpenAI Whisper API (~$0.006/minute)
- RabbitMQ or AWS SQS for job queue
- Worker processes to handle transcription

**Flow:**
```
1. Message created → Add job to queue
2. Worker picks up job
3. Download audio from S3
4. Send to Whisper API
5. Get transcript back
6. Update message in database
7. Done (non-blocking for user)
```

**Worker Code:**
```javascript
transcriptionQueue.process(async (job) => {
  const { messageID, audioURL } = job.data;
  
  try {
    // Download audio
    const audioBuffer = await downloadFile(audioURL);
    
    // Send to Whisper
    const transcript = await openai.audio.transcriptions.create({
      file: audioBuffer,
      model: "whisper-1"
    });
    
    // Update message
    await Message.findByIdAndUpdate(messageID, {
      'transcript.text': transcript.text,
      'transcript.status': 'completed'
    });
  } catch (error) {
    await Message.findByIdAndUpdate(messageID, {
      'transcript.status': 'failed'
    });
  }
});
```

---

## Push Notification System

### APNs Integration (No WebSockets Needed!)

**Why Push-Only for MVP:**
- ✅ Simple to implement
- ✅ Works when app is closed
- ✅ No server infrastructure for persistent connections
- ✅ Free (APNs is free)
- ✅ Reliable delivery (1-5 seconds)
- ✅ Good enough for asynchronous messaging

**Setup:**
```javascript
const apn = require('apn');

const apnsClient = new apn.Provider({
  token: {
    key: process.env.APNS_KEY,
    keyId: process.env.APNS_KEY_ID,
    teamId: process.env.APNS_TEAM_ID
  },
  production: true
});
```

**When App is Open:**
Simple solution: **Pull-to-refresh** or **15-second polling**
```swift
// Optional: Simple polling when viewing a group
Timer.scheduledTimer(withTimeInterval: 15.0, repeats: true) { [weak self] _ in
    if self?.isViewingGroup == true {
        self?.fetchNewMessages()
    }
}
```

---

## Development Timeline (8-10 Weeks)

### Week 1-2: Foundation
- [ ] Set up iOS project (SwiftUI)
- [ ] Set up backend (Node.js + Express)
- [ ] Set up MongoDB
- [ ] Set up S3 bucket
- [ ] User authentication (phone number)
- [ ] Basic API structure

### Week 3-4: Core Recording & Playback
- [ ] Voice recording with AVAudioRecorder
- [ ] Audio compression
- [ ] S3 upload flow
- [ ] Individual message playback
- [ ] Message list UI
- [ ] Group creation and management

### Week 5-6: Play All & Notifications
- [ ] Play All implementation (AVQueuePlayer)
- [ ] Play All UI with progress
- [ ] APNs setup
- [ ] Push notification sending
- [ ] Device token registration
- [ ] Notification handling in app

### Week 7: Transcription & Expiration
- [ ] Whisper API integration
- [ ] Transcription queue workers
- [ ] Display transcripts in UI
- [ ] 48-hour TTL implementation
- [ ] Expiration countdown UI

### Week 8: Polish & Testing
- [ ] Error handling
- [ ] Loading states
- [ ] Offline handling
- [ ] Beta testing
- [ ] Bug fixes

### Week 9-10: Launch Prep
- [ ] App Store submission
- [ ] Production infrastructure
- [ ] Monitoring setup
- [ ] Final testing
- [ ] Launch! 🚀

---

## Technical Stack

### iOS
- **Language:** Swift 5.9+
- **UI:** SwiftUI
- **Audio:** AVFoundation
- **Networking:** URLSession
- **Storage:** UserDefaults (minimal state)
- **Notifications:** UserNotifications + APNs

### Backend
- **Runtime:** Node.js 18+
- **Framework:** Express
- **Database:** MongoDB
- **Storage:** AWS S3
- **Queue:** RabbitMQ or AWS SQS
- **Transcription:** OpenAI Whisper API
- **Auth:** Firebase Authentication (phone verification)
- **Push:** node-apn library

### Infrastructure
- **Hosting:** AWS (EC2 or ECS)
- **CDN:** CloudFront
- **Monitoring:** Basic logging + Sentry

---

## Cost Estimates (10,000 Users)

### Monthly Costs
| Service | Cost |
|---------|------|
| S3 Storage (50GB) | $1-2 |
| CloudFront (CDN) | $120 |
| EC2/Hosting | $100 |
| MongoDB Atlas | $60 |
| Transcription (Whisper) | $200 |
| APNs | $0 (free) |
| **Total** | **~$480/month** |

**Per User Cost:** $0.048/month (~5 cents)

---

## Success Metrics

### Key Performance Indicators (KPIs)
- Daily Active Users (DAU)
- Messages sent per user per day
- "Play All" usage rate (target: >50%)
- Average session duration
- User retention (D1, D7, D30)
- App crash rate (<1%)
- Upload success rate (>99%)
- Push notification delivery rate (>95%)

---

## MVP Launch Checklist

### Technical
- [ ] Users can register/login
- [ ] Users can create groups
- [ ] Users can record and send voice messages
- [ ] Voice messages expire after 48 hours
- [ ] Messages are transcribed automatically
- [ ] Users receive push notifications for new messages
- [ ] Users can play individual messages
- [ ] Users can use "Play All" for continuous playback
- [ ] App handles offline/poor network gracefully
- [ ] All audio plays correctly on iOS

### Product
- [ ] Onboarding flow
- [ ] Group invitation flow (contacts)
- [ ] Clear expiration indicators
- [ ] Error messages are helpful
- [ ] App feels fast and responsive

### Operational
- [ ] Monitoring and logging
- [ ] Error tracking (Sentry)
- [ ] Database backups
- [ ] S3 lifecycle policies active
- [ ] App Store listing ready

---

## Key MVP Decisions

### What Makes This Viable

**1. No WebSockets**
- Push notifications are good enough for async messaging
- Saves weeks of development time
- Lower infrastructure costs

**2. Simple Chronological Ordering**
- Play All uses basic timestamp sorting
- No AI/ML needed
- Always predictable and correct

**3. No Real-Time Features**
- No typing indicators
- No presence (who's online)
- Keeps scope tight

**4. Transcription is Best-Effort**
- Non-blocking (messages playable immediately)
- Failures don't break the experience
- Can improve accuracy later

**5. 48-Hour Expiration**
- Simplifies storage and costs
- Clear user expectation
- Can extend later if needed

### What We're Deliberately Skipping

These are good ideas but NOT for MVP:
- Message threading/replies
- Search functionality
- Playback speed control
- Waveform visualization
- Background audio (lock screen)
- Smart ordering algorithms
- Message forwarding
- Voice effects/filters
- Multiple audio quality options

**Philosophy:** Ship the core experience fast. Add features based on real user feedback.

---

## Next Steps

1. **Week 1:** Set up development environment
2. **Week 1:** Create basic wireframes/mockups
3. **Week 2:** Start iOS and backend development in parallel
4. **Week 4:** Have basic recording/playback working
5. **Week 6:** Have Play All working
6. **Week 8:** Beta testing with friends
7. **Week 10:** Submit to App Store
8. **Week 12:** Launch! 🎉

---

*Document Version: 1.0*  
*MVP Core Architecture*  
*Last Updated: November 10, 2025*
