package com.yakupakn.medibot.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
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
    val deviceName = remember(refreshTick) {
        MediPrefs.deviceName(context).ifBlank { deviceId.ifBlank { "MediBot" } }
    }
    val server = remember(refreshTick) { MediPrefs.server(context) }
    val key = remember(refreshTick) { MediPrefs.regKey(context) }

    var status by remember { mutableStateOf(DeviceStatus()) }
    var loaded by remember { mutableStateOf(false) }
    var copied by remember { mutableStateOf(false) }
    var confirmForget by remember { mutableStateOf(false) }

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
                    MediBotBox(
                        online = status.online,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(150.dp)
                    )

                    Spacer(Modifier.height(10.dp))

                    Text(
                        text = deviceName,
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        textAlign = TextAlign.Center
                    )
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
    val body = scheme.surface
    val bodyDark = scheme.surfaceVariant
    val edge = scheme.outline.copy(alpha = .55f)
    val screen = if (online) Color(0xFF0B2B26) else Color(0xFF1A2327)
    val lcdText = if (online) Color(0xFF3FF0C4) else Color(0xFF5A6B70)
    val led = if (online) Color(0xFF17B26A) else Color(0xFF8A5A5A)

    Canvas(modifier) {
        val w = size.width
        val h = size.height
        val cx = w / 2f
        val boxW = minOf(w * 0.52f, h * 1.5f)
        val boxH = boxW * 0.52f
        val depth = boxW * 0.16f
        val top = h * 0.30f

        // gölge
        drawOval(
            color = Color.Black.copy(alpha = .10f),
            topLeft = Offset(cx - boxW * 0.48f, top + boxH * 0.72f),
            size = Size(boxW * 0.96f, boxH * 0.34f)
        )

        // ön yüz
        val front = Path().apply {
            moveTo(cx - boxW / 2f, top)
            lineTo(cx + boxW / 2f, top)
            lineTo(cx + boxW / 2f, top + boxH)
            lineTo(cx - boxW / 2f, top + boxH)
            close()
        }
        drawPath(front, bodyDark)
        drawPath(front, edge, style = Stroke(width = 2f))

        // üst yüz (izometrik kapak)
        val lid = Path().apply {
            moveTo(cx - boxW / 2f, top)
            lineTo(cx - boxW / 2f + depth, top - depth * 0.72f)
            lineTo(cx + boxW / 2f + depth, top - depth * 0.72f)
            lineTo(cx + boxW / 2f, top)
            close()
        }
        drawPath(lid, body)
        drawPath(lid, edge, style = Stroke(width = 2f))

        // kapak çizgisi
        drawLine(
            color = edge,
            start = Offset(cx - boxW * 0.30f, top - depth * 0.36f),
            end = Offset(cx + boxW * 0.34f, top - depth * 0.36f),
            strokeWidth = 2f
        )

        // LCD
        val sw = boxW * 0.46f
        val sh = boxH * 0.34f
        val sx = cx - sw / 2f
        val sy = top + boxH * 0.26f
        drawRoundRect(
            color = screen,
            topLeft = Offset(sx, sy),
            size = Size(sw, sh),
            cornerRadius = CornerRadius(sh * 0.28f, sh * 0.28f)
        )
        // LCD metin çizgileri (saat + etiket)
        val lineY = sy + sh * 0.36f
        drawRoundRect(
            color = lcdText.copy(alpha = .85f),
            topLeft = Offset(sx + sw * 0.14f, lineY),
            size = Size(sw * 0.30f, sh * 0.16f),
            cornerRadius = CornerRadius(sh * 0.08f, sh * 0.08f)
        )
        drawRoundRect(
            color = lcdText.copy(alpha = .45f),
            topLeft = Offset(sx + sw * 0.52f, lineY + sh * 0.02f),
            size = Size(sw * 0.34f, sh * 0.12f),
            cornerRadius = CornerRadius(sh * 0.06f, sh * 0.06f)
        )
        drawRoundRect(
            color = lcdText.copy(alpha = .35f),
            topLeft = Offset(sx + sw * 0.14f, lineY + sh * 0.26f),
            size = Size(sw * 0.62f, sh * 0.10f),
            cornerRadius = CornerRadius(sh * 0.05f, sh * 0.05f)
        )

        // LED
        drawCircle(
            color = led,
            radius = boxH * 0.055f,
            center = Offset(cx - boxW * 0.40f, top + boxH * 0.83f)
        )
        // buzzer delikleri
        repeat(4) { i ->
            drawCircle(
                color = edge.copy(alpha = .7f),
                radius = boxH * 0.018f,
                center = Offset(
                    cx + boxW * 0.30f + i * boxH * 0.055f,
                    top + boxH * 0.83f
                )
            )
        }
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
