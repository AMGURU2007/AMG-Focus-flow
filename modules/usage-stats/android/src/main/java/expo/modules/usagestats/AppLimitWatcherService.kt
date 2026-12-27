package expo.modules.usagestats

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONObject
import java.util.Calendar

class AppLimitWatcherService : Service() {
  private var workerThread: HandlerThread? = null
  private var workerHandler: Handler? = null

  private var currentForegroundPkg: String? = null
  private var sessionStartMs: Long = 0L

  private val pollRunnable = object : Runnable {
    override fun run() {
      try {
        checkForegroundLimits()
      } catch (_: Throwable) {
        // Never crash background watcher
      } finally {
        workerHandler?.postDelayed(this, POLL_INTERVAL_MS)
      }
    }
  }

  override fun onCreate() {
    super.onCreate()
    isRunning = true
    ensureChannels()
    startQuietForeground()

    workerThread = HandlerThread("AmgAppLimitWatcher").apply { start() }
    workerHandler = Handler(workerThread!!.looper)
    workerHandler?.post(pollRunnable)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    if (!prefs.getBoolean(KEY_WATCHER_ENABLED, false)) {
      stopSelf()
      return START_NOT_STICKY
    }
    return START_STICKY
  }

  override fun onDestroy() {
    isRunning = false
    workerHandler?.removeCallbacksAndMessages(null)
    workerThread?.quitSafely()
    workerHandler = null
    workerThread = null
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  private fun ensureChannels() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    val silentChannel = NotificationChannel(
      SILENT_CHANNEL_ID,
      "App Timer Watcher",
      NotificationManager.IMPORTANCE_LOW
    ).apply {
      description = "Lightweight background monitor for per-app focus limits"
      setShowBadge(false)
    }
    nm.createNotificationChannel(silentChannel)

    val nudgeChannel = NotificationChannel(
      LEARNING_NUDGE_CHANNEL_ID,
      "Learning Nudge Alerts",
      NotificationManager.IMPORTANCE_HIGH
    ).apply {
      description = "Heads-up learning switch nudges when app timers are reached"
      enableVibration(true)
      vibrationPattern = longArrayOf(0, 250, 120, 250)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    nm.createNotificationChannel(nudgeChannel)
  }

  private fun startQuietForeground() {
    val openIntent = Intent(Intent.ACTION_VIEW, Uri.parse("amgfocusflow://screen/Home")).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }
    val openPending = PendingIntent.getActivity(
      this,
      9001,
      openIntent,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    val notification = NotificationCompat.Builder(this, SILENT_CHANNEL_ID)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle("AMG Focus Flow · App Timers Active")
      .setContentText("Monitoring your custom limits quietly")
      .setOngoing(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setContentIntent(openPending)
      .build()

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(
        WATCHER_NOTIFICATION_ID,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
      )
    } else {
      startForeground(WATCHER_NOTIFICATION_ID, notification)
    }
  }

  private fun checkForegroundLimits() {
    val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    if (!prefs.getBoolean(KEY_WATCHER_ENABLED, false)) {
      stopSelf()
      return
    }
    val configStr = prefs.getString(KEY_CONFIG_JSON, null) ?: return
    val cfg = JSONObject(configStr)

    val focusModeActive = cfg.optBoolean("focusModeActive", false)
    val topTaskId = cfg.optString("topTaskId", "")
    val topTaskTitle = cfg.optString("topTaskTitle", "")
    val rulesArray = cfg.optJSONArray("rules") ?: return
    if (rulesArray.length() == 0) return

    val now = System.currentTimeMillis()
    val usm = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager

    // 1. Detect active foreground package via queryEvents
    val latestPkg = detectForegroundPackage(usm, now)
    if (!latestPkg.isNullOrBlank()) {
      if (latestPkg != currentForegroundPkg) {
        currentForegroundPkg = latestPkg
        sessionStartMs = now
      }
    }

    val fgPkg = currentForegroundPkg ?: return

    // Anti-annoyance safeguard: never nudge inside AMG Focus Flow or during active Focus Mode
    if (fgPkg == SELF_PACKAGE || fgPkg == packageName || focusModeActive) {
      return
    }

    // 2. Match rule for current foreground app
    var matchedRule: JSONObject? = null
    for (i in 0 until rulesArray.length()) {
      val item = rulesArray.optJSONObject(i) ?: continue
      if (item.optString("packageName") == fgPkg) {
        matchedRule = item
        break
      }
    }
    val rule = matchedRule ?: return

    val appName = rule.optString("appName", fgPkg.substringAfterLast('.'))
    val limitMinutes = maxOf(1, rule.optInt("limitMinutes", 5))
    val cooldownMinutes = maxOf(1, rule.optInt("cooldownMinutes", 10))
    val configLastNudged = rule.optLong("lastNudgedAt", 0L)

    val nudgePrefs = getSharedPreferences(NUDGE_PREFS_NAME, Context.MODE_PRIVATE)
    val localLastNudged = nudgePrefs.getLong(PREFIX_LAST_NUDGED + fgPkg, 0L)
    val lastNudgedAt = maxOf(configLastNudged, localLastNudged)
    val snoozeUntil = nudgePrefs.getLong(PREFIX_SNOOZE_UNTIL + fgPkg, 0L)

    if (now < snoozeUntil) return
    if (now - lastNudgedAt < cooldownMinutes * 60_000L) return

    val sessionMinutes = ((now - sessionStartMs) / 60_000L).toInt()
    val todayMinutes = queryTodayMinutesForPackage(usm, fgPkg, now)

    if (sessionMinutes >= limitMinutes || todayMinutes >= limitMinutes) {
      val displayMin = maxOf(limitMinutes, if (sessionMinutes >= limitMinutes) sessionMinutes else todayMinutes)
      nudgePrefs.edit()
        .putLong(PREFIX_LAST_NUDGED + fgPkg, now)
        .apply()
      postLearningNudgeNotification(
        packageName = fgPkg,
        appName = appName,
        minutes = displayMin,
        topTaskId = topTaskId,
        topTaskTitle = topTaskTitle
      )
    }
  }

  private fun detectForegroundPackage(usm: UsageStatsManager, now: Long): String? {
    val events = usm.queryEvents(now - 60_000L, now) ?: return null
    val event = UsageEvents.Event()
    var lastPkg: String? = null
    var lastTs = 0L

    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      val type = event.eventType
      val isResume = type == UsageEvents.Event.ACTIVITY_RESUMED ||
        @Suppress("DEPRECATION") (type == UsageEvents.Event.MOVE_TO_FOREGROUND)
      if (isResume && event.timeStamp >= lastTs && !event.packageName.isNullOrBlank()) {
        lastTs = event.timeStamp
        lastPkg = event.packageName
      }
    }
    return lastPkg
  }

  private fun queryTodayMinutesForPackage(usm: UsageStatsManager, pkg: String, now: Long): Int {
    val cal = Calendar.getInstance().apply {
      set(Calendar.HOUR_OF_DAY, 0)
      set(Calendar.MINUTE, 0)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }
    val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, cal.timeInMillis, now) ?: return 0
    var totalMs = 0L
    for (item in stats) {
      if (item.packageName == pkg) {
        totalMs += item.totalTimeInForeground
      }
    }
    return (totalMs / 60_000L).toInt()
  }

  private fun postLearningNudgeNotification(
    packageName: String,
    appName: String,
    minutes: Int,
    topTaskId: String,
    topTaskTitle: String
  ) {
    ensureChannels()
    val notifId = NUDGE_NOTIFICATION_BASE_ID + (packageName.hashCode() and 0x0FFF)

    val startUri = if (topTaskId.isNotBlank()) {
      "amgfocusflow://tasks/start?id=${Uri.encode(topTaskId)}"
    } else {
      "amgfocusflow://tasks/start"
    }
    val startIntent = Intent(Intent.ACTION_VIEW, Uri.parse(startUri)).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }
    val startPending = PendingIntent.getActivity(
      this,
      notifId + 1,
      startIntent,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    val snoozeIntent = Intent(this, LearningNudgeActionReceiver::class.java).apply {
      action = LearningNudgeActionReceiver.ACTION_SNOOZE_5
      putExtra(LearningNudgeActionReceiver.EXTRA_PACKAGE_NAME, packageName)
      putExtra(LearningNudgeActionReceiver.EXTRA_NOTIFICATION_ID, notifId)
    }
    val snoozePending = PendingIntent.getBroadcast(
      this,
      notifId + 2,
      snoozeIntent,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    val title = "⚡ ${minutes}m on $appName — Quick Learning Switch!"
    val body = if (topTaskTitle.isNotBlank()) {
      "You left over \"$topTaskTitle\" today. Tap now to knock out a quick focus sprint!"
    } else {
      "Take a quick 5-minute revision or note review sprint in AMG Focus Flow!"
    }

    val notification = NotificationCompat.Builder(this, LEARNING_NUDGE_CHANNEL_ID)
      .setSmallIcon(android.R.drawable.ic_popup_reminder)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setCategory(NotificationCompat.CATEGORY_MESSAGE)
      .setDefaults(NotificationCompat.DEFAULT_ALL)
      .setAutoCancel(true)
      .setContentIntent(startPending)
      .addAction(0, "Start Now", startPending)
      .addAction(0, "+5 min", snoozePending)
      .build()

    NotificationManagerCompat.from(this).notify(notifId, notification)
  }

  companion object {
    const val PREFS_NAME = "amg_app_watcher_prefs"
    const val NUDGE_PREFS_NAME = "amg_app_watcher_nudges"
    const val KEY_CONFIG_JSON = "config_json"
    const val KEY_WATCHER_ENABLED = "watcher_enabled"
    const val PREFIX_LAST_NUDGED = "last_nudged_"
    const val PREFIX_SNOOZE_UNTIL = "snooze_until_"
    const val ACTION_START = "expo.modules.usagestats.START_WATCHER"
    const val SILENT_CHANNEL_ID = "app_watcher_silent_channel"
    const val LEARNING_NUDGE_CHANNEL_ID = "learning_nudge_channel"
    const val WATCHER_NOTIFICATION_ID = 7701
    const val NUDGE_NOTIFICATION_BASE_ID = 8000
    const val POLL_INTERVAL_MS = 15_000L
    const val SELF_PACKAGE = "com.amg.focusflow"

    @Volatile
    var isRunning: Boolean = false
  }
}
