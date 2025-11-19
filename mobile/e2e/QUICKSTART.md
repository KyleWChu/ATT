# E2E Testing Quick Start Guide

Get your E2E tests running in 5 minutes!

## 🚀 Quick Setup (2 steps)

### Step 1: Integrate Firebase Auth Mocking

Update your `src/services/auth.ts` to add this at the top:

```typescript
import { isE2EMode } from '../config/e2eConfig';
import { mockFirebaseAuth } from './mocks/mockFirebaseAuth';

// Then in your authService methods:
export const authService = {
  async sendVerificationCode(phoneNumber: string) {
    if (isE2EMode) {
      return mockFirebaseAuth.sendVerificationCode(phoneNumber);
    }
    // Your existing Firebase code...
    return auth().signInWithPhoneNumber(phoneNumber);
  },
};
```

### Step 2: Run Tests

```bash
# Build the app (takes 5-10 minutes first time)
npm run test:e2e:build:debug

# Run tests
npm run test:e2e
```

That's it! 🎉

---

## 📝 What This Does

- **Prevents Firebase pollution**: No test data in your real Firebase project
- **No SMS spam**: Mock verification codes (use `123456` as valid code)
- **Fast tests**: Runs in ~95 seconds

---

## 🔧 Integration Details

The E2E config files are already created:
- ✅ `src/config/e2eConfig.ts` - Detects E2E mode
- ✅ `src/services/mocks/mockFirebaseAuth.ts` - Mock Firebase
- ✅ `src/services/mocks/mockApiClient.ts` - Mock API (optional)

You just need to add the `if (isE2EMode)` check in your services!

---

## 🧪 Test Credentials

**Phone Number**: Any number in E.164 format (e.g., `+15551234567`)
**Valid Code**: `123456`
**Invalid Code**: Any other code (will show error)

---

## ❓ Backend Integration

**Option A (Recommended)**: Use real local backend
- Start your backend on `localhost:3000`
- Tests will make real API calls
- Tests full integration

**Option B**: Mock the API too
- Import `mockApiClient` in your `api.ts`
- Add `if (isE2EMode)` checks
- No backend needed

---

## 📚 Full Documentation

See `e2e/README.md` for complete documentation including:
- Detailed test descriptions
- Troubleshooting guide
- CI/CD integration
- Performance benchmarks

---

## 🎯 Test Coverage

**8 Core Tests:**
- ✅ Auth: Login flow + error handling (2 tests)
- ✅ Groups: Create + list (2 tests)
- ✅ Recording: Record + cancel + permissions ⚠️ (3 tests)
- ✅ Play All: Start + pause + mark played (3 tests)

---

**Need help?** Check `e2e/setup.ts` for detailed integration instructions!
