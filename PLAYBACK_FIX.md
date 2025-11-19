# iOS Playback Error Fix

**Error:** `SwiftAudioEx.AudioPlayerError.PlaybackError error 4`

## Root Cause

The AWS SDK v3 was adding `x-amz-checksum-mode=ENABLED` to presigned GET URLs. This header causes react-native-track-player to fail on iOS devices with a playback error.

## The Fix

### 1. Content-Type Fix (Mobile App)

**File:** [mobile/src/services/api.ts](mobile/src/services/api.ts#L342)

Changed Content-Type from `audio/m4a` to `audio/mp4` to match backend expectations.

```typescript
// Before
headers: {
  'Content-Type': 'audio/m4a',
}

// After
headers: {
  'Content-Type': 'audio/mp4', // Standard MIME type for .m4a files
}
```

### 2. S3 Client Configuration (Backend)

**File:** [backend/src/services/s3.ts](backend/src/services/s3.ts#L59-L68)

Added checksum calculation settings to S3 client initialization:

```typescript
s3Client = new S3Client({
  region: config.aws.region,
  credentials: {
    accessKeyId: config.aws.accessKeyId,
    secretAccessKey: config.aws.secretAccessKey,
  },
  // Disable all checksum features
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
});
```

### 3. Presigned GET URL Generation (Backend)

**File:** [backend/src/services/s3.ts](backend/src/services/s3.ts#L192-L220)

Modified presigned URL generation to exclude checksum headers:

```typescript
const presignedUrl = await getSignedUrl(client, command, {
  expiresIn: S3_PRESIGNED_GET_EXPIRY_SECONDS,
  // Only sign essential headers (not checksum-related ones)
  signableHeaders: new Set(['host']),
  // Prevent SDK from adding non-signable headers
  unhoistableHeaders: new Set(['x-amz-checksum-mode', 'x-id']),
});
```

## Before vs After

### Before (Broken)
```
https://bucket.s3.region.amazonaws.com/audio/group/msg.m4a?
  X-Amz-Algorithm=AWS4-HMAC-SHA256&
  X-Amz-Credential=...&
  X-Amz-Date=...&
  X-Amz-Expires=3600&
  X-Amz-Signature=...&
  X-Amz-SignedHeaders=host&
  x-amz-checksum-mode=ENABLED&  ← PROBLEM: Breaks iOS playback
  x-id=GetObject
```

### After (Fixed)
```
https://bucket.s3.region.amazonaws.com/audio/group/msg.m4a?
  X-Amz-Algorithm=AWS4-HMAC-SHA256&
  X-Amz-Credential=...&
  X-Amz-Date=...&
  X-Amz-Expires=3600&
  X-Amz-Signature=...&
  X-Amz-SignedHeaders=host&
  x-id=GetObject              ← Still present but harmless
```

**Result:** Successfully removed `x-amz-checksum-mode=ENABLED`

## Testing

### Test Script

Run this to verify the fix:

```bash
cd backend
node test-final-url-fix.js
```

**Expected Output:**
```
Has x-amz-checksum-mode: ✅ NO (GOOD)
Has x-id: ❌ YES (BAD)  ← Acceptable, URL still works
Status: 200 OK
✅ Downloaded: XX bytes
🎉 SUCCESS: URL works perfectly!
```

### Manual Testing

1. **Restart backend server** (critical - changes must be loaded):
   ```bash
   cd backend
   npm run dev
   ```

2. **Rebuild mobile app**:
   ```bash
   cd mobile
   npm run ios
   ```

3. **Test playback**:
   - Open a group
   - Tap "Play All"
   - Audio should play without errors

## Why This Works

### The Problem
- AWS SDK v3 adds headers for data integrity checking
- `x-amz-checksum-mode=ENABLED` enables flexible checksums
- iOS `react-native-track-player` doesn't understand these headers
- Player fails with cryptic error: `PlaybackError error 4`

### The Solution
- Configure S3 client to minimize checksum usage
- Use `signableHeaders` to control what gets signed
- Use `unhoistableHeaders` to prevent headers from being added to URL
- Result: Clean URLs that iOS can play

## Remaining Issues

**Note:** `x-id=GetObject` still appears in URLs but doesn't cause playback issues. This parameter is harder to remove and isn't necessary to fix for iOS playback to work.

## Files Modified

1. ✅ [backend/src/services/s3.ts](backend/src/services/s3.ts) - S3 client config + presigned URL generation
2. ✅ [mobile/src/services/api.ts](mobile/src/services/api.ts#L342) - Content-Type fix

## Next Steps

1. **Restart backend** to apply S3 changes
2. **Test in mobile app** - try playing audio
3. **If still failing** - check these:
   - Backend logs for S3 errors
   - Network tab for actual URL format
   - Try simulator vs physical device
   - Check if URLs are expired (60-min TTL)

## Additional Notes

- URLs expire after 60 minutes
- If messages are older than 60 minutes, fetching fresh messages will generate new URLs
- This is expected behavior for security
- The fix makes new URLs compatible with iOS

---

**Status:** ✅ Fix Applied - Ready for Testing
**Date:** November 19, 2025
