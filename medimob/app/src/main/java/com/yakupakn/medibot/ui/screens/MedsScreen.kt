package com.yakupakn.medibot.ui.screens

import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

private data class Med(val ad: String, val oncelik: String, val stok: Int, val gun: Int,
                       val az: Boolean, val bitis: String, val son: String)

private suspend fun fetchMeds(server: String, key: String): List<Med> = withContext(Dispatchers.IO) {
    val c = URL(server.trim().trimEnd('/') + "/meds").openConnection() as HttpURLConnection
    try {
        c.connectTimeout = 4000
        c.readTimeout = 4000
        c.setRequestProperty("X-Panel-Key", key.trim())
        if (c.responseCode == 401) error("Şifre yanlış")
        if (c.responseCode != 200) error("Sunucu hatası: ${c.responseCode}")
        val arr = JSONObject(c.inputStream.bufferedReader().readText()).getJSONArray("meds")
        List(arr.length()) { i ->
            val o = arr.getJSONObject(i)
            Med(o.getString("ad"), o.getString("oncelik"), o.getInt("stok"), o.getInt("gun"),
                o.getBoolean("az"), o.getString("bitis"), o.getString("son"))
        }
    } finally {
        c.disconnect()
    }
}

@Composable
fun MedsScreen(onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val prefs = LocalContext.current.getSharedPreferences("medibot", Context.MODE_PRIVATE)
    var server by remember { mutableStateOf(prefs.getString("server", "http://") ?: "http://") }
    var key by remember { mutableStateOf(prefs.getString("key", "") ?: "") }
    var meds by remember { mutableStateOf<List<Med>>(emptyList()) }
    var status by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()

    fun load() {
        status = "Yükleniyor…"
        scope.launch {
            status = try {
                meds = fetchMeds(server, key)
                prefs.edit().putString("server", server).putString("key", key).apply()
                if (meds.isEmpty()) "Kayıtlı ilaç yok. Telegram'dan /ekle yaz." else ""
            } catch (e: Exception) {
                "Alınamadı: ${e.message}"
            }
        }
    }
    LaunchedEffect(Unit) { if (key.isNotBlank()) load() }

    Column(Modifier.fillMaxSize().safeDrawingPadding().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)) {
        TextButton(onClick = onBack) { Text("← Kurulum") }
        Text("İlaçlarım", style = MaterialTheme.typography.headlineMedium)
        OutlinedTextField(server, { server = it }, label = { Text("Sunucu adresi") },
            singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(key, { key = it }, label = { Text("Panel şifresi") }, singleLine = true,
            visualTransformation = PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth())
        Button(onClick = { load() }, modifier = Modifier.fillMaxWidth()) { Text("Yenile") }
        if (status.isNotEmpty()) Text(status)
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(meds) { m ->
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp)) {
                        Text(m.ad, style = MaterialTheme.typography.titleLarge)
                        Text("Öncelik: ${m.oncelik}")
                        Text("Stok: ${m.stok} adet (~${m.gun} gün)")
                        Text("Tahmini bitiş: ${m.bitis}")
                        Text("Son alım: ${m.son}")
                        if (m.az) Text("⚠️ Stok bitmek üzere", color = MaterialTheme.colorScheme.error)
                    }
                }
            }
        }
    }
}
