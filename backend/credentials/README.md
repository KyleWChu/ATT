# Backend Credentials

This directory contains sensitive credentials that should NEVER be committed to version control.

## Required Files

### 1. Firebase Service Account Key
**Filename:** `firebase-service-account.json`
**Purpose:** Allows the backend to verify Firebase ID tokens and interact with Firebase services

**How to obtain:**
1. Go to Firebase Console: https://console.firebase.google.com/
2. Select your project
3. Go to Project Settings (gear icon) → Service accounts tab
4. Click "Generate new private key"
5. Rename the downloaded file to `firebase-service-account.json`
6. Place it in this directory

**Current project:** `att-voice-messaging-793d8`
**Downloaded file:** `att-voice-messaging-793d8-firebase-adminsdk-fbsvc-8ca8b5ea97.json`

### 2. MongoDB Atlas Connection String
**Storage:** Environment variable only (not a file)
**Purpose:** Connects the backend to MongoDB Atlas database for storing users, groups, and messages

**How to obtain:**
1. Go to MongoDB Atlas: https://cloud.mongodb.com/
2. Log in to your account
3. Navigate to your cluster (Cluster0)
4. Click "Connect" button → "Drivers"
5. Select driver: Node.js, Version: 6.7 or later
6. Copy the connection string and modify:
   - Replace `<password>` with your database user password
   - Add `/att-voice-messaging` before the `?` (database name)

**Current cluster:** `cluster0.mrg6yoc.mongodb.net`
**Region:** AWS us-east-1 (N. Virginia)
**Database name:** `att-voice-messaging`
**Database user:** `att-backend`

**Connection string format:**
```
mongodb+srv://att-backend:<password>@cluster0.mrg6yoc.mongodb.net/att-voice-messaging?appName=Cluster0
```

**Security configuration:**
- IP Whitelist: `0.0.0.0/0` (all IPs) - **DEVELOPMENT ONLY**
- ⚠️ **Production:** Must restrict to AWS ECS IPs only (Task #68-70 in deployment phase)

## Security Notes

- These files and connection strings are listed in `.gitignore` and will NOT be tracked by git
- Never share credentials publicly or commit them to the repository
- If credentials are compromised, regenerate them immediately:
  - Firebase: Regenerate service account key in Firebase Console
  - MongoDB: Rotate password in MongoDB Atlas (Database Access → Edit User)
- Use environment variables to reference these credentials (see `../.env.example`)

## Environment Variable Setup

After setting up credentials, configure the following in your `.env` file:

```bash
# Firebase
FIREBASE_SERVICE_ACCOUNT_PATH=./credentials/firebase-service-account.json

# MongoDB Atlas
MONGODB_URI=mongodb+srv://att-backend:<password>@cluster0.mrg6yoc.mongodb.net/att-voice-messaging?appName=Cluster0
```

Replace `<password>` with your actual MongoDB user password.
