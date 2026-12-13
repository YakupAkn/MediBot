package com.yakupakn.medibot.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import kotlinx.coroutines.sync.withLock
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.NetworkInterface
import java.net.URL
import java.net.URLEncoder

/** Sunucudan gelen tek bir ilaç kaydı. */
data class MedItem(
    val ad: String,
    val oncelik: String,
    val stok: Int,
    val gun: Int,
    val az: Boolean,
    val bitis: String,
    val son: String,
)

/** Provisioning sonrası cihazın Telegram eşleştirme kodu. */
data class PairInfo(val paired: Boolean, val code: String?)

/**
 * MediBot sunucusuyla konuşan tek nokta.
 * Sunucu adresi kullanıcıya sorulmaz: bilinen adres denenir, olmazsa
 * telefonda aynı Wi-Fi'daki /24 ağı taranır.
 */
object MediApi {

    /** Proje genelinde sabit kayıt anahtarı (config.json -> reg_key). */
    const val DEFAULT_REG_KEY = "12345678910"

    fun normalizeBase(raw: String?): String {
        val t = (raw ?: "").trim().trimEnd('/')
        if (t.isEmpty()) return ""
        return if (t.startsWith("http://") || t.startsWith("https://")) t else "http://$t"
    }

    private fun conn(url: String, timeoutMs: Int): HttpURLConnection =
        (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = timeoutMs
            readTimeout = timeoutMs
            instanceFollowRedirects = true
            setRequestProperty("Accept", "application/json")
        }

    // --------------------------------------------------------------- istekler

    /** Verilen adres gerçekten MediBot sunucusu mu? */
    fun health(base: String, timeoutMs: Int = 900): Boolean {
        var c: HttpURLConnection? = null
        return try {
            c = conn("$base/health", timeoutMs)
            if (c.responseCode != 200) return false
            val body = c.inputStream.bufferedReader().readText()
            val o = JSONObject(body)
            o.optBoolean("ok", false) && o.has("devices")
        } catch (_: Exception) {
            false
        } finally {
            try { c?.disconnect() } catch (_: Exception) {}
        }
    }

    /** /health -> kayıtlı cihaz sayısı (bulunamazsa -1). */
    private fun deviceCount(base: String, timeoutMs: Int = 900): Int {
        var c: HttpURLConnection? = null
        return try {
            c = conn("$base/health", timeoutMs)
            if (c.responseCode != 200) -1
            else JSONObject(c.inputStream.bufferedReader().readText()).optInt("devices", -1)
        } catch (_: Exception) {
            -1
        } finally {
            try { c?.disconnect() } catch (_: Exception) {}
        }
    }

    fun meds(base: String, key: String, deviceId: String? = null, timeoutMs: Int = 6000): List<MedItem> {
        var c: HttpURLConnection? = null
        try {
            val path = if (!deviceId.isNullOrBlank())
                "$base/meds?device_id=${URLEncoder.encode(deviceId, "UTF-8")}" else "$base/meds"
            c = conn(path, timeoutMs)
            c.setRequestProperty("X-Panel-Key", key)
            val code = c.responseCode
            if (code == 401) throw IllegalStateException("Anahtar yanlış")
            if (code != 200) throw IllegalStateException("Sunucu hatası ($code)")
            val arr = JSONObject(c.inputStream.bufferedReader().readText()).getJSONArray("meds")
            return List(arr.length()) { i ->
                val o = arr.getJSONObject(i)
                MedItem(
                    ad = o.optString("ad"),
                    oncelik = o.optString("oncelik"),
                    stok = o.optInt("stok"),
                    gun = o.optInt("gun"),
                    az = o.optBoolean("az"),
                    bitis = o.optString("bitis"),
                    son = o.optString("son"),
                )
            }
        } finally {
            try { c?.disconnect() } catch (_: Exception) {}
        }
    }

    fun pairInfo(base: String, key: String, deviceId: String, timeoutMs: Int = 6000): PairInfo {
        var c: HttpURLConnection? = null
        try {
            val q = URLEncoder.encode(deviceId, "UTF-8")
            c = conn("$base/device_status?device_id=$q", timeoutMs)
            c.setRequestProperty("X-Reg-Key", key)
            if (c.responseCode != 200) return PairInfo(false, null)
            val o = JSONObject(c.inputStream.bufferedReader().readText())
            return PairInfo(o.optBoolean("paired", false), o.optString("code").ifBlank { null })
        } catch (_: Exception) {
            return PairInfo(false, null)
        } finally {
            try { c?.disconnect() } catch (_: Exception) {}
        }
    }

    // -------------------------------------------------------------- kesif

    private val discoverMutex = kotlinx.coroutines.sync.Mutex()

    /** Bilinen adresten port çıkar; yoksa MediBot varsayılanı 8000. */
    private fun portOf(base: String, fallback: Int = 8000): Int {
        if (base.isBlank()) return fallback
        return try {
            val p = java.net.URI(base).port
            if (p > 0) p else fallback
        } catch (_: Exception) {
            fallback
        }
    }

    /** Telefonun bağlı olduğu /24 ağlarındaki tüm aday IP'ler. */
    private fun localCandidates(base: String): List<String> {
        val out = LinkedHashSet<String>()
        val port = portOf(base)
        val scheme = if (base.startsWith("https://")) "https" else "http"
        val virtual = listOf("vbox", "virtual", "vmware", "hyper-v", "vethernet", "tun", "tap", "docker", "wsl")
        try {
            for (nif in NetworkInterface.getNetworkInterfaces()) {
                if (!nif.isUp || nif.isLoopback) continue
                val name = (nif.displayName ?: "").lowercase()
                if (virtual.any { name.contains(it) }) continue
                for (addr in nif.inetAddresses) {
                    if (addr !is Inet4Address || addr.isLoopbackAddress) continue
                    val ip = addr.hostAddress?.substringBefore('%') ?: continue
                    val parts = ip.split('.')
                    if (parts.size != 4) continue
                    val prefix = "${parts[0]}.${parts[1]}.${parts[2]}"
                    if (prefix == "127.0.0" || prefix == "169.254.0") continue
                    for (i in 1..254) {
                        val cand = "$prefix.$i"
                        if (cand != ip) out.add("$scheme://$cand:$port")
                    }
                }
            }
        } catch (_: Exception) {
        }
        return out.toList()
    }

    /**
     * Sunucuyu bulur. Önce bilinen adres, sonra ağ taraması.
     * [onProgress] (taranan, toplam) bildirir. Aynı anda tek keşif çalışır.
     */
    suspend fun discover(
        known: String?,
        onProgress: (Int, Int) -> Unit = { _, _ -> },
    ): String? = withContext(Dispatchers.IO) {
        discoverMutex.withLock {
            val knownBase = normalizeBase(known)
            if (knownBase.isNotEmpty() && health(knownBase)) {
                onProgress(1, 1)
                return@withLock knownBase
            }

            val candidates = localCandidates(knownBase)
            if (candidates.isEmpty()) return@withLock null

            var scanned = 0
            for (chunk in candidates.chunked(64)) {
                val hits = coroutineScope {
                    chunk.map { base ->
                        async { if (health(base, 700)) base to deviceCount(base, 700) else null }
                    }.awaitAll().filterNotNull()
                }
                scanned += chunk.size
                onProgress(scanned, candidates.size)
                if (hits.isNotEmpty()) {
                    // En çok cihazı olan sunucu en olası hedef.
                    return@withLock hits.maxByOrNull { it.second }?.first
                }
            }
            null
        }
    }
}
