import Foundation
import React
import UIKit

/// Battery level + Low Power Mode for the driver app. App code, no
/// third-party library. Mirrors BatteryStatusModule.kt on Android.
///
/// JS: NativeModules.BatteryStatus.getStatus()
///       → { level: 0...1 (or -1 if unknown, e.g. the Simulator), isCharging, isLowPowerMode }
///     NativeEventEmitter event "BatteryStatusChanged" with the same shape.
///
/// UIDevice battery APIs are main-thread only, so everything runs on main.
@objc(BatteryStatus)
final class BatteryStatus: RCTEventEmitter {

  private static let event = "BatteryStatusChanged"

  private var observing = false
  private var lastSent: [String: AnyHashable]?

  @objc override static func requiresMainQueueSetup() -> Bool { false }

  override func supportedEvents() -> [String]! { [BatteryStatus.event] }

  @objc func getStatus(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.main.async {
      resolve(BatteryStatus.snapshot())
    }
  }

  private static func snapshot() -> [String: AnyHashable] {
    let device = UIDevice.current
    device.isBatteryMonitoringEnabled = true

    let raw = device.batteryLevel  // -1.0 when unknown
    // Whole percent: iOS reports 5 % steps on some devices, odd floats on others.
    let level = raw < 0 ? -1.0 : (Double(raw) * 100).rounded() / 100
    let state = device.batteryState

    return [
      "level": level,
      "isCharging": state == .charging || state == .full,
      "isLowPowerMode": ProcessInfo.processInfo.isLowPowerModeEnabled,
    ]
  }

  // Called by RCTEventEmitter when JS adds its first / removes its last listener.
  override func startObserving() {
    DispatchQueue.main.async { [weak self] in
      guard let self, !self.observing else { return }
      self.observing = true
      UIDevice.current.isBatteryMonitoringEnabled = true
      let center = NotificationCenter.default
      center.addObserver(
        self, selector: #selector(self.statusChanged),
        name: UIDevice.batteryLevelDidChangeNotification, object: nil)
      center.addObserver(
        self, selector: #selector(self.statusChanged),
        name: UIDevice.batteryStateDidChangeNotification, object: nil)
      center.addObserver(
        self, selector: #selector(self.statusChanged),
        name: Notification.Name.NSProcessInfoPowerStateDidChange, object: nil)
    }
  }

  override func stopObserving() {
    DispatchQueue.main.async { [weak self] in
      guard let self, self.observing else { return }
      self.observing = false
      self.lastSent = nil
      NotificationCenter.default.removeObserver(self)
    }
  }

  // Low Power Mode changes are posted on a background queue.
  @objc private func statusChanged() {
    DispatchQueue.main.async { [weak self] in
      guard let self, self.observing else { return }
      let status = BatteryStatus.snapshot()
      guard status != self.lastSent else { return }
      self.lastSent = status
      self.sendEvent(withName: BatteryStatus.event, body: status)
    }
  }

  deinit {
    NotificationCenter.default.removeObserver(self)
  }
}
