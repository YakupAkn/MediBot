package com.yakupakn.medibot.alarm

import android.content.Context
import com.yakupakn.medibot.data.MediApi
import com.yakupakn.medibot.data.MediPrefs
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * Telefon alarmı ile ESP32 alarmını senkronlar.
 *
 * Kullanıcı telefonda "Aldım" veya "Ertele" dediğinde sunucuya /taken isteği
 * gider; sunucu cihazın kuyruğuna /aldim veya /ertele komutunu bırakır. Cihaz
 * bir sonraki /poll çağrısında komutu alır, buzzer susar ve LCD "ALINDI" olur.
 *
 * Ağ yoksa istek sessizce düşer; telefon alarmı yine de kapanır.
 */
object AlarmSync {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    fun send(context: Context, action: String, label: String) {
        val app = context.applicationContext
        val server = MediPrefs.server(app)
        val deviceId = MediPrefs.deviceId(app)
        if (server.isBlank() || deviceId.isBlank()) return
        val key = MediPrefs.panelKey(app)
        scope.launch {
            runCatching {
                MediApi.taken(
                    base = server,
                    key = key,
                    deviceId = deviceId,
                    action = action,
                    label = label,
                )
            }
        }
    }
}
