package expo.modules.usagestats

import android.app.AppOpsManager
import android.app.usage.UsageStatsManager
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Process
import android.provider.Settings
import androidx.core.content.ContextCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Calendar

class UsageStatsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("UsageStats")

    AsyncFunction("hasUsageAccess") {
      hasUsageAccessInternal(context)
    }

    AsyncFunction("openUsageAccessSettings") {
      val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
      true
    }

    AsyncFunction("getTodayAppUsage") {
      queryTodayAppUsage(context)
    }

    AsyncFunction("startAppLimitWatcher") { configJson: String ->
      val prefs = context.getSharedPreferences(AppLimitWatcherService.PREFS_NAME, Context.MODE_PRIVATE)
      prefs.edit()
        .putString(AppLimitWatcherService.KEY_CONFIG_JSON, configJson)
        .putBoolean(AppLimitWatcherService.KEY_WATCHER_ENABLED, true)
        .apply()

      val intent = Intent(context, AppLimitWatcherService::class.java).apply {
        action = AppLimitWatcherService.ACTION_START
      }
      ContextCompat.startForegroundService(context, intent)
      true
    }

    AsyncFunction("updateWatcherContext") { contextJson: String ->
      val prefs = context.getSharedPreferences(AppLimitWatcherService.PREFS_NAME, Context.MODE_PRIVATE)
      prefs.edit()
        .putString(AppLimitWatcherService.KEY_CONFIG_JSON, contextJson)
        .apply()
      true
    }

    AsyncFunction("stopAppLimitWatcher") {
      val prefs = context.getSharedPreferences(AppLimitWatcherService.PREFS_NAME, Context.MODE_PRIVATE)
      prefs.edit()
        .putBoolean(AppLimitWatcherService.KEY_WATCHER_ENABLED, false)
        .apply()

      val intent = Intent(context, AppLimitWatcherService::class.java)
      context.stopService(intent)
      true
    }

    AsyncFunction("isWatcherRunning") {
      AppLimitWatcherService.isRunning
    }

    AsyncFunction("getNudgeTimestamps") {
      val nudgePrefs = context.getSharedPreferences(AppLimitWatcherService.NUDGE_PREFS_NAME, Context.MODE_PRIVATE)
      val out = mutableMapOf<String, Long>()
      for ((key, value) in nudgePrefs.all) {
        if (key.startsWith(AppLimitWatcherService.PREFIX_LAST_NUDGED) && value is Long) {
          val pkg = key.removePrefix(AppLimitWatcherService.PREFIX_LAST_NUDGED)
          out[pkg] = value
        }
      }
      out
    }

    AsyncFunction("finishOverlay") {
      appContext.currentActivity?.finish()
      true
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("openMainAppRoute") { route: String ->
      val safeRoute = if (route.isBlank()) "Home" else route.trim()
      val intent = Intent(Intent.ACTION_VIEW, Uri.parse("amgfocusflow://screen/$safeRoute")).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      }
      context.startActivity(intent)
      appContext.currentActivity?.finish()
      true
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("pinWidgetProvider") { widgetName: String ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
        return@AsyncFunction false
      }
      val hostCtx: Context = appContext.currentActivity ?: context
      val awm = AppWidgetManager.getInstance(hostCtx)
      if (!awm.isRequestPinAppWidgetSupported) {
        return@AsyncFunction false
      }
      val pkg = hostCtx.packageName
      val cleanName = widgetName.trim()
      val candidates = listOf(
        "$pkg.widget.$cleanName",
        "$pkg.$cleanName"
      )
      var pinned = false
      for (cls in candidates) {
        try {
          val provider = ComponentName(pkg, cls)
          val exists = awm.installedProviders.any { it.provider == provider }
          if (exists) {
            pinned = awm.requestPinAppWidget(provider, null, null)
            if (pinned) break
          }
        } catch (_: Throwable) {
          // try next candidate
        }
      }
      pinned
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("enableVoiceMicRouting") { profile: String ->
      try {
        val am = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        // MODE_IN_COMMUNICATION activates phone-call grade AEC, Noise Suppression & AGC
        am.mode = AudioManager.MODE_IN_COMMUNICATION
        val cleanProfile = profile.trim().lowercase()
        var routedDevice = "built_in_comm"

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          val devices = am.availableCommunicationDevices
          val btDevice = devices.firstOrNull {
            it.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO ||
              it.type == AudioDeviceInfo.TYPE_BLE_HEADSET
          }
          val preferBt = cleanProfile == "bluetooth" || cleanProfile == "auto"
          if (preferBt && btDevice != null) {
            am.setCommunicationDevice(btDevice)
            routedDevice = "bluetooth"
          } else {
            val builtin = devices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
            if (builtin != null && (cleanProfile == "far_field" || cleanProfile == "auto")) {
              am.setCommunicationDevice(builtin)
              routedDevice = "far_field"
            }
          }
        } else {
          val preferBt = cleanProfile == "bluetooth" || cleanProfile == "auto"
          @Suppress("DEPRECATION")
          if (preferBt && am.isBluetoothScoAvailableOffCall) {
            am.startBluetoothSco()
            am.isBluetoothScoOn = true
            routedDevice = "bluetooth"
          } else if (cleanProfile == "far_field") {
            am.isSpeakerphoneOn = true
            routedDevice = "far_field"
          }
        }
        mapOf("ok" to true, "route" to routedDevice)
      } catch (e: Throwable) {
        mapOf("ok" to false, "route" to "default", "error" to (e.message ?: "audio_route_error"))
      }
    }

    AsyncFunction("disableVoiceMicRouting") {
      try {
        val am = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          am.clearCommunicationDevice()
        } else {
          @Suppress("DEPRECATION")
          if (am.isBluetoothScoOn) {
            am.isBluetoothScoOn = false
            am.stopBluetoothSco()
          }
          @Suppress("DEPRECATION")
          am.isSpeakerphoneOn = false
        }
        am.mode = AudioManager.MODE_NORMAL
        true
      } catch (_: Throwable) {
        false
      }
    }
  }

  private fun hasUsageAccessInternal(ctx: Context): Boolean {
    return try {
      val appOps = ctx.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
      val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        appOps.unsafeCheckOpNoThrow(
          AppOpsManager.OPSTR_GET_USAGE_STATS,
          Process.myUid(),
          ctx.packageName
        )
      } else {
        @Suppress("DEPRECATION")
        appOps.checkOpNoThrow(
          AppOpsManager.OPSTR_GET_USAGE_STATS,
          Process.myUid(),
          ctx.packageName
        )
      }
      mode == AppOpsManager.MODE_ALLOWED
    } catch (_: Throwable) {
      false
    }
  }

  private fun queryTodayAppUsage(ctx: Context): List<Map<String, Any>> {
    if (!hasUsageAccessInternal(ctx)) {
      return emptyList()
    }
    return try {
      val usm = ctx.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
      val cal = Calendar.getInstance().apply {
        set(Calendar.HOUR_OF_DAY, 0)
        set(Calendar.MINUTE, 0)
        set(Calendar.SECOND, 0)
        set(Calendar.MILLISECOND, 0)
      }
      val startOfDay = cal.timeInMillis
      val now = System.currentTimeMillis()
      val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, startOfDay, now) ?: emptyList()

      val aggregated = mutableMapOf<String, Pair<Long, Long>>() // pkg -> (totalMs, lastUsed)
      for (item in stats) {
        val pkg = item.packageName ?: continue
        if (pkg == ctx.packageName || pkg.isBlank()) continue
        val prev = aggregated[pkg]
        val nextTotal = (prev?.first ?: 0L) + item.totalTimeInForeground
        val nextLast = maxOf(prev?.second ?: 0L, item.lastTimeUsed)
        if (nextTotal > 0L) {
          aggregated[pkg] = Pair(nextTotal, nextLast)
        }
      }

      val pm = ctx.packageManager
      aggregated.entries
        .mapNotNull { (pkg, pair) ->
          val totalMinutes = (pair.first / 60_000L).toInt()
          if (totalMinutes <= 0 && pair.second < startOfDay) return@mapNotNull null
          val appLabel = try {
            val ai = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
              pm.getApplicationInfo(pkg, PackageManager.ApplicationInfoFlags.of(0))
            } else {
              @Suppress("DEPRECATION")
              pm.getApplicationInfo(pkg, 0)
            }
            pm.getApplicationLabel(ai).toString()
          } catch (_: Throwable) {
            pkg.substringAfterLast('.')
          }
          mapOf<String, Any>(
            "packageName" to pkg,
            "appName" to appLabel,
            "totalMinutes" to totalMinutes,
            "lastTimeUsed" to pair.second
          )
        }
        .sortedByDescending { (it["totalMinutes"] as? Int) ?: 0 }
        .take(40)
    } catch (_: Throwable) {
      emptyList()
    }
  }
}
