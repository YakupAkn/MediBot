package com.yakupakn.medibot.alarm

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files
import java.time.LocalDateTime
import java.time.ZoneId

class AlarmTest {

    private val zone = ZoneId.of("Europe/Istanbul")

    private fun millis(y: Int, mo: Int, d: Int, h: Int, mi: Int): Long =
        LocalDateTime.of(y, mo, d, h, mi).atZone(zone).toInstant().toEpochMilli()

    private fun alarm(
        hour: Int = 8,
        minute: Int = 0,
        days: Set<Int> = emptySet(),
        enabled: Boolean = true,
        label: String = "Sabah ilacı",
    ) = Alarm(hour = hour, minute = minute, days = days, enabled = enabled, label = label)

    @Test
    fun `her gun bugun ilerideyse bugunu secer`() {
        val a = alarm(8, 0)
        val trigger = AlarmMath.nextTrigger(a, millis(2026, 12, 14, 7, 0), zone)
        assertEquals(millis(2026, 12, 14, 8, 0), trigger)
    }

    @Test
    fun `saat gectiyse yarina atar`() {
        val a = alarm(8, 0)
        val trigger = AlarmMath.nextTrigger(a, millis(2026, 12, 14, 9, 0), zone)
        assertEquals(millis(2026, 12, 15, 8, 0), trigger)
    }

    @Test
    fun `tam ayni dakikada bir sonraki gune atar`() {
        val a = alarm(8, 0)
        val trigger = AlarmMath.nextTrigger(a, millis(2026, 12, 14, 8, 0), zone)
        assertEquals(millis(2026, 12, 15, 8, 0), trigger)
    }

    @Test
    fun `secili gunler disindaki gunleri atlar`() {
        // 14 Aralık 2026 Pazartesi. Sadece Çarşamba (3).
        val a = alarm(9, 30, days = setOf(3))
        val trigger = AlarmMath.nextTrigger(a, millis(2026, 12, 14, 7, 0), zone)
        assertEquals(millis(2026, 12, 16, 9, 30), trigger)
    }

    @Test
    fun `ayni gun secili ve saat ilerideyse bugunu secer`() {
        val a = alarm(20, 0, days = setOf(1)) // Pazartesi
        val trigger = AlarmMath.nextTrigger(a, millis(2026, 12, 14, 7, 0), zone)
        assertEquals(millis(2026, 12, 14, 20, 0), trigger)
    }

    @Test
    fun `kapali alarm zaman uretmez`() {
        assertNull(AlarmMath.nextTrigger(alarm(enabled = false), millis(2026, 12, 14, 7, 0), zone))
    }

    @Test
    fun `gecersiz saat zaman uretmez`() {
        assertNull(AlarmMath.nextTrigger(alarm(hour = 24), millis(2026, 12, 14, 7, 0), zone))
        assertNull(AlarmMath.nextTrigger(alarm(minute = 60), millis(2026, 12, 14, 7, 0), zone))
    }

    @Test
    fun `gun etiketleri dogru`() {
        assertEquals("Her gün", AlarmMath.daysLabel(emptySet()))
        assertEquals("Her gün", AlarmMath.daysLabel(setOf(1, 2, 3, 4, 5, 6, 7)))
        assertEquals("Hafta içi", AlarmMath.daysLabel(setOf(1, 2, 3, 4, 5)))
        assertEquals("Hafta sonu", AlarmMath.daysLabel(setOf(6, 7)))
        assertEquals("Pzt, Çar", AlarmMath.daysLabel(setOf(1, 3)))
    }

    @Test
    fun `kalan sure metni`() {
        assertEquals("2 saat 5 dk sonra", AlarmMath.humanRemaining(1000L + 125 * 60_000, 1000L))
        assertEquals("45 dk sonra", AlarmMath.humanRemaining(1000L + 45 * 60_000, 1000L))
        assertEquals("şimdi", AlarmMath.humanRemaining(500L, 1000L))
    }

    @Test
    fun `store kaydedip aynen geri okur`() {
        val dir = Files.createTempDirectory("alarm-test").toFile()
        try {
            val store = AlarmStore(File(dir, "alarms.json"))
            val a1 = alarm(8, 15, days = setOf(2, 4), label = "Metformin")
            val a2 = alarm(21, 45, label = "Tansiyon")
            store.save(listOf(a1, a2))

            val loaded = store.load()
            assertEquals(2, loaded.size)
            val back = loaded.first { it.id == a1.id }
            assertEquals(a1.hour, back.hour)
            assertEquals(a1.minute, back.minute)
            assertEquals(a1.days, back.days)
            assertEquals(a1.label, back.label)
            assertEquals(a1.medName, back.medName)
        } finally {
            dir.deleteRecursively()
        }
    }

    @Test
    fun `store upsert ve delete calisir`() {
        val dir = Files.createTempDirectory("alarm-test").toFile()
        try {
            val store = AlarmStore(File(dir, "alarms.json"))
            val a = alarm(label = "A")
            store.upsert(a)
            store.upsert(a.copy(label = "B"))
            assertEquals("B", store.load().single().label)
            assertTrue(store.load().single().enabled)
            store.setEnabled(a.id, false)
            assertTrue(!store.load().single().enabled)
            store.delete(a.id)
            assertTrue(store.load().isEmpty())
        } finally {
            dir.deleteRecursively()
        }
    }

    @Test
    fun `bozuk dosya bos liste doner`() {
        val dir = Files.createTempDirectory("alarm-test").toFile()
        try {
            val f = File(dir, "alarms.json")
            f.writeText("{bozuk json")
            assertTrue(AlarmStore(f).load().isEmpty())
        } finally {
            dir.deleteRecursively()
        }
    }

    @Test
    fun `gecersiz kayitlar yuklenmez`() {
        val dir = Files.createTempDirectory("alarm-test").toFile()
        try {
            val f = File(dir, "alarms.json")
            f.writeText("""[{"id":"x","hour":99,"minute":0,"label":"kötü"}]""")
            assertTrue(AlarmStore(f).load().isEmpty())
        } finally {
            dir.deleteRecursively()
        }
    }

    @Test
    fun `gecmis bugun sayilari`() {
        val dir = Files.createTempDirectory("alarm-test").toFile()
        try {
            val h = AlarmHistory(File(dir, "history.json"))
            val now = System.currentTimeMillis()
            h.add(AlarmEvent("1", "A", now, AlarmHistory.ACTION_TAKEN))
            h.add(AlarmEvent("1", "A", now, AlarmHistory.ACTION_SNOOZE))
            h.add(AlarmEvent("2", "B", now, AlarmHistory.ACTION_TAKEN))
            assertEquals(2 to 1, h.today(now))
        } finally {
            dir.deleteRecursively()
        }
    }
}
