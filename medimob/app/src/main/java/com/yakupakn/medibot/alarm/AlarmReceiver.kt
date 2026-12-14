package com.yakupakn.medibot.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import java.io.File

/** Alarm tetiklendiğinde ve bildirim eylemlerinde çalışır. */
class AlarmReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getStringExtra(AlarmScheduler.EXTRA_ID) ?: return
        val action = intent.action ?: return
        val store = AlarmStore(File(context.filesDir, "alarms.json"))
        val history = AlarmHistory(File(context.filesDir, "alarm_history.json"))
        val alarm = store.find(id)
        val label = alarm?.label ?: intent.getStringExtra(AlarmScheduler.EXTRA_LABEL) ?: "İlaç"

        when (action) {
            AlarmScheduler.ACTION_FIRE -> {
                if (alarm == null) return
                AlarmNotifier.show(context, alarm)
                history.add(AlarmEvent(alarm.id, label, System.currentTimeMillis(), "caldi"))
                // Bir sonraki tekrarı kur (alarm silinmiş/kapatılmış olabilir).
                if (alarm.enabled) AlarmScheduler.schedule(context, alarm)
            }

            AlarmScheduler.ACTION_TAKEN -> {
                AlarmNotifier.cancel(context, id, label)
                history.add(AlarmEvent(id, label, System.currentTimeMillis(), AlarmHistory.ACTION_TAKEN))
                // Bildirimden "Aldım" denince cihaz da kapatsın.
                AlarmSync.send(context, "taken", label)
            }

            AlarmScheduler.ACTION_SNOOZE -> {
                AlarmNotifier.cancel(context, id, label)
                history.add(AlarmEvent(id, label, System.currentTimeMillis(), AlarmHistory.ACTION_SNOOZE))
                AlarmSync.send(context, "snooze", label)
                val a = alarm ?: return
                AlarmScheduler.scheduleAt(
                    context, a,
                    System.currentTimeMillis() + a.snoozeMinutes * 60_000L
                )
            }

            AlarmScheduler.ACTION_DISMISS -> {
                AlarmNotifier.cancel(context, id, label)
            }
        }
    }
}

/** Yeniden başlatma / saat değişimi sonrası alarmları geri kurar. */
class AlarmRescheduleReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action == Intent.ACTION_BOOT_COMPLETED) {
            // Kanallar ve tam ekran izni yeniden hazırlansın.
            AlarmNotifier.ensureChannels(context)
        }
        AlarmScheduler.rescheduleAll(context)
    }
}
