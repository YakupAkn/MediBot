package com.yakupakn.medibot.alarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build

/** Yüksek öncelikli alarm bildirimi + tam ekran çalma ekranı. */
object AlarmNotifier {

    private const val CH_SOUND = "medibot_alarm_sound"
    private const val CH_SILENT = "medibot_alarm_silent"

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        val sound = NotificationChannel(
            CH_SOUND, "İlaç alarmı (sesli)", NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "İlaç saati geldiğinde sesli uyarır."
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 600, 400, 600)
            setSound(
                RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            )
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }
        val silent = NotificationChannel(
            CH_SILENT, "İlaç alarmı (sessiz)", NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Ses çalmadan yalnızca ekranda ve titreşimle uyarır."
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 600, 400, 600)
            setSound(null, null)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }
        nm.createNotificationChannel(sound)
        nm.createNotificationChannel(silent)
    }

    fun show(context: Context, alarm: Alarm) {
        ensureChannels(context)
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        val full = Intent(context, AlarmActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(AlarmScheduler.EXTRA_ID, alarm.id)
            putExtra(AlarmScheduler.EXTRA_LABEL, alarm.label)
        }
        val fullPi = PendingIntent.getActivity(
            context, alarm.id.hashCode(), full,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        fun actionPi(action: String, code: Int): PendingIntent {
            val i = Intent(context, AlarmReceiver::class.java).apply {
                this.action = action
                putExtra(AlarmScheduler.EXTRA_ID, alarm.id)
                putExtra(AlarmScheduler.EXTRA_LABEL, alarm.label)
            }
            return PendingIntent.getBroadcast(
                context, alarm.id.hashCode() + code, i,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }

        val builder = Notification.Builder(
            context, if (alarm.sound) CH_SOUND else CH_SILENT
        )
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle("💊 ${alarm.label}")
            .setContentText("${alarm.timeText} · İlaç zamanı geldi")
            .setCategory(Notification.CATEGORY_ALARM)
            .setPriority(Notification.PRIORITY_MAX)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setAutoCancel(false)
            .setOngoing(true)
            .setContentIntent(fullPi)
            .setFullScreenIntent(fullPi, true)
            .addAction(
                Notification.Action.Builder(
                    android.R.drawable.ic_menu_agenda, "✅ Aldım", actionPi(AlarmScheduler.ACTION_TAKEN, 1)
                ).build()
            )
            .addAction(
                Notification.Action.Builder(
                    android.R.drawable.ic_popup_reminder, "⏰ ${alarm.snoozeMinutes} dk ertele",
                    actionPi(AlarmScheduler.ACTION_SNOOZE, 2)
                ).build()
            )
            .addAction(
                Notification.Action.Builder(
                    android.R.drawable.ic_menu_close_clear_cancel, "Kapat",
                    actionPi(AlarmScheduler.ACTION_DISMISS, 3)
                ).build()
            )
        if (alarm.vibrate) {
            builder.setVibrate(longArrayOf(0, 600, 400, 600))
        }
        nm.notify(notificationId(alarm), builder.build())
    }

    fun cancel(context: Context, alarmId: String, label: String = "") {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        nm.cancel(notificationId(alarmId))
    }

    fun notificationId(alarm: Alarm): Int = notificationId(alarm.id)
    fun notificationId(alarmId: String): Int = alarmId.hashCode()
}
