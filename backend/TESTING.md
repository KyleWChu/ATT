# Testing Guide - ATT Backend

This guide explains how to test the backend API locally without Firebase authentication.

## Development Testing Setup

### Quick Start

1. **Seed test data** (creates 3 test users in MongoDB):
   ```bash
   npm run seed-test-data
   ```

2. **Start the development server**:
   ```bash
   npm run dev
   ```

3. **Test the API** using curl with test tokens:
   ```bash
   curl -X POST http://localhost:3000/groups \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer test-user-1" \
     -d '{
       "name": "My Test Group",
       "memberPhoneNumbers": ["+0987654321"]
     }'
   ```

---

## Test Users

The seed script creates 3 test users:

| Test Token | User ID | Phone Number | Firebase UID |
|------------|---------|--------------|--------------|
| `test-user-1` | `test-user-id-1` | `+1234567890` | `test-firebase-uid-1` |
| `test-user-2` | `test-user-id-2` | `+0987654321` | `test-firebase-uid-2` |
| `test-user-3` | `test-user-id-3` | `+1111111111` | `test-firebase-uid-3` |

---

## Test Token Bypass

**Location:** `src/middleware/auth.ts`

### How It Works

In **development mode only** (NODE_ENV=development), the auth middleware accepts special test tokens instead of JWT tokens:

- Token format: `test-user-1`, `test-user-2`, `test-user-3`
- Use with: `Authorization: Bearer test-user-1`
- Maps to: Corresponding userID in MongoDB

### Security

✅ **Automatically disabled in production**
- Test bypass only works when `NODE_ENV=development`
- Production uses real Firebase + JWT authentication
- Safe to deploy with this code

---

## Testing Endpoints

### 1. Test POST /groups (Create Group)

**Success case - all members exist:**
```bash
curl -X POST http://localhost:3000/groups \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer test-user-1" \
  -d '{
    "name": "Family Group",
    "memberPhoneNumbers": ["+0987654321", "+1111111111"]
  }'
```

**Expected response (201):**
```json
{
  "groupID": "...",
  "name": "Family Group",
  "createdBy": "test-user-id-1",
  "members": [
    {
      "userID": "test-user-id-2",
      "phoneNumber": "+0987654321",
      "joinedAt": "2025-11-15T..."
    },
    {
      "userID": "test-user-id-3",
      "phoneNumber": "+1111111111",
      "joinedAt": "2025-11-15T..."
    },
    {
      "userID": "test-user-id-1",
      "phoneNumber": "+1234567890",
      "joinedAt": "2025-11-15T..."
    }
  ],
  "createdAt": "2025-11-15T...",
  "updatedAt": "2025-11-15T..."
}
```

**Error case - unregistered phone number:**
```bash
curl -X POST http://localhost:3000/groups \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer test-user-1" \
  -d '{
    "name": "Test Group",
    "memberPhoneNumbers": ["+9999999999"]
  }'
```

**Expected response (404):**
```json
{
  "error": "NotFound",
  "message": "The following phone numbers are not registered: +9999999999. Ask them to sign up first.",
  "unregisteredPhoneNumbers": ["+9999999999"]
}
```

**Error case - no auth token:**
```bash
curl -X POST http://localhost:3000/groups \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Group",
    "memberPhoneNumbers": ["+1234567890"]
  }'
```

**Expected response (401):**
```json
{
  "error": "Unauthorized",
  "message": "No authorization header provided"
}
```

---

## Features Being Tested

### ✅ Validation
- Group name: 1-100 characters
- Member phone numbers: 1-50 members per group
- All phone numbers must be registered users

### ✅ Auto-Add Creator
- Creator is automatically added to members if not in the list
- Creator's phone number doesn't need to be in memberPhoneNumbers

### ✅ Error Handling
- 400: Invalid request body
- 404: Unregistered phone numbers (with list)
- 401: Missing or invalid auth token
- 500: Database errors

### ✅ Response Format
- Returns populated member details
- Includes phone numbers (not just userIDs)
- ISO 8601 timestamps

---

## Cleaning Up Test Data

To remove all test users from the database:

```bash
# Connect to MongoDB (using mongosh or MongoDB Compass)
# Then run:
db.users.deleteMany({ userID: { $in: ["test-user-id-1", "test-user-id-2", "test-user-id-3"] } })
```

Or simply re-run the seed script (it clears old test users first):
```bash
npm run seed-test-data
```

---

## Production Authentication

In production, the test bypass is disabled and you must use real Firebase authentication:

1. Client gets Firebase ID token (via phone auth)
2. Client calls `POST /auth` with Firebase token
3. Backend returns JWT token
4. Client uses JWT token for subsequent requests

See main README for full authentication flow.

---

## Files Modified for Testing

- `src/middleware/auth.ts` - Added test token bypass (dev only)
- `scripts/seed-test-data.ts` - Seed script to create test users
- `package.json` - Added `seed-test-data` script
- `TESTING.md` - This file

**⚠️ Important:** Test bypass code is safe to deploy - it only works in development mode.

---

## Troubleshooting

**Problem:** Test tokens not working
- **Solution:** Make sure `NODE_ENV=development` in your `.env` file

**Problem:** "User not found" error when creating group
- **Solution:** Run `npm run seed-test-data` to create test users

**Problem:** Connection refused
- **Solution:** Make sure the server is running (`npm run dev`)

**Problem:** MongoDB connection error
- **Solution:** Check your `.env` file has correct `MONGODB_URI`

---

Last updated: 2025-11-15
