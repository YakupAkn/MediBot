package com.yakupakn.medibot.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

/**
 * RSSI (dBm) değerini 0..4 arası sinyal kademesine çevirir.
 *
 *   -50 ve üzeri : 4 (mükemmel)
 *   -60 ve üzeri : 3 (iyi)
 *   -70 ve üzeri : 2 (orta)
 *   -80 ve üzeri : 1 (zayıf)
 *   altı         : 0 (çok zayıf)
 */
fun rssiToLevel(rssi: Int): Int = when {
    rssi >= -50 -> 4
    rssi >= -60 -> 3
    rssi >= -70 -> 2
    rssi >= -80 -> 1
    else -> 0
}

fun rssiLabel(rssi: Int): String = when (rssiToLevel(rssi)) {
    4 -> "Mükemmel"
    3 -> "İyi"
    2 -> "Orta"
    1 -> "Zayıf"
    else -> "Çok zayıf"
}

/** Kademeye göre renk: yeşil → sarı → turuncu → kırmızı. */
@Composable
fun rssiColor(level: Int): Color = when (level) {
    4, 3 -> Color(0xFF17B26A)
    2 -> Color(0xFFE0A800)
    1 -> Color(0xFFF08C00)
    else -> MaterialTheme.colorScheme.error
}

/**
 * Dört çubuklu Wi-Fi sinyal göstergesi.
 * Dolu çubuklar renkli, boş çubuklar soluk çizilir.
 */
@Composable
fun SignalBars(
    rssi: Int,
    modifier: Modifier = Modifier,
    barWidth: Float = 3.5f,
    gap: Float = 2.5f,
    maxHeight: Float = 15f,
) {
    val level = rssiToLevel(rssi)
    val on = rssiColor(level)
    val off = on.copy(alpha = 0.18f)
    val desc = "${rssiLabel(rssi)}, ${rssi} dBm"

    Canvas(
        modifier
            .size(width = 22.dp, height = 16.dp)
            .semantics { contentDescription = desc }
    ) {
        val bw = barWidth.dp.toPx()
        val gp = gap.dp.toPx()
        val total = 4 * bw + 3 * gp
        var x = (size.width - total) / 2f
        for (i in 0 until 4) {
            val h = maxHeight.dp.toPx() * (0.34f + i * 0.22f)
            val y = size.height - h
            drawRoundRect(
                color = if (i < level) on else off,
                topLeft = Offset(x, y),
                size = Size(bw, h),
                cornerRadius = CornerRadius(bw / 2f, bw / 2f),
            )
            x += bw + gp
        }
    }
}

/** Çubuk + "−54 dBm" etiketi yan yana. */
@Composable
fun SignalMeter(
    rssi: Int,
    modifier: Modifier = Modifier,
    showDbm: Boolean = true,
) {
    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        SignalBars(rssi)
        if (showDbm) {
            Text(
                text = "$rssi dBm",
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Medium,
                color = rssiColor(rssiToLevel(rssi)),
            )
        }
    }
}
