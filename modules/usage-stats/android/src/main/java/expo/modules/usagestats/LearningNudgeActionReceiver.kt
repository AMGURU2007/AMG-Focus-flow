package expo.modules.usagestats

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationManagerCompat

class LearningNudgeActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != ACTION_SNOOZE_5) return

    val pkg = intent.getStringExtra(EXTRA_PACKAGE_NAME) ?: return
    val notifId = intent.getIntExtra(EXTRA_NOTIFICATION_ID, -1)
    if (notifId >= 0) {
      NotificationManagerCompat.from(context).cancel(notifId)
    }

    val now = System.currentTimeMillis()
    val snoozeUntil = now + 5 * 60_000L
    val prefs = context.getSharedPreferences(AppLimitWatcherService.NUDGE_PREFS_NAME, Context.MODE_PRIVATE)
    prefs.edit()
      .putLong(AppLimitWatcherService.PREFIX_SNOOZE_UNTIL + pkg, snoozeUntil)
      .putLong(AppLimitWatcherService.PREFIX_LAST_NUDGED + pkg, now)
      .apply()
  }

  companion object {
    const val ACTION_SNOOZE_5 = "expo.modules.usagestats.ACTION_SNOOZE_5"
    const val EXTRA_PACKAGE_NAME = "extra_package_name"
    const val EXTRA_NOTIFICATION_ID = "extra_notification_id"
  }
}
