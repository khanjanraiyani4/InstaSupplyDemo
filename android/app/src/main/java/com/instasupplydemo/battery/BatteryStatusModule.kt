package com.instasupplydemo.battery

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.os.PowerManager
import androidx.core.content.ContextCompat
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.ViewManager

/**
 * Battery level + Battery Saver ("low-power mode") for the driver app.
 * App code, no third-party library. Mirrors BatteryStatus.swift on iOS.
 *
 * JS: NativeModules.BatteryStatus.getStatus()
 *       → { level: 0..1 (or -1 if unknown), isCharging, isLowPowerMode }
 *     NativeEventEmitter event "BatteryStatusChanged" with the same shape,
 *     sent only when one of those values actually changes.
 */
class BatteryStatusModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {

  private data class Status(val level: Double, val isCharging: Boolean, val isLowPowerMode: Boolean) {
    fun toMap(): WritableMap =
        Arguments.createMap().apply {
          putDouble("level", level)
          putBoolean("isCharging", isCharging)
          putBoolean("isLowPowerMode", isLowPowerMode)
        }
  }

  private var listenerCount = 0
  private var receiver: BroadcastReceiver? = null
  private var lastSent: Status? = null

  override fun getName() = NAME

  @ReactMethod
  fun getStatus(promise: Promise) {
    try {
      promise.resolve(readStatus(null).toMap())
    } catch (e: Exception) {
      promise.reject("BATTERY_STATUS", e.message, e)
    }
  }

  // Required by NativeEventEmitter on Android.
  @ReactMethod
  fun addListener(@Suppress("UNUSED_PARAMETER") eventName: String) {
    listenerCount += 1
    if (listenerCount == 1) startObserving()
  }

  @ReactMethod
  fun removeListeners(count: Double) {
    listenerCount = (listenerCount - count.toInt()).coerceAtLeast(0)
    if (listenerCount == 0) stopObserving()
  }

  override fun invalidate() {
    stopObserving()
    super.invalidate()
  }

  /**
   * [batteryIntent] is the ACTION_BATTERY_CHANGED intent when we have one;
   * otherwise the sticky copy is read (registerReceiver with a null receiver
   * only returns it, nothing is registered).
   */
  private fun readStatus(batteryIntent: Intent?): Status {
    val intent = batteryIntent ?: context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))

    val rawLevel = intent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
    val scale = intent?.getIntExtra(BatteryManager.EXTRA_SCALE, -1) ?: -1
    var level = if (rawLevel >= 0 && scale > 0) rawLevel.toDouble() / scale else -1.0
    if (level < 0) {
      val manager = context.getSystemService(Context.BATTERY_SERVICE) as? BatteryManager
      val percent = manager?.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY) ?: -1
      if (percent in 0..100) level = percent / 100.0
    }

    val status = intent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
    val isCharging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL

    val power = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
    val isLowPowerMode = power?.isPowerSaveMode ?: false

    return Status(level, isCharging, isLowPowerMode)
  }

  private fun startObserving() {
    if (receiver != null) return
    val r =
        object : BroadcastReceiver() {
          override fun onReceive(ctx: Context, intent: Intent) {
            val batteryIntent = if (intent.action == Intent.ACTION_BATTERY_CHANGED) intent else null
            emitIfChanged(readStatus(batteryIntent))
          }
        }
    val filter =
        IntentFilter().apply {
          addAction(Intent.ACTION_BATTERY_CHANGED)
          addAction(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED)
        }
    // System broadcasts still reach a not-exported receiver; other apps can't.
    ContextCompat.registerReceiver(context, r, filter, ContextCompat.RECEIVER_NOT_EXPORTED)
    receiver = r
  }

  private fun stopObserving() {
    receiver?.let {
      try {
        context.unregisterReceiver(it)
      } catch (_: IllegalArgumentException) {
        // already unregistered
      }
    }
    receiver = null
    lastSent = null
  }

  // ACTION_BATTERY_CHANGED also fires for voltage / temperature changes, so
  // only whole-percent level, charging or Battery Saver changes are sent.
  private fun emitIfChanged(status: Status) {
    val rounded = status.copy(level = if (status.level < 0) -1.0 else Math.round(status.level * 100) / 100.0)
    if (rounded == lastSent) return
    lastSent = rounded
    if (context.hasActiveReactInstance()) {
      context.emitDeviceEvent(EVENT, rounded.toMap())
    }
  }

  companion object {
    const val NAME = "BatteryStatus"
    const val EVENT = "BatteryStatusChanged"
  }
}

class BatteryStatusPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
      listOf(BatteryStatusModule(context))

  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
