# Integration Test Architecture

**Comprehensive guide to understanding how our integration tests work**

---

## Table of Contents

1. [Quick Start](#quick-start)
2. [Test Architecture Overview](#test-architecture-overview)
3. [Test Database Lifecycle](#test-database-lifecycle)
4. [What's Tested vs What's Mocked](#whats-tested-vs-whats-mocked)
5. [Example Test Walkthrough](#example-test-walkthrough)
6. [Test File Structure](#test-file-structure)
7. [Writing New Tests](#writing-new-tests)

---

## Quick Start

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

**Test Output:**
```
🧪 Setting up test environment...
📦 Starting in-memory MongoDB...
✅ In-memory MongoDB started
📍 MongoDB URI: mongodb://127.0.0.1:52887/

PASS  tests/auth.test.ts
PASS  tests/groups.test.ts
PASS  tests/messages.test.ts
PASS  tests/playall.test.ts

Test Suites: 5 passed, 5 total
Tests:       17 passed, 17 total
```

---

## Test Architecture Overview

### Integration Testing Philosophy

Our tests are **integration tests**, not unit tests. This means:

✅ **We test:** How all YOUR code works together
✅ **We test:** Real HTTP requests → Real middleware → Real database → Real responses
❌ **We don't test:** External services (AWS S3, Firebase Admin SDK)

### Environment Isolation

| Environment | Database | Location | Persistence |
|-------------|----------|----------|-------------|
| **Production** | MongoDB Atlas | Cloud (AWS) | Permanent |
| **Development** | MongoDB Atlas | Cloud (AWS) | Permanent |
| **Tests** | In-Memory | RAM (localhost) | **Temporary** |

**Key Point:** Tests use a completely separate, temporary database that lives in RAM and gets destroyed after every test run. **Zero risk to production data.**

---

## Test Database Lifecycle

### Visual Flow

```
┌─────────────────────────────────────────────────────────────┐
│ npm test starts                                              │
└───────────────┬─────────────────────────────────────────────┘
                │
                ▼
┌─────────────────────────────────────────────────────────────┐
│ tests/setup.ts (Global Setup - runs ONCE)                   │
│ • Creates in-memory MongoDB server                          │
│ • Stores URI: mongodb://127.0.0.1:52887/                    │
│ • URI stored in global.__MONGO_URI__                        │
└───────────────┬─────────────────────────────────────────────┘
                │
                ▼
┌─────────────────────────────────────────────────────────────┐
│ tests/setupAfterEnv.ts (Before Each Test File)              │
│ • Connects to in-memory MongoDB                             │
│ • Seeds 3 test users (USER_1, USER_2, USER_3)              │
└───────────────┬─────────────────────────────────────────────┘
                │
                ▼
┌─────────────────────────────────────────────────────────────┐
│ Run Test: auth.test.ts                                      │
│ • Uses test database                                        │
│ • Real MongoDB queries (to in-memory server)                │
│ • afterEach: Clean groups & messages (keep users)          │
└───────────────┬─────────────────────────────────────────────┘
                │
                ▼
┌─────────────────────────────────────────────────────────────┐
│ Run Test: groups.test.ts                                    │
│ • Uses SAME in-memory server                                │
│ • Fresh data (cleaned after previous test)                  │
│ • afterEach: Clean groups & messages (keep users)          │
└───────────────┬─────────────────────────────────────────────┘
                │
                ▼
┌─────────────────────────────────────────────────────────────┐
│ All tests complete                                           │
└───────────────┬─────────────────────────────────────────────┘
                │
                ▼
┌─────────────────────────────────────────────────────────────┐
│ tests/teardown.ts (Global Teardown - runs ONCE)            │
│ • Closes all connections                                    │
│ • Shuts down in-memory MongoDB server                       │
│ • All test data DESTROYED                                   │
└─────────────────────────────────────────────────────────────┘
```

### Data Cleanup Strategy

```typescript
// tests/setupAfterEnv.ts
afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    if (key !== 'users') {
      await collections[key].deleteMany({});  // Clear groups, messages
    }
  }
  // Users are kept and re-used across tests for efficiency
});
```

**Result:** Each test starts with:
- ✅ 3 test users (seeded once, kept across tests)
- ✅ Empty groups collection
- ✅ Empty messages collection

---

## What's Tested vs What's Mocked

### ✅ What's ACTUALLY Tested (Real Code Execution)

| Component | How It's Tested |
|-----------|----------------|
| **HTTP Handling** | Real HTTP requests via `supertest` |
| **Express Middleware** | `express.json()`, `authMiddleware` all execute |
| **Route Handlers** | All logic in `src/routes/*.ts` runs |
| **Validation** | Zod schemas validate real request data |
| **Database** | Real Mongoose queries to in-memory MongoDB |
| **Models** | Real schema validation and hooks |
| **Helpers** | `formatMessageWithAudioUrl`, `isUserMemberOfGroup`, etc. |
| **Error Handling** | 404, 400, 401 responses tested |
| **Integration** | How all components work together |

### ❌ What's Mocked (External Services)

| Service | Why Mocked | Mock Location |
|---------|------------|--------------|
| **AWS S3** | External infrastructure we don't control | `src/services/__mocks__/s3.ts` |
| **Firebase Admin** | External auth service | `src/services/__mocks__/firebase.ts` |

**Mocking Strategy:**
- We mock only external services we don't control
- We test our code's logic for handling those service responses
- Example: "When S3 says file exists, does our code create the message record?"

---

## Example Test Walkthrough

### Test: "Create message record after upload"

```typescript
it('should create message record after upload', async () => {
  // 1. Setup: Create a test group in the REAL database
  const group = await createTestGroup(
    'Test Group',
    TEST_USERS.USER_1.userID,
    [TEST_USERS.USER_2.userID]
  );

  // 2. Action: Get upload URL (REAL HTTP request)
  const uploadResponse = await authenticatedPost(
    app,
    '/messages/upload',
    { groupID: group.groupID },
    TEST_USERS.USER_1.token
  );

  const messageID = uploadResponse.body.messageID;

  // 3. Action: Create message (REAL HTTP request)
  const response = await authenticatedPost(
    app,
    '/messages',
    {
      groupID: group.groupID,
      messageID: messageID,
      duration: 45,
    },
    TEST_USERS.USER_1.token
  );

  // 4. Assert: Check REAL response
  expect(response.status).toBe(201);
  expect(response.body.message).toMatchObject({
    messageID: messageID,
    groupID: group.groupID,
    senderID: TEST_USERS.USER_1.userID,
    duration: 45,
  });

  // 5. Verify: Check REAL database state
  const savedMessage = await VoiceMessage.findOne({ messageID });
  expect(savedMessage).not.toBeNull();
  expect(savedMessage?.duration).toBe(45);
});
```

### What Actually Happens

#### 1. Real HTTP Request
```typescript
authenticatedPost(app, '/messages', body, token)
// ↓
request(app)                              // Real HTTP via supertest
  .post('/messages')                      // Real POST request
  .set('Authorization', `Bearer ${token}`) // Real auth header
  .send(body);                            // Real request body
```

#### 2. Real Middleware Execution
```typescript
// src/middleware/auth.ts - THIS CODE RUNS
export async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;  // Real header check
  if (!authHeader) {
    res.status(401).json({ error: 'Unauthorized' });  // Real error
    return;
  }

  const token = parts[1];

  // In test mode, this branch runs
  if (config.server.nodeEnv === 'test' && token.startsWith('test-user-')) {
    req.userId = testUserMap[token];  // Real logic
    next();  // Real middleware flow
  }
}
```

#### 3. Real Route Handler Logic
```typescript
// src/routes/messages.ts - THIS CODE RUNS
router.post('/messages', authMiddleware, async (req, res) => {
  // REAL Zod validation
  const parseResult = CreateMessageSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: 'BadRequest' });  // Real error handling
    return;
  }

  // REAL database query
  const group = await Group.findOne({ groupID });
  if (!group) {
    res.status(404).json({ error: 'NotFound' });  // Real logic
    return;
  }

  // REAL authorization check
  if (!isUserMemberOfGroup(group, userId)) {  // Real helper runs
    res.status(404).json({ error: 'NotFound' });
    return;
  }

  // MOCKED S3 verification (explained below)
  const audioExists = await verifyS3ObjectExists(audioKey);

  // REAL database write
  const message = await VoiceMessage.create({
    messageID,
    groupID,
    senderID: userId,
    audioKey,
    duration,
  });

  // REAL response formatting
  const messageResponse = await formatMessageWithAudioUrl(message, sender.phoneNumber);

  res.status(201).json({ message: messageResponse });  // Real response
});
```

#### 4. S3 Mock (Only External Service)
```typescript
// src/services/__mocks__/s3.ts
export async function verifyS3ObjectExists(_key: string): Promise<boolean> {
  return true;  // Assumes upload succeeded
}

export async function generatePresignedPutUrl(key: string): Promise<string> {
  return `https://mock-s3-bucket.s3.amazonaws.com/${key}?...`;
}
```

**Why mock S3?**
- Testing OUR code logic, not Amazon's S3 service
- S3 upload/download is external infrastructure
- Test verifies: "When S3 says file exists, does our code correctly create the message record?"

**What we're NOT testing:**
- ❌ Whether AWS S3 actually stores files (Amazon's job)
- ❌ Whether presigned URLs work (Amazon's job)

**What we ARE testing:**
- ✅ Our code correctly handles S3 responses
- ✅ If S3 returns "file exists", we create the message
- ✅ Our validation, authorization, database logic all work

---

## Test File Structure

```
backend/tests/
├── setup.ts              # Global setup (create in-memory MongoDB)
├── teardown.ts           # Global teardown (destroy MongoDB)
├── setupAfterEnv.ts      # Per-file setup (seed users, cleanup)
├── helpers.ts            # Test utilities (authenticatedPost, etc.)
│
├── smoke.test.ts         # Infrastructure smoke tests
├── auth.test.ts          # POST /auth tests
├── groups.test.ts        # Group management tests
├── messages.test.ts      # Voice message tests
└── playall.test.ts       # Play All feature tests
```

---

## Writing New Tests

### Template

```typescript
import express, { Application } from 'express';
import {
  authenticatedPost,
  authenticatedGet,
  TEST_USERS,
  cleanupTestData
} from './helpers';
import myRouter from '../src/routes/my-route';

describe('My Feature', () => {
  let app: Application;

  beforeAll(() => {
    // Create Express app with your router
    app = express();
    app.use(express.json());
    app.use(myRouter);
  });

  afterEach(async () => {
    // Clean up test data
    await cleanupTestData();
  });

  describe('POST /my-endpoint', () => {
    it('should handle happy path', async () => {
      // 1. Setup: Create test data
      const group = await createTestGroup('Test', TEST_USERS.USER_1.userID);

      // 2. Action: Make request
      const response = await authenticatedPost(
        app,
        '/my-endpoint',
        { groupID: group.groupID },
        TEST_USERS.USER_1.token
      );

      // 3. Assert: Check response
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ ... });

      // 4. Verify: Check database state
      const saved = await MyModel.findOne({ ... });
      expect(saved).not.toBeNull();
    });

    it('should handle error case', async () => {
      // Test validation errors, 404s, etc.
      const response = await authenticatedPost(
        app,
        '/my-endpoint',
        { invalid: 'data' },
        TEST_USERS.USER_1.token
      );

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('BadRequest');
    });
  });
});
```

### Best Practices

✅ **Do:**
- Test real HTTP request/response flow
- Verify database state after operations
- Test both happy path and error cases
- Clean up data after each test
- Use test helpers (`authenticatedPost`, `createTestGroup`)

❌ **Don't:**
- Mock your own route handlers
- Mock database operations
- Test external services (S3, Firebase)
- Leave test data in database
- Skip database verification

### Available Test Helpers

```typescript
// Make authenticated requests
authenticatedGet(app, url, token?)
authenticatedPost(app, url, body, token?)
authenticatedPut(app, url, body, token?)
authenticatedDelete(app, url, token?)

// Create test data
createTestGroup(name, createdBy, memberUserIDs?)
createTestMessage(groupID, senderID, s3Key, duration?)

// Cleanup
cleanupTestData()  // Removes all groups and messages

// Test users
TEST_USERS.USER_1  // { token, userID, firebaseUID, phoneNumber }
TEST_USERS.USER_2
TEST_USERS.USER_3
```

---

## Common Patterns

### Testing Authorization

```typescript
it('should reject non-members', async () => {
  const group = await createTestGroup('Test', TEST_USERS.USER_1.userID);

  // USER_2 is not a member, should get 404
  const response = await authenticatedGet(
    app,
    `/groups/${group.groupID}/messages`,
    TEST_USERS.USER_2.token
  );

  expect(response.status).toBe(404);
  expect(response.body.error).toBe('NotFound');
});
```

### Testing Validation

```typescript
it('should reject invalid duration', async () => {
  const response = await authenticatedPost(
    app,
    '/messages',
    {
      groupID: 'valid-uuid',
      messageID: 'valid-uuid',
      duration: 500,  // Exceeds max (300 seconds)
    },
    TEST_USERS.USER_1.token
  );

  expect(response.status).toBe(400);
  expect(response.body.error).toBe('BadRequest');
});
```

### Testing Database State

```typescript
it('should mark message as played', async () => {
  const message = await createTestMessage(
    group.groupID,
    TEST_USERS.USER_1.userID,
    's3-key.m4a',
    45
  );

  await authenticatedPut(
    app,
    `/messages/${message.messageID}/played`,
    {},
    TEST_USERS.USER_2.token
  );

  // Verify database was updated
  const updated = await VoiceMessage.findOne({ messageID: message.messageID });
  expect(updated?.playedBy).toContain(TEST_USERS.USER_2.userID);
});
```

---

## Troubleshooting

### Tests fail with MongoDB connection error
```bash
# Make sure MongoDB memory server downloaded correctly
rm -rf /tmp/mongodb-binaries
npm test  # Will re-download
```

### Tests pass but database not cleaned up
```bash
# Check afterEach hooks are running
# Each test file should have:
afterEach(async () => {
  await cleanupTestData();
});
```

### Mock not working
```bash
# Make sure mock is in correct location:
# src/services/__mocks__/firebase.ts
# src/services/__mocks__/s3.ts

# And imported at top of test file:
jest.mock('../src/services/s3');
```

---

## Related Documentation

- [Manual Testing Guide](../TESTING.md) - Using curl to test endpoints manually
- [Test Helpers](../tests/helpers.ts) - Available test utility functions
- [Smoke Tests](../tests/smoke.test.ts) - Infrastructure validation tests

---

**Last Updated:** 2025-11-17
