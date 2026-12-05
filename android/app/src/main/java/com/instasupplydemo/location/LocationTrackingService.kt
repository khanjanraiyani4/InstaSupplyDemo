package com.instasupplydemo.location

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.location.Location
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import com.google.android.gms.location.FusedLocationProviderClient
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import org.json.JSONObject

/**
 * Foreground service that shares the driver's position with the customer
 * while the app is in the background or has been swiped away.
 *
 * It uploads straight to Supabase (update_driver_location_with_token) with a
 * tracking token, so it does not need the JavaScript app to be running.
 * Upload rule (keeps server cost down):
 *   - at most once every 10 s, and only after moving 20 m, or
 *   - a heartbeat every 30 s while standing still.
 * The server answers false when sharing should stop (delivery finished and
 * driver offline, token revoked / expired) and the service stops itself.
 */
class LocationTrackingService : Service() {

  private lateinit var fused: FusedLocationProviderClient
  private val main = Handler(Looper.getMainLooper())
  private val io = Executors.newSingleThreadExecutor()

  private var config: TrackingConfig? = null
  private var latest: Location? = null
  private var lastSent: Location? = null
  private var lastSentAt = 0L
  private var uploading = false
  private var tracking = false

  private val callback = object : LocationCallback() {
    override fun onLocationResult(result: LocationResult) {
      result.lastLocation?.let {
        latest = it
        maybeUpload(false)
      }
    }
  }

  private val heartbeat = object : Runnable {
    override fun run() {
      maybeUpload(true)
      main.postDelayed(this, HEARTBEAT_CHECK_MS)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    fused = LocationServices.getFusedLocationProviderClient(this)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    // A null intent is a restart by the system after it killed the process.
    val cfg = TrackingConfig.load(this)
    if (cfg == null || cfg.isExpired()) {
      TrackingConfig.clear(this)
      shutdown()
      return START_NOT_STICKY
    }
    config = cfg

    try {
      ServiceCompat.startForeground(
          this,
          NOTIFICATION_ID,
          buildNotification(),
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0,
      )
    } catch (e: Exception) {
      // E.g. restarted from the background without background-location
      // permission (Android 14+). Tracking resumes next time the app opens.
      Log.w(TAG, "Could not start location foreground service", e)
      shutdown()
      return START_NOT_STICKY
    }

    if (!tracking) startUpdates()
    return START_STICKY
  }

  private fun startUpdates() {
    val request =
        LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, GPS_INTERVAL_MS)
            .setMinUpdateIntervalMillis(GPS_FASTEST_MS)
            .setMinUpdateDistanceMeters(GPS_MIN_DISTANCE_M)
            .build()
    try {
      fused.requestLocationUpdates(request, callback, Looper.getMainLooper())
      tracking = true
      main.postDelayed(heartbeat, HEARTBEAT_CHECK_MS)
    } catch (e: SecurityException) {
      Log.w(TAG, "Location permission missing", e)
      shutdown()
    }
  }

  private fun maybeUpload(fromHeartbeat: Boolean) {
    val cfg = config ?: return
    val loc = latest ?: return
    if (cfg.isExpired()) {
      TrackingConfig.clear(this)
      shutdown()
      return
    }
    if (uploading) return

    val now = System.currentTimeMillis()
    val since = now - lastSentAt
    val moved = lastSent?.distanceTo(loc) ?: Float.MAX_VALUE
    val due =
        lastSent == null ||
            since >= cfg.heartbeatMs ||
            (!fromHeartbeat && since >= cfg.minIntervalMs && moved >= cfg.minDistanceM)
    if (!due) return

    uploading = true
    val lat = loc.latitude
    val lng = loc.longitude
    io.execute {
      val keepGoing = upload(cfg, lat, lng)
      main.post {
        uploading = false
        when (keepGoing) {
          true -> {
            lastSent = loc
            lastSentAt = now
          }
          false -> {
            TrackingConfig.clear(this)
            shutdown()
          }
          null -> Unit // network error: retried on the next fix / heartbeat
        }
      }
    }
  }

  /** true = keep sharing, false = server says stop, null = failed (retry). */
  private fun upload(cfg: TrackingConfig, lat: Double, lng: Double): Boolean? {
    var conn: HttpURLConnection? = null
    return try {
      conn = (URL("${cfg.supabaseUrl}/rest/v1/rpc/update_driver_location_with_token").openConnection()
          as HttpURLConnection)
      conn.requestMethod = "POST"
      conn.connectTimeout = 10_000
      conn.readTimeout = 10_000
      conn.doOutput = true
      conn.setRequestProperty("Content-Type", "application/json")
      conn.setRequestProperty("apikey", cfg.anonKey)
      conn.setRequestProperty("Authorization", "Bearer ${cfg.anonKey}")
      val body =
          JSONObject()
              .put("p_token", cfg.token)
              .put("p_latitude", lat)
              .put("p_longitude", lng)
              .toString()
      conn.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
      val code = conn.responseCode
      if (code in 200..299) {
        conn.inputStream.bufferedReader().use { it.readText() }.trim() != "false"
      } else {
        Log.w(TAG, "Location upload HTTP $code")
        if (code == 401 || code == 403) false else null
      }
    } catch (e: Exception) {
      Log.w(TAG, "Location upload failed: ${e.javaClass.simpleName}")
      null
    } finally {
      conn?.disconnect()
    }
  }

  private fun buildNotification(): Notification {
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(
          NotificationChannel(CHANNEL_ID, "Delivery location sharing", NotificationManager.IMPORTANCE_LOW).apply {
            description = "Shown while your location is shared with customers."
            setShowBadge(false)
          })
    }
    val open = packageManager.getLaunchIntentForPackage(packageName)
    val tap =
        open?.let {
          PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        }
    return NotificationCompat.Builder(this, CHANNEL_ID)
        .setSmallIcon(applicationInfo.icon)
        .setContentTitle("Sharing your location")
        .setContentText("Customers can follow you while you're online or delivering.")
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setCategory(NotificationCompat.CATEGORY_SERVICE)
        .setPriority(NotificationCompat.PRIORITY_LOW)
        .setContentIntent(tap)
        .build()
  }

  private fun shutdown() {
    main.removeCallbacks(heartbeat)
    if (tracking) fused.removeLocationUpdates(callback)
    tracking = false
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  override fun onDestroy() {
    main.removeCallbacks(heartbeat)
    if (tracking) fused.removeLocationUpdates(callback)
    io.shutdown()
    super.onDestroy()
  }

  companion object {
    private const val TAG = "LocationTracking"
    private const val CHANNEL_ID = "driver_location"
    private const val NOTIFICATION_ID = 4242
    private const val GPS_INTERVAL_MS = 5_000L
    private const val GPS_FASTEST_MS = 3_000L
    private const val GPS_MIN_DISTANCE_M = 10f
    private const val HEARTBEAT_CHECK_MS = 5_000L
  }
}

/** What the service needs, persisted so a restart can resume without the app. */
data class TrackingConfig(
    val supabaseUrl: String,
    val anonKey: String,
    val token: String,
    val expiresAtMs: Long,
    val minIntervalMs: Long,
    val minDistanceM: Float,
    val heartbeatMs: Long,
) {
  fun isExpired() = System.currentTimeMillis() >= expiresAtMs

  companion object {
    private const val PREFS = "driver_location_tracking"

    fun save(context: Context, c: TrackingConfig) {
      context
          .getSharedPreferences(PREFS, Context.MODE_PRIVATE)
          .edit()
          .putString("url", c.supabaseUrl)
          .putString("anonKey", c.anonKey)
          .putString("token", c.token)
          .putLong("expiresAt", c.expiresAtMs)
          .putLong("minIntervalMs", c.minIntervalMs)
          .putFloat("minDistanceM", c.minDistanceM)
          .putLong("heartbeatMs", c.heartbeatMs)
          .apply()
    }

    fun load(context: Context): TrackingConfig? {
      val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val url = p.getString("url", null) ?: return null
      val key = p.getString("anonKey", null) ?: return null
      val token = p.getString("token", null) ?: return null
      return TrackingConfig(
          url,
          key,
          token,
          p.getLong("expiresAt", 0L),
          p.getLong("minIntervalMs", 10_000L),
          p.getFloat("minDistanceM", 20f),
          p.getLong("heartbeatMs", 30_000L),
      )
    }

    fun clear(context: Context) {
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
    }
  }
}
