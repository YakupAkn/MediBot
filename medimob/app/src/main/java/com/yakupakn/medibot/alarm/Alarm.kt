package com.yakupakn.medibot.alarm

import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.ZoneId
import java.util.UUID

/**
 * Telefonda çalan ilaç alarmı.
 *
 * [days] boşsa her gün çalar; doluysa yalnızca verilen günlerde
 * (1 = Pazartesi … 7 = Pazar, ISO).
 */
data class Alarm(
    val id: String = UUID.randomUUID().toString(),
    val hour: Int,
    val minute: Int,
    val label: String,
    val days: Set<Int> = emptySet(),
    val enabled: Boolean = true,
    val medName: String = "",
    val sound: Boolean = true,
    val vibrate: Boolean = true,
    val snoozeMinutes: Int = 10,
    val createdAt: Long = System.currentTimeMillis(),
) {
    val timeText: String get() = "%02d:%02d".format(hour, minute)

    fun isValid(): Boolean =
        hour in 0..23 && minute in 0..59 && label.isNotBlank() &&
            days.all { it in 1..7 } && snoozeMinutes in 1..60
}

/** Test edilebilir saf zaman hesapları (Android'e bağımlı değil). */
object AlarmMath {

    /** Verilen andan sonraki ilk çalma zamanı (epoch ms). Yoksa null. */
    fun nextTrigger(alarm: Alarm, fromMillis: Long, zone: ZoneId = ZoneId.systemDefault()): Long? {
        if (!alarm.enabled || !alarm.isValid()) return null
        if (alarm.days.isEmpty()) {
            val from = Instant.ofEpochMilli(fromMillis).atZone(zone)
            var candidate = from.toLocalDate().atTime(LocalTime.of(alarm.hour, alarm.minute))
            if (!candidate.isAfter(from.toLocalDateTime())) candidate = candidate.plusDays(1)
            return candidate.atZone(zone).toInstant().toEpochMilli()
        }
        val from = Instant.ofEpochMilli(fromMillis).atZone(zone).toLocalDateTime()
        for (offset in 0..7) {
            val date: LocalDate = from.toLocalDate().plusDays(offset.toLong())
            if (date.dayOfWeek.value !in alarm.days) continue
            val candidate: LocalDateTime = date.atTime(alarm.hour, alarm.minute)
            if (candidate.isAfter(from)) return candidate.atZone(zone).toInstant().toEpochMilli()
        }
        return null
    }

    /** "Her gün", "Hafta içi", "Hafta sonu" veya "Pzt, Çar". */
    fun daysLabel(days: Set<Int>): String {
        val d = days.filter { it in 1..7 }.toSortedSet()
        return when {
            d.isEmpty() -> "Her gün"
            d == setOf(1, 2, 3, 4, 5) -> "Hafta içi"
            d == setOf(6, 7) -> "Hafta sonu"
            d == setOf(1, 2, 3, 4, 5, 6, 7) -> "Her gün"
            else -> d.joinToString(", ") { shortDay(it) }
        }
    }

    fun shortDay(day: Int): String = when (day) {
        1 -> "Pzt"; 2 -> "Sal"; 3 -> "Çar"; 4 -> "Per"; 5 -> "Cum"; 6 -> "Cmt"; else -> "Paz"
    }

    fun dayOfWeek(day: Int): DayOfWeek = DayOfWeek.of(day.coerceIn(1, 7))

    /** "3 saat 12 dk sonra" gibi kısa kalan süre metni. */
    fun humanRemaining(triggerMillis: Long, nowMillis: Long): String {
        val diff = triggerMillis - nowMillis
        if (diff <= 0) return "şimdi"
        val mins = diff / 60_000
        val h = mins / 60
        val m = mins % 60
        return when {
            h >= 24 -> "${h / 24} gün ${h % 24} saat sonra"
            h > 0 -> "$h saat $m dk sonra"
            else -> "$m dk sonra"
        }
    }
}
