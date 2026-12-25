package com.yakupakn.medibot.ui.screens

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.Alarm
import androidx.compose.material.icons.filled.Medication
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.yakupakn.medibot.data.MediApi
import com.yakupakn.medibot.data.MediPrefs
import com.yakupakn.medibot.data.MedItem
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray

private enum class LoadState { Idle, Searching, Loading, Ready, Error }

/**
 * İlaç listesi. Sunucu adresi/şifre sorulmaz: kurulum sırasında bulunan
 * sunucu ve kayıt anahtarı hafızada tutulur, ekran açılınca kendiliğinden yüklenir.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MedsScreen(onOpenAlarms: (String) -> Unit = {}) {
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences("medibot", Context.MODE_PRIVATE) }

    var server by remember { mutableStateOf(MediPrefs.server(context)) }
    var key by remember { mutableStateOf(MediPrefs.regKey(context)) }
    var panelKey by remember { mutableStateOf(prefs.getString("panel_key", "") ?: "") }

    var meds by remember { mutableStateOf<List<MedItem>>(emptyList()) }
    var state by remember { mutableStateOf(LoadState.Idle) }
    var message by remember { mutableStateOf("") }
    var showSettings by remember { mutableStateOf(false) }
    var showAllDevices by remember { mutableStateOf(false) }
    var deviceId by remember { mutableStateOf(MediPrefs.deviceId(context)) }

    val scope = rememberCoroutineScope()

    fun load() {
        scope.launch {
            state = LoadState.Loading
            message = ""
            deviceId = MediPrefs.deviceId(context)
            key = MediPrefs.regKey(context)
            try {
                // Ağ işleri IO thread'inde: ana thread'de HTTP yasak.
                var fellBack = false
                val res = withContext(Dispatchers.IO) {
                    var base = MediApi.normalizeBase(server)
                    var ok = base.isNotEmpty() && MediApi.health(base)
                    if (!ok) {
                        val found = MediApi.discover(base)
                        if (found != null) {
                            base = found
                            ok = true
                        }
                    }
                    if (!ok) return@withContext null

                    val panel = panelKey.ifBlank { key }
                    val filter = if (showAllDevices) null else deviceId.ifBlank { null }
                    val list = try {
                        MediApi.meds(base, panel, filter)
                    } catch (e: IllegalStateException) {
                        // Cihaz kimliği sunucuda yoksa tüm listeye düş ve bunu söyle.
                        if (filter != null && (e.message?.contains("geçersiz") == true ||
                                e.message?.contains("yetkisiz") == true)) {
                            fellBack = true
                            MediApi.meds(base, panel, null)
                        } else {
                            throw e
                        }
                    }
                    list to base
                }

                if (res == null) {
                    state = LoadState.Error
                    message = "Sunucu bulunamadı. Bilgisayarda server.py açık mı?"
                    return@launch
                }

                val (list, base) = res
                meds = list
                if (fellBack) showAllDevices = true
                if (base != server) {
                    server = base
                    prefs.edit().putString("server", base).apply()
                }
                prefs.edit().putString(
                    "med_names",
                    JSONArray(meds.map { it.ad }).toString()
                ).apply()
                state = LoadState.Ready
            } catch (e: Exception) {
                state = LoadState.Error
                message = when {
                    e.message?.contains("Panel anahtarı") == true ->
                        "Panel anahtarı reddedildi. Ayarlar'dan panel şifresini gir."
                    e.message?.contains("geçersiz") == true ->
                        "Cihaz kimliği geçersiz. Cihazı yeniden kur."
                    else -> e.message ?: "Bağlantı hatası"
                }
            }
        }
    }

    LaunchedEffect(Unit) { load() }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("İlaçlarım") },
                actions = {
                    IconButton(
                        onClick = { load() },
                        enabled = state != LoadState.Loading && state != LoadState.Searching
                    ) {
                        Icon(Icons.Default.Refresh, contentDescription = "Yenile")
                    }
                    IconButton(onClick = { showSettings = true }) {
                        Icon(Icons.Default.Settings, contentDescription = "Sunucu ayarı")
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            when (state) {
                LoadState.Idle, LoadState.Searching -> {
                    StatusBlock(
                        text = if (state == LoadState.Searching) "Sunucu aranıyor…" else "Hazırlanıyor…",
                        showSpinner = true
                    )
                }
                LoadState.Loading -> StatusBlock(text = "İlaçlar yükleniyor…", showSpinner = true)
                LoadState.Error -> ErrorBlock(message = message, onRetry = { load() })
                LoadState.Ready -> {
                    if (meds.isEmpty()) {
                        EmptyBlock()
                    } else {
                        LazyColumn(
                            contentPadding = PaddingValues(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            item {
                                Text(
                                    text = "${meds.size} ilaç · ${meds.count { it.az }} stok uyarısı",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.padding(bottom = 2.dp)
                                )
                            }
                            items(meds, key = { it.ad }) { m ->
                                MedCard(m, onAlarm = { onOpenAlarms(m.ad) })
                            }
                        }
                    }
                }
            }

            if (state == LoadState.Ready) {
                Text(
                    text = "Sunucu: ${server.ifBlank { "—" }}",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 10.dp),
                    textAlign = TextAlign.Center
                )
            }
        }
    }

    if (showSettings) {
        var urlIn by remember { mutableStateOf(server) }
        var keyIn by remember { mutableStateOf(key) }
        var panelIn by remember { mutableStateOf(panelKey) }
        AlertDialog(
            onDismissRequest = { showSettings = false },
            title = { Text("Sunucu ayarı") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Normalde gerekmez; sunucu otomatik bulunur.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    OutlinedTextField(
                        value = urlIn,
                        onValueChange = { urlIn = it },
                        label = { Text("Sunucu adresi") },
                        placeholder = { Text("http://192.168.1.20:8000") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Uri,
                            imeAction = ImeAction.Next
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = keyIn,
                        onValueChange = { keyIn = it },
                        label = { Text("Kayıt anahtarı (cihaz)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = panelIn,
                        onValueChange = { panelIn = it },
                        label = { Text("Panel şifresi (ilaç listesi)") },
                        supportingText = { Text("Boşsa kayıt anahtarı kullanılır.") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    server = MediApi.normalizeBase(urlIn)
                    key = keyIn.trim().ifBlank { MediApi.DEFAULT_REG_KEY }
                    panelKey = panelIn.trim()
                    prefs.edit()
                        .putString("server", server)
                        .putString("key", key)
                        .putString("panel_key", panelKey)
                        .apply()
                    showSettings = false
                    load()
                }) { Text("Kaydet") }
            },
            dismissButton = {
                TextButton(onClick = { showSettings = false }) { Text("Vazgeç") }
            }
        )
    }
}

// ------------------------------------------------------------------ kartlar

@Composable
private fun MedCard(m: MedItem, onAlarm: () -> Unit) {
    val scheme = MaterialTheme.colorScheme
    val accent = priorityColor(m.oncelik, scheme)
    val shape = RoundedCornerShape(16.dp)
    val fraction = (m.gun / 30f).coerceIn(0.02f, 1f)

    Surface(
        shape = shape,
        color = if (m.az) scheme.errorContainer.copy(alpha = .35f) else scheme.surfaceVariant,
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(accent.copy(alpha = .16f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.Medication,
                        contentDescription = null,
                        modifier = Modifier.size(22.dp),
                        tint = accent
                    )
                }

                Spacer(Modifier.width(12.dp))

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = m.ad,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1
                    )
                    Text(
                        text = "Son alım: ${m.son}",
                        style = MaterialTheme.typography.bodySmall,
                        color = scheme.onSurfaceVariant,
                        maxLines = 1
                    )
                }

                Surface(
                    color = accent.copy(alpha = .16f),
                    shape = RoundedCornerShape(50)
                ) {
                    Text(
                        text = m.oncelik,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = accent,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                    )
                }
            }

            Spacer(Modifier.height(14.dp))

            LinearProgressIndicator(
                progress = { fraction },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(8.dp)
                    .clip(RoundedCornerShape(8.dp)),
                color = if (m.az) scheme.error else accent,
                trackColor = scheme.outlineVariant.copy(alpha = .45f)
            )

            Spacer(Modifier.height(10.dp))

            Row {
                StatCell(label = "Stok", value = "${m.stok} adet", modifier = Modifier.weight(1f))
                StatCell(label = "Yeter", value = "~${m.gun} gün", modifier = Modifier.weight(1f))
                StatCell(label = "Bitiş", value = m.bitis, modifier = Modifier.weight(1.2f))
            }

            if (m.stok <= 0) {
                Spacer(Modifier.height(10.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.Warning,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp),
                        tint = scheme.error
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "Stok bitti — eczaneden temin et",
                        style = MaterialTheme.typography.labelMedium,
                        color = scheme.error
                    )
                }
            } else if (m.az) {
                Spacer(Modifier.height(10.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.Warning,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp),
                        tint = scheme.error
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "Stok azalıyor — eczaneden tamamla",
                        style = MaterialTheme.typography.labelMedium,
                        color = scheme.error
                    )
                }
            }

            Spacer(Modifier.height(6.dp))
            TextButton(onClick = onAlarm, modifier = Modifier.align(Alignment.End)) {
                Icon(
                    imageVector = Icons.Default.Alarm,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(Modifier.width(6.dp))
                Text("Bu ilaç için alarm kur")
            }
        }
    }
}

@Composable
private fun StatCell(label: String, value: String, modifier: Modifier = Modifier) {
    Column(modifier = modifier) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Text(
            text = value,
            style = MaterialTheme.typography.bodyMedium,
            fontWeight = FontWeight.SemiBold,
            fontFamily = FontFamily.Default,
            maxLines = 1
        )
    }
}

@Composable
private fun priorityColor(name: String, scheme: ColorScheme): Color = when {
    name.startsWith("Yüksek") -> scheme.error
    name == "Orta" -> Color(0xFFE0A800)
    else -> Color(0xFF17B26A)
}

// ------------------------------------------------------------ durum blokları

@Composable
private fun StatusBlock(text: String, showSpinner: Boolean) {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            if (showSpinner) {
                CircularProgressIndicator()
                Spacer(Modifier.height(14.dp))
            }
            Text(
                text = text,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@Composable
private fun ErrorBlock(message: String, onRetry: () -> Unit) {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.padding(32.dp)
        ) {
            Icon(
                imageVector = Icons.Default.CloudOff,
                contentDescription = null,
                modifier = Modifier.size(56.dp),
                tint = MaterialTheme.colorScheme.error
            )
            Spacer(Modifier.height(14.dp))
            Text(
                text = "Bağlanamadı",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold
            )
            Spacer(Modifier.height(6.dp))
            Text(
                text = message,
                style = MaterialTheme.typography.bodySmall,
                textAlign = TextAlign.Center,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(Modifier.height(18.dp))
            Button(onClick = onRetry) {
                Icon(Icons.Default.Refresh, contentDescription = null)
                Spacer(Modifier.width(8.dp))
                Text("Tekrar Dene")
            }
        }
    }
}

@Composable
private fun EmptyBlock() {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.padding(32.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(96.dp)
                    .clip(RoundedCornerShape(28.dp))
                    .background(MaterialTheme.colorScheme.secondaryContainer),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Default.Medication,
                    contentDescription = null,
                    modifier = Modifier.size(44.dp),
                    tint = MaterialTheme.colorScheme.onSecondaryContainer
                )
            }
            Spacer(Modifier.height(18.dp))
            Text(
                text = "Henüz ilaç yok",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold
            )
            Spacer(Modifier.height(6.dp))
            Text(
                text = "Telegram'da /ekle yazıp ilacını kaydet.\nListe burada otomatik görünecek.",
                style = MaterialTheme.typography.bodySmall,
                textAlign = TextAlign.Center,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}
