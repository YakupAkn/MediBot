package com.yakupakn.medibot.alarm

import android.content.Intent
import android.media.AudioAttributes
import android.media.Ringtone
import android.media.RingtoneManager
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Alarm
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Snooze
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.yakupakn.medibot.ui.theme.MediBotTheme
import java.io.File

/** Alarm çaldığında açılan tam ekran uyarı. */
class AlarmActivity : ComponentActivity() {

    private var ringtone: Ringtone? = null
    private var vibrator: Vibrator? = null
    private var alarm: Alarm? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Kilit ekranında ve ekran kapalıyken görün.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            )
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        val id = intent.getStringExtra(AlarmScheduler.EXTRA_ID) ?: ""
        alarm = runCatching {
            AlarmStore(File(filesDir, "alarms.json")).find(id)
        }.getOrNull()
        val label = alarm?.label ?: intent.getStringExtra(AlarmScheduler.EXTRA_LABEL) ?: "İlaç zamanı"
        val timeText = alarm?.timeText ?: ""

        startAlert(alarm)
        AlarmNotifier.cancel(this, id)

        setContent {
            MediBotTheme {
                AlarmRingingScreen(
                    label = label,
                    timeText = timeText,
                    snoozeMinutes = alarm?.snoozeMinutes ?: 10,
                    onTaken = { dispatch(AlarmScheduler.ACTION_TAKEN) },
                    onSnooze = { dispatch(AlarmScheduler.ACTION_SNOOZE) },
                    onDismiss = { dispatch(AlarmScheduler.ACTION_DISMISS) },
                )
            }
        }
    }

    private fun dispatch(action: String) {
        val a = alarm
        if (a != null) {
            // Telefon ↔ ESP32 senkronu: cihaz da alarmı kapatsın.
            when (action) {
                AlarmScheduler.ACTION_TAKEN -> AlarmSync.send(this, "taken", a.label)
                AlarmScheduler.ACTION_SNOOZE -> AlarmSync.send(this, "snooze", a.label)
            }
            val i = Intent(this, AlarmReceiver::class.java).apply {
                this.action = action
                putExtra(AlarmScheduler.EXTRA_ID, a.id)
                putExtra(AlarmScheduler.EXTRA_LABEL, a.label)
            }
            sendBroadcast(i)
        }
        stopAlert()
        finish()
    }

    private fun startAlert(a: Alarm?) {
        try {
            if (a == null || a.sound) {
                val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
                ringtone = RingtoneManager.getRingtone(this, uri).apply {
                    audioAttributes = AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build()
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) isLooping = true
                    play()
                }
            }
            if (a == null || a.vibrate) {
                vibrator = getSystemService(VIBRATOR_SERVICE) as? Vibrator
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator?.vibrate(
                        VibrationEffect.createWaveform(longArrayOf(0, 700, 500), 0)
                    )
                } else {
                    @Suppress("DEPRECATION")
                    vibrator?.vibrate(longArrayOf(0, 700, 500), 0)
                }
            }
        } catch (_: Exception) {
        }
    }

    private fun stopAlert() {
        try { ringtone?.stop() } catch (_: Exception) {}
        try { vibrator?.cancel() } catch (_: Exception) {}
        ringtone = null
        vibrator = null
    }

    override fun onDestroy() {
        stopAlert()
        super.onDestroy()
    }
}

@Composable
private fun AlarmRingingScreen(
    label: String,
    timeText: String,
    snoozeMinutes: Int,
    onTaken: () -> Unit,
    onSnooze: () -> Unit,
    onDismiss: () -> Unit,
) {
    val scheme = MaterialTheme.colorScheme
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(scheme.background)
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Spacer(Modifier.height(48.dp))

        Box(
            modifier = Modifier
                .size(96.dp)
                .clip(RoundedCornerShape(28.dp))
                .background(scheme.primaryContainer),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Default.Alarm,
                contentDescription = null,
                modifier = Modifier.size(52.dp),
                tint = scheme.primary
            )
        }

        Spacer(Modifier.height(26.dp))

        Text(
            text = "İLAÇ ZAMANI",
            style = MaterialTheme.typography.labelLarge,
            fontWeight = FontWeight.Bold,
            color = scheme.primary
        )

        if (timeText.isNotBlank()) {
            Spacer(Modifier.height(8.dp))
            Text(
                text = timeText,
                style = MaterialTheme.typography.displayMedium,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace
            )
        }

        Spacer(Modifier.height(12.dp))

        Text(
            text = label,
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.SemiBold,
            textAlign = TextAlign.Center
        )

        Spacer(Modifier.weight(1f))

        Button(
            onClick = onTaken,
            modifier = Modifier
                .fillMaxWidth()
                .height(58.dp),
            colors = ButtonDefaults.buttonColors(containerColor = scheme.primary)
        ) {
            Icon(Icons.Default.CheckCircle, contentDescription = null)
            Spacer(Modifier.width(10.dp))
            Text("Aldım", style = MaterialTheme.typography.titleMedium)
        }

        Spacer(Modifier.height(10.dp))

        OutlinedButton(
            onClick = onSnooze,
            modifier = Modifier
                .fillMaxWidth()
                .height(56.dp)
        ) {
            Icon(Icons.Default.Snooze, contentDescription = null)
            Spacer(Modifier.width(10.dp))
            Text("$snoozeMinutes dakika ertele", style = MaterialTheme.typography.titleMedium)
        }

        Spacer(Modifier.height(10.dp))

        TextButton(onClick = onDismiss, modifier = Modifier.fillMaxWidth()) {
            Text("Kapat")
        }

        Spacer(Modifier.height(20.dp))
    }
}
