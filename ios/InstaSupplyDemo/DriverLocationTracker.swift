import CoreLocation
import Foundation
import React
import UIKit

/// Shares the driver's position with the customer while the app is in the
/// background or has been closed.
///
/// * Background: continuous location updates (UIBackgroundModes `location`)
///   keep the app running; the blue status-bar pill shows it is sharing.
/// * Closed (swiped away / killed): with "Always" location access, iOS
///   relaunches the app in the background on significant movement
///   (~every few hundred metres). AppDelegate calls `resumeIfNeeded()` and
///   continuous updates start again.
///
/// Uploads go straight to Supabase (`update_driver_location_with_token`) with
/// a tracking token, so the JavaScript app doesn't need to be running.
/// Upload rule (keeps server cost down): at most every 10 s after moving
/// 20 m, or a heartbeat every 30 s while standing still. The server answers
/// `false` when sharing should stop, and tracking stops.
final class DriverLocationTracker: NSObject, CLLocationManagerDelegate {

  static let shared = DriverLocationTracker()

  struct Config: Codable {
    let supabaseUrl: String
    let anonKey: String
    let token: String
    let expiresAt: Date
    let minInterval: TimeInterval
    let minDistance: CLLocationDistance
    let heartbeat: TimeInterval

    private static let key = "driverLocationTracking"

    static func load() -> Config? {
      guard let data = UserDefaults.standard.data(forKey: key) else { return nil }
      return try? JSONDecoder().decode(Config.self, from: data)
    }

    func save() {
      if let data = try? JSONEncoder().encode(self) {
        UserDefaults.standard.set(data, forKey: Config.key)
      }
    }

    static func clear() {
      UserDefaults.standard.removeObject(forKey: key)
    }
  }

  private let manager = CLLocationManager()
  private var config: Config?
  private var latest: CLLocation?
  private var lastSent: CLLocation?
  private var lastSentAt: Date?
  private var uploading = false
  private var heartbeatTimer: Timer?

  private override init() {
    super.init()
    manager.delegate = self
    manager.desiredAccuracy = kCLLocationAccuracyBest
    manager.distanceFilter = 10
    manager.activityType = .automotiveNavigation
    manager.pausesLocationUpdatesAutomatically = false
  }

  /// App launch (also a background relaunch after being killed).
  func resumeIfNeeded() {
    guard let saved = Config.load() else { return }
    guard saved.expiresAt > Date() else {
      Config.clear()
      return
    }
    begin(saved)
  }

  func start(_ newConfig: Config) {
    newConfig.save()
    begin(newConfig)
  }

  func stop() {
    Config.clear()
    config = nil
    latest = nil
    lastSent = nil
    lastSentAt = nil
    heartbeatTimer?.invalidate()
    heartbeatTimer = nil
    manager.stopUpdatingLocation()
    manager.stopMonitoringSignificantLocationChanges()
    manager.allowsBackgroundLocationUpdates = false
  }

  private func begin(_ c: Config) {
    config = c
    // "Always" lets iOS relaunch the app after it is closed. Asked once;
    // with "While Using" it still works in the background, not after a kill.
    if manager.authorizationStatus == .authorizedWhenInUse || manager.authorizationStatus == .notDetermined {
      manager.requestAlwaysAuthorization()
    }
    manager.allowsBackgroundLocationUpdates = true
    manager.showsBackgroundLocationIndicator = true
    manager.startUpdatingLocation()
    manager.startMonitoringSignificantLocationChanges()

    heartbeatTimer?.invalidate()
    heartbeatTimer = Timer.scheduledTimer(withTimeInterval: 5, repeats: true) { [weak self] _ in
      self?.maybeUpload(fromHeartbeat: true)
    }
  }

  // MARK: CLLocationManagerDelegate

  func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
    guard let loc = locations.last else { return }
    latest = loc
    maybeUpload(fromHeartbeat: false)
  }

  func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    if config != nil,
       manager.authorizationStatus == .authorizedAlways || manager.authorizationStatus == .authorizedWhenInUse {
      manager.startUpdatingLocation()
    }
  }

  func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
    if (error as? CLError)?.code == .denied { stop() }
  }

  // MARK: Upload

  private func maybeUpload(fromHeartbeat: Bool) {
    guard let c = config, let loc = latest, !uploading else { return }
    if c.expiresAt <= Date() {
      stop()
      return
    }
    let now = Date()
    let since = lastSentAt.map { now.timeIntervalSince($0) } ?? .infinity
    let moved = lastSent.map { loc.distance(from: $0) } ?? .infinity
    let due =
      lastSent == nil ||
      since >= c.heartbeat ||
      (!fromHeartbeat && since >= c.minInterval && moved >= c.minDistance)
    guard due else { return }

    guard let url = URL(string: "\(c.supabaseUrl)/rest/v1/rpc/update_driver_location_with_token") else { return }
    var request = URLRequest(url: url, timeoutInterval: 10)
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue(c.anonKey, forHTTPHeaderField: "apikey")
    request.setValue("Bearer \(c.anonKey)", forHTTPHeaderField: "Authorization")
    request.httpBody = try? JSONSerialization.data(withJSONObject: [
      "p_token": c.token,
      "p_latitude": loc.coordinate.latitude,
      "p_longitude": loc.coordinate.longitude,
    ])

    uploading = true
    // Finish the request even if iOS suspends the app right after.
    var task: UIBackgroundTaskIdentifier = .invalid
    task = UIApplication.shared.beginBackgroundTask { UIApplication.shared.endBackgroundTask(task) }

    URLSession.shared.dataTask(with: request) { [weak self] data, response, error in
      DispatchQueue.main.async {
        defer { UIApplication.shared.endBackgroundTask(task) }
        guard let self = self else { return }
        self.uploading = false
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        if error == nil, (200..<300).contains(status) {
          let body = data.flatMap { String(data: $0, encoding: .utf8) }?.trimmingCharacters(in: .whitespacesAndNewlines)
          if body == "false" {
            self.stop() // delivery over and offline, or token revoked
          } else {
            self.lastSent = loc
            self.lastSentAt = now
          }
        } else if status == 401 || status == 403 {
          self.stop()
        }
        // Other failures (no signal): retried on the next fix / heartbeat.
      }
    }.resume()
  }
}

/// JS: NativeModules.BackgroundLocation.start(config) / stop().
@objc(BackgroundLocation)
final class BackgroundLocation: NSObject {

  @objc static func requiresMainQueueSetup() -> Bool { false }

  @objc func start(
    _ options: NSDictionary,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard
      let url = options["supabaseUrl"] as? String,
      let anonKey = options["anonKey"] as? String,
      let token = options["token"] as? String,
      let expiresAtMs = options["expiresAtMs"] as? Double
    else {
      reject("BACKGROUND_LOCATION_START", "Missing tracking options", nil)
      return
    }
    let config = DriverLocationTracker.Config(
      supabaseUrl: url.hasSuffix("/") ? String(url.dropLast()) : url,
      anonKey: anonKey,
      token: token,
      expiresAt: Date(timeIntervalSince1970: expiresAtMs / 1000),
      minInterval: ((options["minIntervalMs"] as? Double) ?? 10_000) / 1000,
      minDistance: (options["minDistanceM"] as? Double) ?? 20,
      heartbeat: ((options["heartbeatMs"] as? Double) ?? 30_000) / 1000
    )
    DispatchQueue.main.async {
      DriverLocationTracker.shared.start(config)
      resolve(true)
    }
  }

  @objc func stop(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.main.async {
      DriverLocationTracker.shared.stop()
      resolve(true)
    }
  }
}
