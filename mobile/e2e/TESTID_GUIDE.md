# testID Props Guide for E2E Tests

This guide shows all the `testID` props you need to add to your React Native components to make the E2E tests work.

## Why testID?

Detox (the E2E testing framework) locates UI elements by their `testID` prop. Without these props, tests will fail with "Timed out while waiting for element" errors.

## How to Add testID

In your React Native components, add the `testID` prop to any element the tests need to interact with:

```tsx
<View testID="login-screen">
  <TextInput testID="phone-input" />
  <Button testID="send-code-button" />
</View>
```

---

## Required testIDs by Screen

### 1. Login Screen (LoginScreen.tsx)

**Screen Container:**
```tsx
<View testID="login-screen">
```

**Phone Input:**
```tsx
<TextInput
  testID="phone-input"
  placeholder="Enter phone number"
/>
```

**Send Code Button:**
```tsx
<Button testID="send-code-button" title="Send Code" />
// Or for Touchable:
<TouchableOpacity testID="send-code-button">
```

---

### 2. Verification Screen (VerificationScreen.tsx)

**Screen Container:**
```tsx
<View testID="verification-screen">
```

**Code Input:**
```tsx
<TextInput
  testID="code-input"
  placeholder="Enter 6-digit code"
/>
```

**Verify Button:**
```tsx
<Button testID="verify-button" title="Verify" />
// Or for Touchable:
<TouchableOpacity testID="verify-button">
```

---

### 3. Home Screen (HomeScreen.tsx)

**Screen Container:**
```tsx
<View testID="home-screen">
```

**Create Group Button:**
```tsx
<Button testID="create-group-button" title="Create Group" />
// Or for FAB/Icon:
<TouchableOpacity testID="create-group-button">
```

**Play All Button** (shows when there are unheard messages):
```tsx
<Button testID="play-all-button" title="Play All Unheard" />
```

**Group List:**
```tsx
<FlatList testID="group-list-flatlist" />
```

---

### 4. Create Group Screen (CreateGroupScreen.tsx)

**Screen Container:**
```tsx
<View testID="create-group-screen">
```

**Group Name Input:**
```tsx
<TextInput
  testID="group-name-input"
  placeholder="Group name"
/>
```

**Member Phone Input:**
```tsx
<TextInput
  testID="member-phone-input"
  placeholder="Add member phone"
/>
```

**Add Member Button:**
```tsx
<Button testID="add-member-button" title="Add" />
```

**Submit/Create Button:**
```tsx
<Button testID="create-group-submit-button" title="Create Group" />
```

---

### 5. Group Chat Screen (GroupChatScreen.tsx)

**Screen Container:**
```tsx
<View testID="group-chat-screen">
```

**Record Button:**
```tsx
<TouchableOpacity testID="record-button">
  <Icon name="microphone" />
</TouchableOpacity>
```

**Recording Screen Container** (appears during recording):
```tsx
<View testID="recording-screen">
```

**Stop Recording Button:**
```tsx
<Button testID="stop-recording-button" title="Stop" />
```

**Cancel Recording Button:**
```tsx
<Button testID="cancel-recording-button" title="Cancel" />
```

**Send Recording Button:**
```tsx
<Button testID="send-recording-button" title="Send" />
```

**Recording Upload Progress** (progress indicator):
```tsx
<ActivityIndicator testID="recording-upload-progress" />
// Or if you have a custom component:
<UploadProgress testID="recording-upload-progress" />
```

---

### 6. Play All Screen (PlayAllScreen.tsx)

**Screen Container:**
```tsx
<View testID="playall-screen">
```

**Pause Button:**
```tsx
<Button testID="playall-pause-button" title="Pause" />
```

**Resume Button:**
```tsx
<Button testID="playall-resume-button" title="Resume" />
```

**Skip Button** (optional - if you have skip functionality):
```tsx
<Button testID="playall-skip-button" title="Skip" />
```

**Close Button:**
```tsx
<Button testID="playall-close-button" title="Close" />
```

---

## Quick Checklist

Use this checklist to verify you've added all required testIDs:

### Auth Flow (2 tests)
- [ ] `login-screen` - Login screen container
- [ ] `phone-input` - Phone number input field
- [ ] `send-code-button` - Send verification code button
- [ ] `verification-screen` - Verification screen container
- [ ] `code-input` - Verification code input field
- [ ] `verify-button` - Verify code button

### Home & Groups (2 tests)
- [ ] `home-screen` - Home screen container
- [ ] `create-group-button` - Create new group button
- [ ] `create-group-screen` - Create group screen container
- [ ] `group-name-input` - Group name input field
- [ ] `member-phone-input` - Member phone input field
- [ ] `add-member-button` - Add member button
- [ ] `create-group-submit-button` - Submit/create group button
- [ ] `group-list-flatlist` - Group list FlatList
- [ ] `group-chat-screen` - Group chat screen container

### Recording (3 tests)
- [ ] `record-button` - Start recording button
- [ ] `recording-screen` - Recording screen container
- [ ] `stop-recording-button` - Stop recording button
- [ ] `send-recording-button` - Send recording button
- [ ] `cancel-recording-button` - Cancel recording button
- [ ] `recording-upload-progress` - Upload progress indicator

### Play All (3 tests)
- [ ] `play-all-button` - Play all unheard button (on home)
- [ ] `playall-screen` - Play all screen container
- [ ] `playall-pause-button` - Pause playback button
- [ ] `playall-resume-button` - Resume playback button
- [ ] `playall-close-button` - Close play all button
- [ ] `playall-skip-button` - Skip message button (optional)

---

## Testing Tips

1. **Start with the Login flow** - Add testIDs for login and verification screens first, since all tests start with authentication.

2. **Use React DevTools** - You can inspect your component tree to find the exact component that needs a testID.

3. **Run tests with verbose logging** - This shows the view hierarchy when tests fail:
   ```bash
   npm run test:e2e:debug
   ```

4. **Test incrementally** - After adding testIDs to a screen, re-run tests to verify they can find those elements:
   ```bash
   npm run test:e2e -- e2e/auth.test.ts
   ```

---

## Common Issues

**"Timed out while waiting for expectation"**
- The element doesn't have the required testID prop
- The element is not visible (check if it's rendered conditionally)
- Check the exact testID spelling matches what the test expects

**Element found but not interactable**
- Element might be covered by another view
- Element might be disabled
- Element might be outside the scroll view (use `whileElement(by.id(...)).scroll()`)

---

## Next Steps

1. Add testIDs to your Login and Verification screens
2. Run auth tests: `npm run test:e2e -- e2e/auth.test.ts`
3. Once auth tests pass, add testIDs to Home and Group screens
4. Run group tests: `npm run test:e2e -- e2e/groups.test.ts`
5. Continue with Recording and Play All screens

Good luck! The tests will guide you - each error message tells you exactly which testID is missing.
