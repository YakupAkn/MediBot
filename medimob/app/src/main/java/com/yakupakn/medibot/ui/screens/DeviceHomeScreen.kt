package com.yakupakn.medibot.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Alarm
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Medication
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.yakupakn.medibot.data.DeviceStatus
import com.yakupakn.medibot.data.MediApi
import com.yakupakn.medibot.data.MediPrefs
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

private const val BOT_URL = "https://t.me/MediBot56_bot"

/**
 * Kurulumdan sonra açılan "Cihazım" ekranı.
 *
 * Cihazı kutu çizimiyle gösterir; çevrimiçi/çevrimdışı, Telegram'a bağlı olup
 * olmadığı ve bağlanma kodu burada durur. Kullanıcı tekrar kurulum ekranına
 * düşmez; isterse alttan "cihazı yeniden kur" der.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DeviceHomeScreen(
    onOpenMeds: () -> Unit,
    onOpenAlarms: () -> Unit,
    onReprovision: () -> Unit,
    onOpenScan: () -> Unit,
    onDeviceForgotten: () -> Unit,
    refreshTick: Int = 0,
) {
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current

    val deviceId = remember(refreshTick) { MediPrefs.deviceId(context) }
    var deviceName by remember(refreshTick) {
        mutableStateOf(MediPrefs.deviceName(context).ifBlank { deviceId.ifBlank { "MediBot" } })
    }
    val server = remember(refreshTick) { MediPrefs.server(context) }
    val key = remember(refreshTick) { MediPrefs.regKey(context) }

    var status by remember { mutableStateOf(DeviceStatus()) }
    var loaded by remember { mutableStateOf(false) }
    var copied by remember { mutableStateOf(false) }
    var confirmForget by remember { mutableStateOf(false) }
    var showNameDialog by remember { mutableStateOf(false) }

    // 10 sn'de bir durumu tazele (çevrimiçi / kod / eşleşme).
    LaunchedEffect(deviceId, server, refreshTick) {
        while (true) {
            if (deviceId.isNotBlank() && server.isNotBlank()) {
                status = withContext(Dispatchers.IO) {
                    MediApi.deviceStatus(server, key, deviceId)
                }
            }
            loaded = true
            delay(10_000)
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Cihazım") },
                actions = {
                    IconButton(onClick = {
                        copied = false
                        onOpenScan()
                    }) {
                        Icon(Icons.Default.Refresh, contentDescription = "Durumu yenile")
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
        ) {
            Spacer(Modifier.height(8.dp))

            /* ------------------------- cihaz kartı ------------------------- */
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(22.dp),
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.surfaceVariant
                )
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(18.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    /* üst: cihaz ismi (çift dokununca düzenlenir) */
                    Text(
                        text = deviceName,
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        textAlign = TextAlign.Center,
                        modifier = Modifier
                            .fillMaxWidth()
                            .pointerInput(deviceName) {
                                detectTapGestures(onDoubleTap = { showNameDialog = true })
                            }
                    )
                    Text(
                        text = "Adı düzenlemek için çift dokun",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )

                    Spacer(Modifier.height(8.dp))

                    MediBotBox(
                        online = status.online,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(200.dp)
                    )

                    Spacer(Modifier.height(10.dp))

                    /* alt: cihaz kimliği */
                    Text(
                        text = deviceId.ifBlank { "Kimlik yok" },
                        style = MaterialTheme.typography.bodySmall,
                        fontFamily = FontFamily.Monospace,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )

                    Spacer(Modifier.height(12.dp))

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        StatusChip(
                            label = if (status.online) "Çevrimiçi" else "Çevrimdışı",
                            positive = status.online,
                            pulsing = status.online
                        )
                        StatusChip(
                            label = if (status.paired) "Telegram'a bağlı" else "Bağlı değil",
                            positive = status.paired
                        )
                    }
                }
            }

            /* ------------------------- bağlanma kodu ------------------------ */
            if (status.code != null || !status.paired) {
                Spacer(Modifier.height(14.dp))
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(
                        containerColor = MaterialTheme.colorScheme.secondaryContainer
                    )
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(18.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            text = "BAĞLANMA KODU",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSecondaryContainer
                        )
                        Spacer(Modifier.height(8.dp))

                        if (status.code != null) {
                            Surface(
                                color = MaterialTheme.colorScheme.onSecondaryContainer.copy(alpha = .08f),
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    text = status.code.orEmpty(),
                                    style = MaterialTheme.typography.headlineMedium,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                    textAlign = TextAlign.Center,
                                    modifier = Modifier.padding(vertical = 14.dp),
                                    color = MaterialTheme.colorScheme.onSecondaryContainer
                                )
                            }
                            Spacer(Modifier.height(10.dp))
                            Text(
                                text = "Telegram'da şunu yaz:",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSecondaryContainer
                            )
                            Text(
                                text = "/baglan ${status.code}",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace,
                                color = MaterialTheme.colorScheme.onSecondaryContainer
                            )
                            Spacer(Modifier.height(12.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(
                                    onClick = {
                                        clipboard.setText(AnnotatedString("/baglan ${status.code}"))
                                        copied = true
                                    },
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Icon(Icons.Default.ContentCopy, contentDescription = null)
                                    Spacer(Modifier.width(6.dp))
                                    Text(if (copied) "Kopyalandı" else "Kopyala")
                                }
                                Button(
                                    onClick = {
                                        try {
                                            context.startActivity(
                                                Intent(Intent.ACTION_VIEW, Uri.parse(BOT_URL))
                                            )
                                        } catch (_: Exception) {
                                        }
                                    },
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text("Telegram")
                                }
                            }
                        } else {
                            Text(
                                text = if (loaded) {
                                    "Kod alınamadı. Cihaz açık ve aynı Wi-Fi'de mi?\nSunucu: ${server.ifBlank { "—" }}"
                                } else {
                                    "Kod sorgulanıyor…"
                                },
                                style = MaterialTheme.typography.bodySmall,
                                textAlign = TextAlign.Center,
                                color = MaterialTheme.colorScheme.onSecondaryContainer
                            )
                        }
                    }
                }
            } else if (status.paired) {
                // Eşleşmiş ve sunucuda kod yok: "zaten bağlı" durumunu göster.
                Spacer(Modifier.height(14.dp))
                Card(
                    colors = CardDefaults.cardColors(
                        containerColor = MaterialTheme.colorScheme.primaryContainer.copy(alpha = .55f)
                    ),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            Icons.Default.Alarm, contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary
                        )
                        Spacer(Modifier.width(10.dp))
                        Text(
                            text = "Cihaz Telegram hesabına bağlı. Alarmlar hem telefonda hem kutuda çalışıyor.",
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }
            }

            /* ------------------------- hızlı geçiş ------------------------- */
            Spacer(Modifier.height(14.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(
                    onClick = onOpenMeds,
                    modifier = Modifier
                        .weight(1f)
                        .height(52.dp)
                ) {
                    Icon(Icons.Default.Medication, contentDescription = null)
                    Spacer(Modifier.width(6.dp))
                    Text("İlaçlarım")
                }
                FilledTonalButton(
                    onClick = onOpenAlarms,
                    modifier = Modifier
                        .weight(1f)
                        .height(52.dp)
                ) {
                    Icon(Icons.Default.Alarm, contentDescription = null)
                    Spacer(Modifier.width(6.dp))
                    Text("Alarmlar")
                }
            }

            /* ------------------------- teknik özet ------------------------- */
            Spacer(Modifier.height(14.dp))
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = .6f)
                )
            ) {
                Column(Modifier.padding(vertical = 4.dp)) {
                    InfoRow("Sunucu", server.ifBlank { "—" })
                    InfoRow("Yazılım", status.fw.ifBlank { "—" })
                    InfoRow(
                        "Son görülme",
                        if (status.lastSeen > 0) timeAgo(status.lastSeen) else "—"
                    )
                }
            }

            Spacer(Modifier.height(18.dp))

            TextButton(onClick = { confirmForget = true }, modifier = Modifier.fillMaxWidth()) {
                Icon(Icons.Default.Tune, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
                Text("Cihazı yeniden kur")
            }

            Spacer(Modifier.height(24.dp))
        }
    }

    if (showNameDialog) {
        var nameIn by remember { mutableStateOf(deviceName) }
        AlertDialog(
            onDismissRequest = { showNameDialog = false },
            title = { Text("Cihaz adı") },
            text = {
                OutlinedTextField(
                    value = nameIn,
                    onValueChange = { nameIn = it.take(40) },
                    label = { Text("Cihaz adı") },
                    placeholder = { Text("Örn. Annemin kutusu") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    val v = nameIn.trim()
                    if (v.isNotBlank()) {
                        MediPrefs.get(context).edit().putString("device_name", v).apply()
                        deviceName = v
                    }
                    showNameDialog = false
                }) { Text("Kaydet") }
            },
            dismissButton = {
                TextButton(onClick = { showNameDialog = false }) { Text("Vazgeç") }
            }
        )
    }

    if (confirmForget) {
        AlertDialog(
            onDismissRequest = { confirmForget = false },
            title = { Text("Yeniden kurulum") },
            text = {
                Text(
                    "Bu cihazın kaydı uygulamadan kaldırılacak ve cihaz tarama ekranı açılacak. " +
                        "Telegram bağlantısı sunucuda korunur. Devam edilsin mi?"
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    confirmForget = false
                    onDeviceForgotten()
                    onReprovision()
                }) { Text("Devam") }
            },
            dismissButton = {
                TextButton(onClick = { confirmForget = false }) { Text("Vazgeç") }
            }
        )
    }
}

@Composable
private fun InfoRow(label: String, value: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.weight(1f)
        )
        Text(
            text = value,
            style = MaterialTheme.typography.bodySmall,
            fontWeight = FontWeight.Medium,
            maxLines = 1
        )
    }
}

@Composable
private fun StatusChip(label: String, positive: Boolean, pulsing: Boolean = false) {
    val scheme = MaterialTheme.colorScheme
    val dot = when {
        positive -> Color(0xFF17B26A)
        else -> scheme.error
    }
    Surface(
        shape = RoundedCornerShape(999.dp),
        color = dot.copy(alpha = .12f)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            val alpha by animateFloatAsState(
                targetValue = if (pulsing) 0.45f else 1f,
                label = "dot"
            )
            Box(
                modifier = Modifier
                    .size(8.dp)
                    .background(dot.copy(alpha = alpha), RoundedCornerShape(999.dp))
            )
            Spacer(Modifier.width(7.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.SemiBold,
                color = if (positive) dot else scheme.error
            )
        }
    }
}

/**
 * Kutunun kodla çizilmiş hali (izometrik): gövde, kapak, LCD ve durum LED'i.
 * Çevrimiçiyse LCD'de saat ve yeşil LED; çevrimdışıysa soluk ekran.
 */
@Composable
fun MediBotBox(online: Boolean, modifier: Modifier = Modifier) {
    val scheme = MaterialTheme.colorScheme
    val isDark = scheme.background.luminance() < 0.5f
    val bodyTop = if (isDark) Color(0xFF2B3A42) else Color(0xFFFFFFFF)
    val bodyBottom = if (isDark) Color(0xFF152026) else Color(0xFFDCE7EC)
    val edge = if (isDark) Color(0xFF4B6572).copy(alpha = .8f) else Color(0xFF8FA8B4).copy(alpha = .7f)
    val accent = Color(0xFF0F766E)
    val accentLight = Color(0xFF2DD4BF)
    val screenOff = Color(0xFF162326)
    val screenOn = Color(0xFF06221D)
    val lcdColor = if (online) Color(0xFF5CF2CE) else Color(0xFF4C6266)
    val ledColor = if (online) Color(0xFF22C55E) else Color(0xFFB45353)

    Canvas(modifier) {
        val w = size.width
        val h = size.height
        val cx = w / 2f
        val cy = h / 2f
        val boxW = minOf(w * 0.62f, h * 1.65f)
        val boxH = boxW * 0.60f
        val radius = boxH * 0.22f
        val left = cx - boxW / 2f
        val top = cy - boxH / 2f

        // yumuşak çok katmanlı zemin gölgesi
        val shadowCx = cx
        val shadowCy = top + boxH + boxH * 0.20f
        repeat(6) { i ->
            val grow = i * boxH * 0.035f
            drawOval(
                color = Color.Black.copy(alpha = 0.04f - i * 0.004f),
                topLeft = Offset(shadowCx - boxW * 0.46f - grow, shadowCy - boxH * 0.11f - grow * 0.25f),
                size = Size(boxW * 0.92f + grow * 2f, boxH * 0.22f + grow * 0.5f)
            )
        }

        // arka/üst gövde (hafif 3B kalınlık)
        drawRoundRect(
            brush = Brush.verticalGradient(
                colors = listOf(bodyTop, bodyBottom),
                startY = top - boxH * 0.10f,
                endY = top + boxH * 0.18f
            ),
            topLeft = Offset(left + boxH * 0.035f, top - boxH * 0.085f),
            size = Size(boxW, boxH),
            cornerRadius = CornerRadius(radius, radius)
        )

        // dış gövde
        drawRoundRect(
            brush = Brush.verticalGradient(
                colors = listOf(bodyTop, bodyBottom),
                startY = top,
                endY = top + boxH
            ),
            topLeft = Offset(left, top),
            size = Size(boxW, boxH),
            cornerRadius = CornerRadius(radius, radius)
        )
        // gövde kenar çizgisi
        drawRoundRect(
            color = edge,
            topLeft = Offset(left, top),
            size = Size(boxW, boxH),
            cornerRadius = CornerRadius(radius, radius),
            style = Stroke(width = maxOf(1.5f, boxH * 0.012f))
        )

        // üst parlaklık şeridi
        drawRoundRect(
            brush = Brush.horizontalGradient(
                colors = listOf(
                    Color.White.copy(alpha = 0.22f),
                    Color.White.copy(alpha = 0.04f)
                )
            ),
            topLeft = Offset(left + radius * 0.8f, top + boxH * 0.065f),
            size = Size(boxW - radius * 1.6f, boxH * 0.035f),
            cornerRadius = CornerRadius(boxH * 0.02f, boxH * 0.02f)
        )

        // sol üstte marka noktası / çizgisi
        drawRoundRect(
            color = accent,
            topLeft = Offset(left + boxW * 0.07f, top + boxH * 0.13f),
            size = Size(boxW * 0.16f, boxH * 0.045f),
            cornerRadius = CornerRadius(boxH * 0.025f, boxH * 0.025f)
        )

        // LCD çerçevesi
        val sw = boxW * 0.54f
        val sh = boxH * 0.38f
        val sx = cx - sw / 2f
        val sy = top + boxH * 0.24f
        drawRoundRect(
            brush = Brush.verticalGradient(
                colors = listOf(Color(0xFF0A1315), Color(0xFF101C1F))
            ),
            topLeft = Offset(sx - sw * 0.05f, sy - sh * 0.10f),
            size = Size(sw * 1.10f, sh * 1.20f),
            cornerRadius = CornerRadius(sh * 0.34f, sh * 0.34f)
        )
        // ekran
        drawRoundRect(
            brush = Brush.verticalGradient(
                colors = if (online) {
                    listOf(Color(0xFF0E3B33), screenOn)
                } else {
                    listOf(Color(0xFF1E2C2F), screenOff)
                }
            ),
            topLeft = Offset(sx, sy),
            size = Size(sw, sh),
            cornerRadius = CornerRadius(sh * 0.26f, sh * 0.26f)
        )
        // ekran kenarı
        drawRoundRect(
            color = Color.White.copy(alpha = if (online) 0.16f else 0.07f),
            topLeft = Offset(sx, sy),
            size = Size(sw, sh),
            cornerRadius = CornerRadius(sh * 0.26f, sh * 0.26f),
            style = Stroke(width = maxOf(1f, boxH * 0.01f))
        )
        // ekran parıltısı
        if (online) {
            drawRoundRect(
                brush = Brush.verticalGradient(
                    colors = listOf(
                        accentLight.copy(alpha = 0.22f),
                        Color.Transparent
                    ),
                    startY = sy,
                    endY = sy + sh * 0.65f
                ),
                topLeft = Offset(sx, sy),
                size = Size(sw, sh * 0.65f),
                cornerRadius = CornerRadius(sh * 0.26f, sh * 0.26f)
            )
        }

        // LCD saat / etiket çizgileri
        val lineY = sy + sh * 0.26f
        drawRoundRect(
            color = lcdColor.copy(alpha = if (online) 0.95f else 0.45f),
            topLeft = Offset(sx + sw * 0.12f, lineY),
            size = Size(sw * 0.34f, sh * 0.24f),
            cornerRadius = CornerRadius(sh * 0.08f, sh * 0.08f)
        )
        drawRoundRect(
            color = lcdColor.copy(alpha = if (online) 0.55f else 0.3f),
            topLeft = Offset(sx + sw * 0.55f, lineY + sh * 0.05f),
            size = Size(sw * 0.30f, sh * 0.14f),
            cornerRadius = CornerRadius(sh * 0.06f, sh * 0.06f)
        )
        drawRoundRect(
            color = lcdColor.copy(alpha = if (online) 0.42f else 0.22f),
            topLeft = Offset(sx + sw * 0.12f, lineY + sh * 0.42f),
            size = Size(sw * 0.60f, sh * 0.11f),
            cornerRadius = CornerRadius(sh * 0.05f, sh * 0.05f)
        )

        // LED halkası + LED
        val ledX = left + boxW * 0.14f
        val ledY = top + boxH * 0.78f
        val ledR = boxH * 0.055f
        if (online) {
            drawCircle(
                color = ledColor.copy(alpha = 0.18f),
                radius = ledR * 2.6f,
                center = Offset(ledX, ledY)
            )
        }
        drawCircle(color = ledColor, radius = ledR, center = Offset(ledX, ledY))
        drawCircle(
            color = Color.White.copy(alpha = 0.55f),
            radius = ledR * 0.35f,
            center = Offset(ledX - ledR * 0.28f, ledY - ledR * 0.28f)
        )

        // hoparlör delikleri
        val grilleStart = cx + boxW * 0.14f
        val grilleY = top + boxH * 0.78f
        repeat(5) { i ->
            drawCircle(
                color = edge.copy(alpha = 0.55f),
                radius = boxH * 0.022f,
                center = Offset(grilleStart + i * boxH * 0.068f, grilleY)
            )
        }

        // alt aksan çizgisi
        drawRoundRect(
            color = accent.copy(alpha = 0.35f),
            topLeft = Offset(cx - boxW * 0.12f, top + boxH * 0.93f),
            size = Size(boxW * 0.24f, boxH * 0.02f),
            cornerRadius = CornerRadius(boxH * 0.01f, boxH * 0.01f)
        )
    }
}

private fun timeAgo(epochSeconds: Long): String {
    val diff = System.currentTimeMillis() / 1000 - epochSeconds
    return when {
        diff < 10 -> "şimdi"
        diff < 60 -> "${diff} sn önce"
        diff < 3600 -> "${diff / 60} dk önce"
        diff < 86400 -> "${diff / 3600} sa önce"
        else -> "${diff / 86400} gün önce"
    }
}
