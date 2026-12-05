import UIKit
import React
import ReactNativeNavigation
import ReactAppDependencyProvider
import GoogleMaps

@main
class AppDelegate: RNNAppDelegate {

  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    // Google Maps SDK key. It is NOT in source control: the "Inject Google Maps
    // key" build phase copies GOOGLE_MAPS_API_KEY from .env into the built
    // Info.plist as GMSApiKey. Without it the app falls back to Apple Maps.
    if let key = Bundle.main.object(forInfoDictionaryKey: "GMSApiKey") as? String, !key.isEmpty {
      GMSServices.provideAPIKey(key)
    }

    // Driver location sharing survives the app being closed: iOS relaunches
    // the app in the background on movement and tracking picks up again.
    DriverLocationTracker.shared.resumeIfNeeded()

    self.reactNativeDelegate = ReactNativeDelegate()
    super.application(application, didFinishLaunchingWithOptions: launchOptions)

    return true
  }
}

class ReactNativeDelegate: RCTDefaultReactNativeFactoryDelegate {
  override func sourceURL(for bridge: RCTBridge) -> URL? {
    self.bundleURL()
  }

  override func bundleURL() -> URL? {
#if DEBUG
    RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
#else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}
