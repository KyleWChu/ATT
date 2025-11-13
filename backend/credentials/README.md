# Backend Credentials

This directory contains sensitive Firebase credentials that should NEVER be committed to version control.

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

## Security Notes

- These files are listed in `.gitignore` and will NOT be tracked by git
- Never share these files publicly or commit them to the repository
- If credentials are compromised, regenerate them immediately in Firebase Console
- Use environment variables to reference these files (see `../.env.example`)

## Environment Variable Setup

After placing the Firebase service account JSON in this directory, set the following in your `.env` file:

```bash
FIREBASE_SERVICE_ACCOUNT_PATH=./credentials/firebase-service-account.json
```
