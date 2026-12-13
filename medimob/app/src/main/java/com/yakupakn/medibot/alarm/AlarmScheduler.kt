package com.yakupakn.medibot.alarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build

/** AlarmManager ile alarmları kurar/iptal eder. */
object AlarmScheduler {

    const val ACTION_FIRE = "com.yakupakn.medibot.action.ALARM_FIRE"
    const val ACTION_TAKEN = "com.yakupakn.medibot.action.ALARM_TAKEN"
    const val ACTION_SNOOZE = "com.yakupakn.medibot.action.ALARM_SNOOZE"
    const val ACTION_DISMISS = "com.yakupakn.medibot.action.ALARM_DISMISS"
    const val EXTRA_ID = "alarm_id"
    const val EXTRA_LABEL = "alarm_label"

    private fun manager(context: Context): AlarmManager? =
        context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager

    private fun requestCode(id: String): Int = id.hashCode()

    fun pendingIntent(context: Context, alarm: Alarm, action: String = ACTION_FIRE): PendingIntent {
        val intent = Intent(context, AlarmReceiver::class.java).apply {
            this.action = action
            putExtra(EXTRA_ID, alarm.id)
            putExtra(EXTRA_LABEL, alarm.label)
        }
        return PendingIntent.getBroadcast(
            context, requestCode(alarm.id), intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    fun canScheduleExact(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
        val am = manager(context) ?: return false
        return am.canScheduleExactAlarms()
    }

    /** Sıradaki çalma zamanını kurar. Alarm geçersizse iptal eder. */
    fun schedule(context: Context, alarm: Alarm, fromMillis: Long = System.currentTimeMillis()) {
        val am = manager(context) ?: return
        val pi = pendingIntent(context, alarm)
        am.cancel(pi)
        if (!alarm.enabled) return
        val at = AlarmMath.nextTrigger(alarm, fromMillis + 1_000) ?: return
        setAlarm(am, at, pi)
    }

    /** Belirli bir ana kurar (erteleme için). */
    fun scheduleAt(context: Context, alarm: Alarm, atMillis: Long) {
        val am = manager(context) ?: return
        setAlarm(am, atMillis, pendingIntent(context, alarm))
    }

    private fun setAlarm(am: AlarmManager, atMillis: Long, pi: PendingIntent) {
        try {
            when {
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms() ->
                    // Kesin alarm izni yok: yaklaşık kur, alarm yine de çalsın.
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMillis, pi)
                else ->
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMillis, pi)
            }
        } catch (_: SecurityException) {
            try {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMillis, pi)
            } catch (_: Exception) {
            }
        }
    }

    fun cancel(context: Context, alarm: Alarm) {
        val am = manager(context) ?: return
        am.cancel(pendingIntent(context, alarm))
    }

    fun rescheduleAll(context: Context) {
        AlarmStore(java.io.File(context.filesDir, "alarms.json")).load().forEach { a ->
            if (a.enabled) schedule(context, a) else cancel(context, a)
        }
    }
}
