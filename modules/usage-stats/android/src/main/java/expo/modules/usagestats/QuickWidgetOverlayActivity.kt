package expo.modules.usagestats

import android.content.Intent
import android.os.Bundle
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.bridge.Arguments
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.facebook.react.modules.core.DeviceEventManagerModule

/**
 * Lightweight translucent floating dropdown Activity rendered directly over the
 * user's phone wallpaper when tapping `+ Add` (`amgfocusflow://quick/menu`)
 * on an AMG Focus Flow home-screen widget — never opens the full app.
 */
class QuickWidgetOverlayActivity : ReactActivity() {
  private var overlayMode: String = "task"
  private var openDropdownMenu: Boolean = true

  override fun onCreate(savedInstanceState: Bundle?) {
    applyIntentParams(intent)
    super.onCreate(savedInstanceState)
    @Suppress("DEPRECATION")
    overridePendingTransition(0, 0)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    applyIntentParams(intent)
    emitIntentUpdateToJs()
  }

  override fun finish() {
    super.finish()
    @Suppress("DEPRECATION")
    overridePendingTransition(0, 0)
  }

  override fun getMainComponentName(): String = "QuickWidgetOverlayScreen"

  override fun createReactActivityDelegate(): ReactActivityDelegate {
    return object : DefaultReactActivityDelegate(
      this,
      mainComponentName,
      DefaultNewArchitectureEntryPoint.fabricEnabled
    ) {
      override fun getLaunchOptions(): Bundle {
        return Bundle().apply {
          putString("mode", overlayMode)
          putBoolean("openDropdown", openDropdownMenu)
        }
      }
    }
  }

  private fun applyIntentParams(inIntent: Intent?) {
    val uri = inIntent?.data
    val pathSeg = uri?.lastPathSegment?.lowercase()?.trim() ?: ""
    val queryMode = uri?.getQueryParameter("mode")?.lowercase()?.trim() ?: ""
    val candidate = if (queryMode.isNotEmpty()) queryMode else pathSeg

    if (candidate == "menu" || candidate.isEmpty()) {
      openDropdownMenu = true
      overlayMode = "task"
      return
    }

    openDropdownMenu = false
    overlayMode = when (candidate) {
      "task" -> "task"
      "todo" -> "todo"
      "reminder" -> "reminder"
      "sticky" -> "sticky"
      "voice", "mic" -> "voice"
      else -> "task"
    }
  }

  private fun emitIntentUpdateToJs() {
    try {
      val reactContext = reactHost?.currentReactContext ?: return
      val payload = Arguments.createMap().apply {
        putString("mode", overlayMode)
        putBoolean("openDropdown", openDropdownMenu)
      }
      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("onQuickOverlayIntent", payload)
    } catch (_: Throwable) {
      // Safe no-op if React context is still booting
    }
  }
}
