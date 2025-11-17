# React Native Configuration Walkthrough

**A deep dive into the project setup for "After the Tone"**

This document explains all the behind-the-scenes configuration work that went into setting up the React Native mobile app, including why each decision was made and what problems each configuration solves.

---

## Table of Contents

1. [Project Structure Decisions](#project-structure-decisions)
2. [App Configuration (app.json)](#app-configuration-appjson)
3. [Firebase Integration Challenges](#firebase-integration-challenges)
4. [Audio Libraries Setup](#audio-libraries-setup)
5. [The Podfile Configuration](#the-podfile-configuration)
6. [Git Strategy for Native Code](#git-strategy-for-native-code)
7. [Key Takeaways](#key-takeaways)

---

## Project Structure Decisions

### Why Expo?

**Decision:** Use Expo as the starting point

**Reasoning:**
- Expo provides excellent tooling and developer experience
- Handles complex native configuration automatically
- Makes it easy to add native modules with `npx expo install`
- Better than raw `react-native init` for managing dependencies

**Command used:**
```bash
npx create-expo-app mobile --template blank-typescript
```

This gave us:
- React Native with TypeScript pre-configured
- Metro bundler configured
- Basic app structure
- Asset management setup

---

### Why Bare Workflow (Eject)?

**Decision:** Run `npx expo prebuild` to eject to bare workflow

**What this means:**
- **Managed workflow:** Expo controls all native code, you only write JS/TS
- **Bare workflow:** You have full access to native iOS and Android code

**Why we needed it:**
1. **Firebase requires native configuration** - We need to add GoogleService-Info.plist to the iOS project
2. **Audio libraries need native setup** - react-native-track-player requires background audio capabilities in Info.plist
3. **Custom native modifications** - May need to adjust native code for specific features

**What `npx expo prebuild` does:**
1. Generates `mobile/ios/` directory with full Xcode project
2. Generates `mobile/android/` directory (we're not using yet)
3. Creates Podfile for managing iOS dependencies
4. Applies configuration from app.json to native projects
5. Sets up autolinking for React Native packages

**Trade-off:**
- ✅ Full control over native code
- ❌ Must manage iOS/Android builds ourselves
- ❌ Need macOS for iOS development
- ❌ More complex updates (can't use `expo build` service)

---

## App Configuration (app.json)

Let's break down each important setting:

```json
{
  "expo": {
    "name": "After the Tone",
    "slug": "after-the-tone",
    "version": "1.0.0",
```

**name:** User-facing app name (appears under app icon)
**slug:** Internal identifier for Expo (used in URLs, configs)
**version:** Semantic version for updates

---

### Bundle Identifier

```json
    "ios": {
      "supportsTablet": false,
      "bundleIdentifier": "com.kylewchu.afterthetone",
```

**bundleIdentifier:** Globally unique ID for your app

**Why it matters:**
- Used by App Store to identify your app
- Must match Firebase project configuration
- Cannot be changed after App Store submission
- Format: reverse domain notation `com.yourname.appname`

**Our choice:** `com.kylewchu.afterthetone`
- `com.kylewchu` = your developer namespace
- `afterthetone` = app identifier

**Critical:** Firebase, APNs, and Xcode all reference this exact string

---

### Deep Linking

```json
    "scheme": "afterthetone",
```

**What this enables:**
- Opening the app from URLs like `afterthetone://group/123`
- Needed for push notification tap handling
- Universal links from web to app

**How it works:**
1. Push notification arrives with data: `{ groupId: "123" }`
2. User taps notification
3. iOS opens `afterthetone://group/123`
4. React Navigation intercepts and navigates to GroupChatScreen

---

### Background Audio

```json
    "ios": {
      "infoPlist": {
        "UIBackgroundModes": ["audio"]
      }
    }
```

**What this does:**
Tells iOS: "This app needs to play audio even when in the background"

**Why we need it:**
- Play All feature plays multiple messages in sequence
- User might lock screen or switch apps
- Without this, audio stops when app backgrounds

**How iOS enforces it:**
- App must actively play audio to stay alive in background
- If audio stops, app goes to sleep after ~30 seconds
- Perfect for our use case: continuous playback

---

### iOS Deployment Target

```json
    "plugins": [
      [
        "expo-build-properties",
        {
          "ios": {
            "deploymentTarget": "15.1"
          }
        }
      ]
    ]
```

**What this means:**
App only runs on iOS 15.1 or newer

**Why 15.1?**
- React Native's new architecture requires it
- Firebase SDK requires iOS 13+
- Track player requires iOS 12+
- We chose 15.1 for modern APIs and better performance

**Trade-off:**
- ✅ Use modern iOS features
- ❌ Excludes older devices (iPhone 6s and earlier)
- ~95% of active iOS devices run 15.1+ so acceptable for MVP

---

## Firebase Integration Challenges

This was the most complex part. Here's the full story:

### Challenge 1: Swift Headers

**The Problem:**

Firebase is written in Swift. React Native expects Objective-C. When you try to build:

```
❌ 'FirebaseAuth/FirebaseAuth-Swift.h' file not found
```

**Why it happens:**

1. Swift code needs "module maps" (header files describing the Swift API)
2. CocoaPods builds Firebase as a static library by default
3. Static libraries don't generate Swift module maps
4. React Native Firebase tries to import `FirebaseAuth-Swift.h`
5. Header doesn't exist → build fails

**The Solution:**

```ruby
use_frameworks! :linkage => :static
```

This tells CocoaPods:
- Build all pods as **static frameworks** (not static libraries)
- Static frameworks DO generate Swift headers
- `:linkage => :static` keeps them statically linked (good for app size)

**Static Library vs Static Framework:**

| Static Library (.a) | Static Framework (.framework) |
|---------------------|-------------------------------|
| Just compiled code | Code + headers + resources |
| No module map | Generates module map for Swift |
| Smaller | Slightly larger |
| Can't use Swift headers | Can use Swift headers ✅ |

---

### Challenge 2: Non-Modular Headers

**The Problem:**

After adding `use_frameworks!`, we got:

```
❌ include of non-modular header inside framework module 'RNFBApp'
   /ios/Pods/Headers/Public/React-Core/React/RCTConvert.h
```

**What this error means:**

1. Firebase pods are now built as frameworks (because of `use_frameworks!`)
2. Frameworks have strict rules: can only include "modular" headers
3. React Native headers aren't modular (they're old Objective-C without module maps)
4. Firebase pods need to include React Native headers (like `RCTConvert.h`)
5. Compiler says: "No! Framework can't include non-modular header!"

**Why React Native headers aren't modular:**

React Native was built before iOS modules were common. Its headers use:
- `#import <React/RCTSomething.h>` (old-style imports)
- No module.modulemap files
- No umbrella header properly configured

**The Solution:**

```ruby
post_install do |installer|
  installer.pods_project.targets.each do |target|
    target.build_configurations.each do |config|
      if target.name.start_with?('RNFB')
        config.build_settings['CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES'] = 'YES'
      end
    end
  end
end
```

This post-install hook:
1. Runs after CocoaPods installs all pods
2. Loops through all targets (compiled modules)
3. Finds Firebase targets (RNFB = React Native Firebase)
4. Adds build setting: "Allow non-modular includes in framework modules"
5. Only applies to Firebase, not all pods (security best practice)

**What the build setting does:**

Tells Xcode compiler:
- "I know React Native headers aren't modular"
- "It's okay for this specific framework to include them"
- "Don't fail the build"

---

### Challenge 3: Module Maps (use_modular_headers!)

**The Problem:**

Even with frameworks enabled, Firebase dependencies needed module maps.

**The Solution:**

```ruby
use_modular_headers!
```

**What this does:**

For Objective-C pods that don't have module maps, CocoaPods generates them:

```
// Auto-generated module.modulemap
framework module SomePod {
  umbrella header "SomePod-umbrella.h"
  export *
  module * { export * }
}
```

**Why Firebase needs this:**

Firebase Core depends on:
- GoogleUtilities (Objective-C, no module map)
- GTMSessionFetcher (Objective-C, no module map)

Swift code can't import Objective-C without module maps.

**The complete Firebase fix:**

```ruby
use_modular_headers!                        # Generate maps for Obj-C pods
use_frameworks! :linkage => :static         # Build as frameworks for Swift
# ... then in post_install:
CLANG_ALLOW_NON_MODULAR_INCLUDES... = YES   # Allow React Native includes
```

All three work together!

---

## Audio Libraries Setup

### react-native-track-player

**What it does:**
Audio playback with background support and control center integration

**Why we chose it:**
- Best background audio support in React Native
- Control center integration (pause/play from lock screen)
- Queue management (perfect for Play All)
- Active maintenance

**Native setup required:**

1. **Podfile:** Automatically linked by autolinking
2. **Info.plist:** Background audio mode (from app.json)
3. **Playback service:** `src/services/playback-service.ts`

**The playback service:**

```typescript
export async function PlaybackService() {
  TrackPlayer.addEventListener(Event.RemotePlay, () => TrackPlayer.play());
  TrackPlayer.addEventListener(Event.RemotePause, () => TrackPlayer.pause());
  // ...
}
```

This runs in a **background thread**, separate from React Native's JS thread.

**Why it's needed:**

When app backgrounds:
- JS thread can be suspended by iOS
- Audio must keep playing
- Control center buttons must still work
- Solution: Native background service that stays alive

**Registration:**

```typescript
// In App.tsx
await TrackPlayer.setupPlayer();
await TrackPlayer.registerPlaybackService(() => PlaybackService);
```

This tells TrackPlayer: "Use this function to handle background events"

---

### react-native-audio-recorder-player

**What it does:**
Audio recording with permissions handling

**Why we chose it:**
- Simple API
- Permission handling built-in
- Works well with track-player
- Small bundle size

**Note:** Got deprecation warning in favor of `react-native-nitro-sound`
- Current package still works fine
- We can migrate later if needed
- Not worth changing before MVP

---

## The Podfile Configuration

The Podfile is like package.json for iOS native dependencies. Let's break it down:

### Platform and Environment

```ruby
platform :ios, '15.1'
```

Sets minimum iOS version. Matches our app.json config.

```ruby
ENV['RCT_NEW_ARCH_ENABLED'] ||= '0' if podfile_properties['newArchEnabled'] == 'false'
```

React Native's new architecture (Fabric/TurboModules). We enabled it via app.json.

---

### The Critical Firebase Section

```ruby
prepare_react_native_project!

# Required for React Native Firebase
use_modular_headers!
use_frameworks! :linkage => :static
```

**Order matters!**

1. `prepare_react_native_project!` - Sets up React Native
2. `use_modular_headers!` - Enable for all pods
3. `use_frameworks!` - Must come after prepare but before target

If you put `use_frameworks!` before `prepare_react_native_project!`, React Native breaks.

---

### Auto-linking

```ruby
config = use_native_modules!(config_command)
```

This is **magic**:

1. Scans package.json for React Native modules
2. Finds native iOS code in node_modules
3. Automatically adds them to Podfile
4. No manual pod entries needed!

**Before autolinking (old React Native):**

```ruby
# Had to manually add every package:
pod 'RNFB', :path => '../node_modules/@react-native-firebase/app'
pod 'RNTrackPlayer', :path => '../node_modules/react-native-track-player'
# ... 50+ more lines
```

**With autolinking:**

Just install the npm package, autolinking finds it!

---

### The Post-Install Hook

```ruby
post_install do |installer|
  react_native_post_install(...)  # React Native fixes

  # Our custom Firebase fix
  installer.pods_project.targets.each do |target|
    target.build_configurations.each do |config|
      if target.name.start_with?('RNFB')
        config.build_settings['CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES'] = 'YES'
      end
    end
  end
end
```

**What's happening:**

1. CocoaPods runs `pod install`
2. Installs all pods
3. Calls `post_install` hook
4. We modify build settings before Xcode sees them
5. Build settings are saved to project.pbxproj

**Why we do this:**

Can't set build settings in pod specs (pod authors don't control this). Must modify at install time.

---

## Git Strategy for Native Code

### The Dilemma

**Option 1: Gitignore /ios and /android**
- ✅ Cleaner repo
- ❌ Everyone must run `npx expo prebuild`
- ❌ Native modifications get lost
- ❌ Hard to review native changes

**Option 2: Track /ios and /android**
- ✅ Reproducible builds
- ✅ Native changes visible in PRs
- ✅ Don't need to run prebuild
- ❌ Larger repo
- ❌ Build artifacts in git (must gitignore carefully)

**Our choice:** Track native code

---

### Selective Gitignore

```gitignore
# Track the structure, ignore build artifacts
/ios/Pods/                    # ❌ Ignore - 100MB+ of dependencies
/ios/Podfile.lock             # ✅ Track - locks pod versions
/ios/build/                   # ❌ Ignore - compiled binaries
/ios/**/*.xcworkspace/        # ❌ Ignore - auto-generated
/ios/**/*.xcodeproj/project.pbxproj  # ✅ Track - project config
```

**Why track Podfile.lock:**

Like package-lock.json:
- Locks exact versions: `Firebase (10.18.0)` not `Firebase (~> 10.0)`
- Everyone gets same dependencies
- Reproducible builds

**Example from our Podfile.lock:**

```yaml
PODS:
  - Firebase/Auth (10.18.0):
    - Firebase/CoreOnly
    - FirebaseAuth (~> 10.18.0)
  - FirebaseAuth (10.18.0):
    - FirebaseAppCheckInterop (~> 10.17)
```

Without this, teammate might get Firebase 10.19.0 with breaking changes.

---

### Why Track project.pbxproj

This file is **critical**:

```xml
<key>buildSettings</key>
<dict>
  <key>PRODUCT_BUNDLE_IDENTIFIER</key>
  <string>com.kylewchu.afterthetone</string>
  <key>CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES</key>
  <string>YES</string>
  <!-- 500+ more settings -->
</dict>
```

Contains:
- Bundle identifier
- Code signing settings
- Build settings from post_install hook
- File references
- Build phases

**If not tracked:**
- Everyone gets different build settings
- Our Firebase fix wouldn't apply
- Bundle ID might differ

---

## Key Takeaways

### 1. React Native + Firebase is Complex

The combination requires:
- Static frameworks (not default)
- Modular headers (not default)
- Allowing non-modular includes (security exception)

**Why:** Mixing Swift (Firebase) + Old Objective-C (React Native) + Framework rules

---

### 2. Podfile is Powerful

Unlike package.json, Podfile can:
- Run scripts after install
- Modify build settings
- Conditionally include dependencies
- It's Ruby code, not just data

---

### 3. Native Code Changes are Visible

In our commits you can see:
- Info.plist changes (background audio)
- project.pbxproj changes (build settings)
- Podfile changes (Firebase fixes)

This makes debugging easier: "What changed between working and broken builds?"

---

### 4. Expo Bare Workflow is Best of Both Worlds

- Use Expo's excellent tooling (`npx expo install`, `expo-doctor`)
- But still have full native access
- Can always fall back to raw React Native if needed

---

### 5. Documentation is Critical

Without SETUP.md:
- Future developer tries `pod install`
- Gets cryptic Firebase errors
- Spends 4 hours debugging
- Finds solution online
- Different from our solution
- Breaks something else

With SETUP.md:
- "Oh, this error? It's documented. The Podfile already has the fix."

---

## Common Questions

### Q: Why not just use Expo managed workflow?

**A:** We need:
- Custom Info.plist changes (background audio)
- Native Firebase configuration (GoogleService-Info.plist)
- Potentially custom native modules later
- Full control for App Store submission

Managed workflow can't do these.

---

### Q: Can we go back to managed workflow?

**A:** No. Once you eject to bare, you can't go back. The native code is now part of your app.

Alternative: Create new Expo managed app, copy JS code over. But you'd lose all native customizations.

---

### Q: Why use_frameworks instead of static libraries?

**A:** Swift modules (Firebase) require frameworks to expose their API to Objective-C. Static libraries don't generate the necessary header files.

---

### Q: What if we didn't have use_modular_headers?

**A:** Build would fail with:
```
Module 'GoogleUtilities' not found
```

Because Swift code (Firebase) couldn't find Objective-C dependencies.

---

### Q: Could we avoid all this with a different auth solution?

**A:** Yes! Options:
- AWS Cognito (has similar complexity)
- Auth0 (simpler, costs money)
- Supabase (simpler, their React Native SDK is better)
- Roll your own (more backend work)

We chose Firebase because:
- Free for our scale
- Well-tested
- Good iOS phone auth experience
- Industry standard

The complexity is worth it for production apps.

---

## Learning Resources

**To go deeper:**

1. **CocoaPods Guides:** https://guides.cocoapods.org/
   - Understanding Podfile
   - Static libraries vs frameworks
   - Post-install hooks

2. **React Native Docs:** https://reactnative.dev/
   - Native modules
   - Platform-specific code
   - Linking native code

3. **Expo Docs:** https://docs.expo.dev/
   - Bare workflow
   - Config plugins
   - Prebuild

4. **iOS Developer Docs:** https://developer.apple.com/
   - Info.plist reference
   - Background modes
   - App bundle identifiers

5. **Firebase iOS SDK:** https://firebase.google.com/docs/ios/setup
   - Integration guide
   - Troubleshooting

---

## Final Thoughts

This setup took several hours and multiple iterations to get right. But now:

- ✅ Firebase works perfectly
- ✅ Background audio works
- ✅ Build is reproducible
- ✅ Errors are documented
- ✅ Future developers can onboard quickly

The time invested in configuration pays off in:
- Fewer "works on my machine" issues
- Faster debugging (clear error messages)
- Confidence in production builds
- Easier team onboarding

**This is the foundation** for all future mobile development on this project.

---

**Document created:** 2025-11-17
**Status:** Setup complete, app running successfully
**Next phase:** Build authentication screens (Tasks #37-43)
