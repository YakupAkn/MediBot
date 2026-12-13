package com.yakupakn.medibot.alarm

import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.nio.file.Files
import java.nio.file.StandardCopyOption

/** Alarmları uygulama içi JSON dosyasında tutar (ağ gerekmez). */
class AlarmStore(private val file: File) {

    @Synchronized
    fun load(): List<Alarm> {
        if (!file.exists()) return emptyList()
        return try {
            val arr = JSONArray(file.readText(Charsets.UTF_8))
            (0 until arr.length()).mapNotNull { i ->
                runCatching { fromJson(arr.getJSONObject(i)) }.getOrNull()
            }.filter { it.isValid() }
        } catch (_: Exception) {
            emptyList()
        }
    }

    @Synchronized
    fun save(alarms: List<Alarm>) {
        file.parentFile?.mkdirs()
        val arr = JSONArray()
        alarms.forEach { arr.put(toJson(it)) }
        // Atomik yaz: yarım kalan dosya alarm kaybına yol açmasın.
        val tmp = File(file.parentFile, file.name + ".tmp")
        tmp.writeText(arr.toString(), Charsets.UTF_8)
        try {
            Files.move(tmp.toPath(), file.toPath(), StandardCopyOption.REPLACE_EXISTING)
        } catch (_: Exception) {
            if (!tmp.renameTo(file)) {
                file.writeText(arr.toString(), Charsets.UTF_8)
                tmp.delete()
            }
        }
    }

    @Synchronized
    fun upsert(alarm: Alarm): List<Alarm> {
        val list = load().toMutableList()
        val idx = list.indexOfFirst { it.id == alarm.id }
        if (idx >= 0) list[idx] = alarm else list.add(alarm)
        save(list)
        return list
    }

    @Synchronized
    fun delete(id: String): List<Alarm> {
        val list = load().filterNot { it.id == id }
        save(list)
        return list
    }

    @Synchronized
    fun setEnabled(id: String, enabled: Boolean): List<Alarm> {
        val list = load().map { if (it.id == id) it.copy(enabled = enabled) else it }
        save(list)
        return list
    }

    fun find(id: String): Alarm? = load().firstOrNull { it.id == id }

    private fun toJson(a: Alarm): JSONObject = JSONObject().apply {
        put("id", a.id)
        put("hour", a.hour)
        put("minute", a.minute)
        put("label", a.label)
        put("days", JSONArray(a.days.sorted()))
        put("enabled", a.enabled)
        put("med", a.medName)
        put("sound", a.sound)
        put("vibrate", a.vibrate)
        put("snooze", a.snoozeMinutes)
        put("created", a.createdAt)
    }

    private fun fromJson(o: JSONObject): Alarm {
        val days = mutableSetOf<Int>()
        o.optJSONArray("days")?.let { arr ->
            for (i in 0 until arr.length()) days.add(arr.optInt(i))
        }
        return Alarm(
            id = o.optString("id").ifBlank { java.util.UUID.randomUUID().toString() },
            hour = o.optInt("hour", 8),
            minute = o.optInt("minute", 0),
            label = o.optString("label"),
            days = days,
            enabled = o.optBoolean("enabled", true),
            medName = o.optString("med"),
            sound = o.optBoolean("sound", true),
            vibrate = o.optBoolean("vibrate", true),
            snoozeMinutes = o.optInt("snooze", 10),
            createdAt = o.optLong("created", 0L),
        )
    }
}

/** Alarm geçmişi: alındı / ertelendi / kaçırıldı kayıtları (son 500). */
data class AlarmEvent(
    val alarmId: String,
    val label: String,
    val epochMillis: Long,
    val action: String,
)

class AlarmHistory(private val file: File) {

    @Synchronized
    fun load(): List<AlarmEvent> {
        if (!file.exists()) return emptyList()
        return try {
            val arr = JSONArray(file.readText(Charsets.UTF_8))
            (0 until arr.length()).mapNotNull { i ->
                runCatching {
                    val o = arr.getJSONObject(i)
                    AlarmEvent(
                        o.optString("id"), o.optString("label"),
                        o.optLong("at"), o.optString("action")
                    )
                }.getOrNull()
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    @Synchronized
    fun add(event: AlarmEvent) {
        val list = load().toMutableList()
        list.add(event)
        val trimmed = list.takeLast(500)
        val arr = JSONArray()
        trimmed.forEach {
            arr.put(JSONObject().apply {
                put("id", it.alarmId); put("label", it.label)
                put("at", it.epochMillis); put("action", it.action)
            })
        }
        runCatching {
            file.parentFile?.mkdirs()
            file.writeText(arr.toString(), Charsets.UTF_8)
        }
    }

    /** Bugün alınan / ertelenen sayıları. */
    fun today(nowMillis: Long = System.currentTimeMillis()): Pair<Int, Int> {
        val start = java.time.Instant.ofEpochMilli(nowMillis)
            .atZone(java.time.ZoneId.systemDefault()).toLocalDate()
            .atStartOfDay(java.time.ZoneId.systemDefault()).toInstant().toEpochMilli()
        val today = load().filter { it.epochMillis >= start }
        return today.count { it.action == ACTION_TAKEN } to today.count { it.action == ACTION_SNOOZE }
    }

    companion object {
        const val ACTION_TAKEN = "alindi"
        const val ACTION_SNOOZE = "ertelendi"
        const val ACTION_MISSED = "kacirildi"
    }
}
