package expo.modules.resttimer

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Acciones de la notificación (−15 s, +15 s, Saltar) y alarma de fin de descanso. */
class RestTimerReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      RestTimerEngine.ACTION_PLUS -> RestTimerEngine.adjust(context, 15)
      RestTimerEngine.ACTION_MINUS -> RestTimerEngine.adjust(context, -15)
      RestTimerEngine.ACTION_SKIP -> RestTimerEngine.skip(context)
      RestTimerEngine.ACTION_FIRE -> RestTimerEngine.fire(context)
    }
  }
}
