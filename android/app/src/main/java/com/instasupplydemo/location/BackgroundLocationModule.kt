package com.instasupplydemo.location

import android.content.Intent
import androidx.core.content.ContextCompat
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.uimanager.ViewManager

/** JS: NativeModules.BackgroundLocation.start(config) / stop(). */
class BackgroundLocationModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {

  override fun getName() = "BackgroundLocation"

  @ReactMethod
  fun start(options: ReadableMap, promise: Promise) {
    try {
      val config =
          TrackingConfig(
              supabaseUrl = options.getString("supabaseUrl")!!.trimEnd('/'),
              anonKey = options.getString("anonKey")!!,
              token = options.getString("token")!!,
              expiresAtMs = options.getDouble("expiresAtMs").toLong(),
              minIntervalMs = options.getDouble("minIntervalMs").toLong(),
              minDistanceM = options.getDouble("minDistanceM").toFloat(),
              heartbeatMs = options.getDouble("heartbeatMs").toLong(),
          )
      TrackingConfig.save(context, config)
      ContextCompat.startForegroundService(context, Intent(context, LocationTrackingService::class.java))
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("BACKGROUND_LOCATION_START", e.message, e)
    }
  }

  @ReactMethod
  fun stop(promise: Promise) {
    TrackingConfig.clear(context)
    context.stopService(Intent(context, LocationTrackingService::class.java))
    promise.resolve(true)
  }
}

class BackgroundLocationPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
      listOf(BackgroundLocationModule(context))

  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
