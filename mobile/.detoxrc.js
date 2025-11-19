/**
 * Detox Configuration for After the Tone
 *
 * Task #57: Setup Detox testing framework
 *
 * Configuration for iOS E2E tests using:
 * - iPhone 17 Pro simulator (iOS 26.1+)
 * - Debug build configuration
 * - Mocked API responses
 * - Mocked Firebase auth
 */

module.exports = {
  testRunner: {
    args: {
      $0: 'jest',
      config: 'e2e/jest.config.js',
    },
    jest: {
      setupTimeout: 120000,
    },
  },
  apps: {
    'ios.debug': {
      type: 'ios.app',
      binaryPath: 'ios/build/Build/Products/Debug-iphonesimulator/AftertheTone.app',
      build: 'xcodebuild -workspace ios/AftertheTone.xcworkspace -scheme AftertheTone -configuration Debug -sdk iphonesimulator -derivedDataPath ios/build -quiet',
    },
    'ios.release': {
      type: 'ios.app',
      binaryPath: 'ios/build/Build/Products/Release-iphonesimulator/AftertheTone.app',
      build: 'xcodebuild -workspace ios/AftertheTone.xcworkspace -scheme AftertheTone -configuration Release -sdk iphonesimulator -derivedDataPath ios/build -quiet',
    },
  },
  devices: {
    simulator: {
      type: 'ios.simulator',
      device: {
        type: 'iPhone 17 Pro',
      },
    },
  },
  configurations: {
    'ios.sim.debug': {
      device: 'simulator',
      app: 'ios.debug',
    },
    'ios.sim.release': {
      device: 'simulator',
      app: 'ios.release',
    },
  },
  artifacts: {
    rootDir: './artifacts',
    plugins: {
      screenshot: {
        enabled: true,
        shouldTakeAutomaticSnapshots: true,
        keepOnlyFailedTestsArtifacts: true,
      },
      uiHierarchy: {
        enabled: true,
        keepOnlyFailedTestsArtifacts: true,
      },
    },
  },
};
