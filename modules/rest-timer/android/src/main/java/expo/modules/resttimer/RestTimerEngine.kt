package expo.modules.resttimer

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/**
 * Lógica del temporizador de descanso, compartida por el módulo (JS) y el receptor
 * de acciones/alarma (funciona aunque la app esté cerrada).
 *
 * - Notificación fija con cuenta atrás nativa (cronómetro hacia atrás) y acciones
 *   −15 s, +15 s y Saltar. En Android 16 se pide como «Live Update» (promocionada).
 * - Alarma exacta (setAlarmClock, no se retrasa en reposo) que, al terminar, publica
 *   una alerta con sonido de alarma, vibración y prioridad alta (encima de otras apps).
 * - Estado en SharedPreferences: la app lo lee al volver (las acciones lo cambian).
 */
object RestTimerEngine {
  const val CHANNEL_ONGOING = "rest_timer_ongoing_v1"
  const val CHANNEL_ALERT = "rest_timer_alert_v1"
  const val NOTIF_ONGOING = 41001
  const val NOTIF_ALERT = 41002
  const val ACTION_PLUS = "expo.modules.resttimer.PLUS"
  const val ACTION_MINUS = "expo.modules.resttimer.MINUS"
  const val ACTION_SKIP = "expo.modules.resttimer.SKIP"
  const val ACTION_FIRE = "expo.modules.resttimer.FIRE"
  private const val PREFS = "rest_timer_state"
  private val VIBRATION = longArrayOf(0, 500, 250, 500, 250, 700)

  data class State(val endAt: Long, val totalS: Int, val label: String)

  /** Avisa al módulo JS (si la app está viva): estado nuevo o null, y si ha terminado. */
  @Volatile
  var listener: ((State?, Boolean) -> Unit)? = null

  // ───────── Estado ─────────

  fun load(ctx: Context): State? {
    val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val end = p.getLong("endAt", 0L)
    if (end <= 0L) return null
    return State(end, p.getInt("totalS", 0), p.getString("label", "") ?: "")
  }

  private fun save(ctx: Context, s: State?) {
    val e = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
    if (s == null) e.clear() else e.putLong("endAt", s.endAt).putInt("totalS", s.totalS).putString("label", s.label)
    e.apply()
  }

  // ───────── Acciones ─────────

  fun start(ctx: Context, endAt: Long, totalS: Int, label: String) {
    val s = State(endAt, totalS, label)
    save(ctx, s)
    ensureChannels(ctx)
    nm(ctx).cancel(NOTIF_ALERT)
    postOngoing(ctx, s)
    scheduleAlarm(ctx, endAt)
  }

  /** Suma o resta segundos. Si el descanso llega a 0, termina (como «Saltar»). */
  fun adjust(ctx: Context, deltaS: Int): State? {
    val cur = load(ctx) ?: return null
    val now = System.currentTimeMillis()
    val newEnd = cur.endAt + deltaS * 1000L
    if (newEnd - now < 1000L) {
      skip(ctx)
      return null
    }
    val remainingS = ((newEnd - now) / 1000L).toInt()
    val s = State(newEnd, maxOf(remainingS, cur.totalS + deltaS), cur.label)
    save(ctx, s)
    postOngoing(ctx, s)
    scheduleAlarm(ctx, newEnd)
    listener?.invoke(s, false)
    return s
  }

  fun skip(ctx: Context) {
    save(ctx, null)
    nm(ctx).cancel(NOTIF_ONGOING)
    cancelAlarm(ctx)
    listener?.invoke(null, false)
  }

  /** Llamado por la alarma exacta al terminar el descanso. */
  fun fire(ctx: Context) {
    val s = load(ctx) ?: return
    val now = System.currentTimeMillis()
    // Alarma antigua (el descanso se alargó después): reprogramar y no avisar.
    if (s.endAt - now > 1500L) {
      scheduleAlarm(ctx, s.endAt)
      return
    }
    save(ctx, null)
    nm(ctx).cancel(NOTIF_ONGOING)
    postAlert(ctx, s.label)
    listener?.invoke(null, true)
  }

  // ───────── Notificaciones ─────────

  fun ensureChannels(ctx: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = nm(ctx)
    if (manager.getNotificationChannel(CHANNEL_ONGOING) == null) {
      val ch = NotificationChannel(CHANNEL_ONGOING, "Descanso en curso", NotificationManager.IMPORTANCE_LOW)
      ch.description = "Cuenta atrás del descanso entre series, con −15 s, +15 s y Saltar"
      ch.setShowBadge(false)
      ch.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      manager.createNotificationChannel(ch)
    }
    if (manager.getNotificationChannel(CHANNEL_ALERT) == null) {
      val ch = NotificationChannel(CHANNEL_ALERT, "Fin del descanso (alarma)", NotificationManager.IMPORTANCE_HIGH)
      ch.description = "Aviso con sonido y vibración al terminar el descanso"
      ch.enableVibration(true)
      ch.vibrationPattern = VIBRATION
      ch.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
        ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
      val attrs = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()
      ch.setSound(uri, attrs)
      manager.createNotificationChannel(ch)
    }
  }

  private fun nm(ctx: Context) = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  private fun smallIcon(ctx: Context): Int {
    val id = ctx.resources.getIdentifier("notification_icon", "drawable", ctx.packageName)
    return if (id != 0) id else ctx.applicationInfo.icon
  }

  private fun flags() = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

  private fun openAppIntent(ctx: Context, requestCode: Int): PendingIntent? {
    val launch = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: return null
    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(ctx, requestCode, launch, flags())
  }

  private fun actionIntent(ctx: Context, action: String, requestCode: Int): PendingIntent {
    val i = Intent(ctx, RestTimerReceiver::class.java).setAction(action).setPackage(ctx.packageName)
    return PendingIntent.getBroadcast(ctx, requestCode, i, flags())
  }

  @Suppress("DEPRECATION")
  private fun builder(ctx: Context, channel: String): Notification.Builder =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(ctx, channel) else Notification.Builder(ctx)

  private fun action(ctx: Context, icon: Int, title: String, pi: PendingIntent): Notification.Action =
    Notification.Action.Builder(Icon.createWithResource(ctx, icon), title, pi).build()

  fun postOngoing(ctx: Context, s: State) {
    ensureChannels(ctx)
    val icon = smallIcon(ctx)
    val b = builder(ctx, CHANNEL_ONGOING)
      .setSmallIcon(icon)
      .setContentTitle("Descanso")
      .setContentText(if (s.label.isNotEmpty()) "Siguiente: ${s.label}" else "Siguiente serie")
      .setUsesChronometer(true)
      .setShowWhen(true)
      .setWhen(s.endAt)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setCategory(Notification.CATEGORY_PROGRESS)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .addAction(action(ctx, icon, "−15 s", actionIntent(ctx, ACTION_MINUS, 11)))
      .addAction(action(ctx, icon, "+15 s", actionIntent(ctx, ACTION_PLUS, 12)))
      .addAction(action(ctx, icon, "Saltar", actionIntent(ctx, ACTION_SKIP, 13)))
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) b.setChronometerCountDown(true)
    openAppIntent(ctx, 10)?.let { b.setContentIntent(it) }
    if (Build.VERSION.SDK_INT >= 36) applyLiveUpdate(b, s)
    try {
      nm(ctx).notify(NOTIF_ONGOING, b.build())
    } catch (e: SecurityException) {
      // Sin permiso de notificaciones: la alarma sigue programada.
    }
  }

  /**
   * Android 16 (API 36): pide que la notificación sea un «Live Update» (chip en la barra
   * de estado) y le pone una barra de progreso. Por reflexión, para que un cambio de nombre
   * en la API no rompa la compilación ni el resto de la notificación.
   */
  private fun applyLiveUpdate(b: Notification.Builder, s: State) {
    // Petición de promoción: el extra que usa también NotificationCompat.setRequestPromotedOngoing.
    b.addExtras(Bundle().apply { putBoolean("android.requestPromotedOngoing", true) })
    try {
      Notification.Builder::class.java.getMethod("setRequestPromotedOngoing", Boolean::class.javaPrimitiveType).invoke(b, true)
    } catch (e: Throwable) {
    }
    try {
      val remaining = ((s.endAt - System.currentTimeMillis()) / 1000L).coerceAtLeast(0L)
      Notification.Builder::class.java.getMethod("setShortCriticalText", String::class.java).invoke(b, "${remaining}s")
    } catch (e: Throwable) {
    }
    try {
      val styleClass = Class.forName("android.app.Notification\$ProgressStyle")
      val style = styleClass.getConstructor().newInstance()
      val total = (s.totalS * 1000).coerceAtLeast(1000)
      val done = (total - (s.endAt - System.currentTimeMillis())).toInt().coerceIn(0, total)
      val segClass = Class.forName("android.app.Notification\$ProgressStyle\$Segment")
      val seg = segClass.getConstructor(Int::class.javaPrimitiveType).newInstance(total)
      styleClass.getMethod("setProgressSegments", List::class.java).invoke(style, listOf(seg))
      styleClass.getMethod("setProgress", Int::class.javaPrimitiveType).invoke(style, done)
      Notification.Builder::class.java.getMethod("setStyle", Notification.Style::class.java).invoke(b, style)
    } catch (e: Throwable) {
    }
  }

  /** Alerta de fin de descanso: sonido de alarma, vibración y aviso encima de otras apps. */
  @Suppress("DEPRECATION")
  fun postAlert(ctx: Context, label: String) {
    ensureChannels(ctx)
    val b = builder(ctx, CHANNEL_ALERT)
      .setSmallIcon(smallIcon(ctx))
      .setContentTitle("¡Descanso terminado!")
      .setContentText(if (label.isNotEmpty()) "A por la siguiente serie: $label" else "A por la siguiente serie")
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setAutoCancel(true)
      .setPriority(Notification.PRIORITY_MAX)
      .setVibrate(VIBRATION)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) b.setTimeoutAfter(60_000L)
    openAppIntent(ctx, 20)?.let {
      b.setContentIntent(it)
      // Pantalla completa (si el sistema lo permite): enciende la pantalla con el móvil bloqueado.
      if (canUseFullScreen(ctx)) b.setFullScreenIntent(it, true)
    }
    try {
      nm(ctx).notify(NOTIF_ALERT, b.build())
    } catch (e: SecurityException) {
    }
    vibrate(ctx)
  }

  @Suppress("DEPRECATION")
  private fun vibrate(ctx: Context) {
    try {
      val v: Vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        (ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
      } else {
        ctx.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        v.vibrate(VibrationEffect.createWaveform(VIBRATION, -1))
      } else {
        v.vibrate(VIBRATION, -1)
      }
    } catch (e: Throwable) {
    }
  }

  // ───────── Alarma exacta ─────────

  private fun alarmManager(ctx: Context) = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager

  fun canScheduleExact(ctx: Context): Boolean =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) alarmManager(ctx).canScheduleExactAlarms() else true

  fun canUseFullScreen(ctx: Context): Boolean =
    if (Build.VERSION.SDK_INT >= 34) nm(ctx).canUseFullScreenIntent() else true

  fun canPostPromoted(ctx: Context): Boolean? {
    if (Build.VERSION.SDK_INT < 36) return null
    return try {
      NotificationManager::class.java.getMethod("canPostPromotedNotifications").invoke(nm(ctx)) as? Boolean
    } catch (e: Throwable) {
      null
    }
  }

  private fun scheduleAlarm(ctx: Context, at: Long) {
    val am = alarmManager(ctx)
    val pi = actionIntent(ctx, ACTION_FIRE, 14)
    try {
      if (canScheduleExact(ctx)) {
        // setAlarmClock: exacta y sin retrasos en reposo profundo (Doze).
        am.setAlarmClock(AlarmManager.AlarmClockInfo(at, openAppIntent(ctx, 15)), pi)
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
      } else {
        am.set(AlarmManager.RTC_WAKEUP, at, pi)
      }
    } catch (e: SecurityException) {
      am.set(AlarmManager.RTC_WAKEUP, at, pi)
    }
  }

  private fun cancelAlarm(ctx: Context) {
    alarmManager(ctx).cancel(actionIntent(ctx, ACTION_FIRE, 14))
  }
}
