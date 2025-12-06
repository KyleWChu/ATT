import Expo
import React
import ReactAppDependencyProvider
import Firebase
import FirebaseAuth
import FirebaseMessaging

@UIApplicationMain
public class AppDelegate: ExpoAppDelegate {
  var window: UIWindow?

  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    print("🚀 [AppDelegate] Application launching...")

    // Initialize Firebase FIRST before anything else
    FirebaseApp.configure()
    print("🔥 [AppDelegate] Firebase configured successfully")
    print("🔥 [AppDelegate] Firebase app name: \(FirebaseApp.app()?.name ?? "nil")")

    // Register for remote notifications (required for Firebase Phone Auth)
    print("📲 [AppDelegate] Registering for remote notifications...")
    application.registerForRemoteNotifications()

    let delegate = ReactNativeDelegate()
    let factory = ExpoReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory
    bindReactNativeFactory(factory)

#if os(iOS) || os(tvOS)
    window = UIWindow(frame: UIScreen.main.bounds)
    factory.startReactNative(
      withModuleName: "main",
      in: window,
      launchOptions: launchOptions)
#endif

    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  // Linking API
  public override func application(
    _ app: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
    return super.application(app, open: url, options: options) || RCTLinkingManager.application(app, open: url, options: options)
  }

  // Universal Links
  public override func application(
    _ application: UIApplication,
    continue userActivity: NSUserActivity,
    restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void
  ) -> Bool {
    let result = RCTLinkingManager.application(application, continue: userActivity, restorationHandler: restorationHandler)
    return super.application(application, continue: userActivity, restorationHandler: restorationHandler) || result
  }

  // MARK: - Firebase Phone Auth APNs Support

  // Called when APNs successfully registers the device
  public override func application(
    _ application: UIApplication,
    didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data
  ) {
    print("✅ [AppDelegate] didRegisterForRemoteNotificationsWithDeviceToken called")
    print("✅ [AppDelegate] Device token length: \(deviceToken.count) bytes")

    // Forward to Firebase Auth for Phone Authentication
    Auth.auth().setAPNSToken(deviceToken, type: .unknown)
    print("✅ [AppDelegate] APNs token set in Firebase Auth")

    // Forward to Firebase Messaging for Push Notifications
    Messaging.messaging().apnsToken = deviceToken
    print("✅ [AppDelegate] APNs token set in Firebase Messaging")

    // Also forward to parent for other push notification handling
    super.application(application, didRegisterForRemoteNotificationsWithDeviceToken: deviceToken)
  }

  // Called when APNs fails to register
  public override func application(
    _ application: UIApplication,
    didFailToRegisterForRemoteNotificationsWithError error: Error
  ) {
    print("❌ [AppDelegate] didFailToRegisterForRemoteNotificationsWithError called")
    print("❌ [AppDelegate] Error: \(error.localizedDescription)")
    print("❌ [AppDelegate] Full error: \(error)")
    super.application(application, didFailToRegisterForRemoteNotificationsWithError: error)
  }

  // Called when a remote notification is received (including Firebase Phone Auth silent push)
  public override func application(
    _ application: UIApplication,
    didReceiveRemoteNotification userInfo: [AnyHashable: Any],
    fetchCompletionHandler completionHandler: @escaping (UIBackgroundFetchResult) -> Void
  ) {
    print("📱 [AppDelegate] didReceiveRemoteNotification called")
    print("📱 [AppDelegate] Notification payload: \(userInfo)")

    // Forward to Firebase Auth - this handles the silent push for Phone Auth
    if Auth.auth().canHandleNotification(userInfo) {
      print("📱 [AppDelegate] Firebase Auth handled the notification")
      completionHandler(.noData)
      return
    }

    print("📱 [AppDelegate] Forwarding notification to parent")
    // Forward to parent for other notification handling
    super.application(application, didReceiveRemoteNotification: userInfo, fetchCompletionHandler: completionHandler)
  }
}

class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {
  // Extension point for config-plugins

  override func sourceURL(for bridge: RCTBridge) -> URL? {
    // needed to return the correct URL for expo-dev-client.
    bridge.bundleURL ?? bundleURL()
  }

  override func bundleURL() -> URL? {
#if DEBUG
    return RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: ".expo/.virtual-metro-entry")
#else
    return Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}
