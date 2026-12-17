package expo.modules.resttimer

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Puente JS del temporizador de descanso nativo (solo Android, en el APK). */
class RestTimerModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun stateMap(s: RestTimerEngine.State?): Map<String, Any?>? =
    s?.let { mapOf("endAt" to it.endAt.toDouble(), "totalS" to it.totalS, "label" to it.label) }

  override fun definition() = ModuleDefinition {
    Name("RestTimer")

    Events("onChange")

    OnStartObserving {
      RestTimerEngine.listener = { s, finished ->
        sendEvent("onChange", mapOf("state" to stateMap(s), "finished" to finished))
      }
    }

    OnStopObserving {
      RestTimerEngine.listener = null
    }

    Function("start") { endAt: Double, totalS: Int, label: String ->
      RestTimerEngine.start(context, endAt.toLong(), totalS, label)
    }

    Function("adjust") { deltaS: Int ->
      stateMap(RestTimerEngine.adjust(context, deltaS))
    }

    Function("skip") {
      RestTimerEngine.skip(context)
    }

    Function("getState") {
      stateMap(RestTimerEngine.load(context))
    }

    Function("testAlert") {
      RestTimerEngine.postAlert(context, "Prueba del aviso")
    }

    Function("status") {
      val ctx = context
      val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as android.app.NotificationManager
      val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
      mapOf(
        "sdk" to Build.VERSION.SDK_INT,
        "notifications" to nm.areNotificationsEnabled(),
        "exactAlarms" to RestTimerEngine.canScheduleExact(ctx),
        "fullScreen" to RestTimerEngine.canUseFullScreen(ctx),
        "batteryUnrestricted" to pm.isIgnoringBatteryOptimizations(ctx.packageName),
        "liveUpdates" to RestTimerEngine.canPostPromoted(ctx),
      )
    }

    /** Abre el ajuste del sistema correspondiente. */
    Function("openSettings") { which: String ->
      val ctx = context
      val pkg = ctx.packageName
      val pkgUri = Uri.parse("package:$pkg")
      val intent = when (which) {
        "exactAlarms" ->
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pkgUri) else null
        "fullScreen" ->
          if (Build.VERSION.SDK_INT >= 34) Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, pkgUri) else null
        "battery" -> Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
        else ->
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg)
          } else {
            null
          }
      } ?: Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri)
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        ctx.startActivity(intent)
      } catch (e: Exception) {
        val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ctx.startActivity(fallback)
      }
    }
  }
}
