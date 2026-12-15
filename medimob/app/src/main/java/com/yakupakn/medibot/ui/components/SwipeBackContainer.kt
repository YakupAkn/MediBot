package com.yakupakn.medibot.ui.components

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChange
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch

/**
 * Sol kenardan sağa doğru sürüklenerek geri gidilebilen kart kabı.
 * Sürükleme sırasında mevcut sayfa kenara kayar, arkasından hedef ekran görünür.
 * Bırakılırsa geri gider; eşik altında bırakılırsa yerine yaylanır.
 */
@Composable
fun SwipeBackContainer(
    enabled: Boolean,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
    background: @Composable () -> Unit = {},
    content: @Composable () -> Unit,
) {
    val density = LocalDensity.current
    val scope = rememberCoroutineScope()
    val offsetX = remember { Animatable(0f) }
    var containerWidth by remember { mutableIntStateOf(0) }
    var animatingBack by remember { mutableStateOf(false) }
    var showBackground by remember { mutableStateOf(false) }
    val edgePx = with(density) { 36.dp.toPx() }
    val widthPx = containerWidth.toFloat()

    fun commitBack() {
        if (animatingBack) return
        if (containerWidth <= 0) {
            onBack()
            return
        }
        animatingBack = true
        showBackground = true
        scope.launch {
            offsetX.animateTo(
                targetValue = widthPx,
                animationSpec = tween(durationMillis = 240, easing = FastOutSlowInEasing)
            )
            onBack()
            offsetX.snapTo(0f)
            showBackground = false
            animatingBack = false
        }
    }

    // Donanım geri tuşu da aynı kayma animasyonuyla çalışır.
    BackHandler(enabled = enabled && !animatingBack) {
        commitBack()
    }

    Box(modifier = modifier.fillMaxSize().onSizeChanged { containerWidth = it.width }) {
        val progress = if (containerWidth > 0) {
            (offsetX.value / containerWidth).coerceIn(0f, 1f)
        } else 0f

        if (showBackground && progress > 0f) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .graphicsLayer {
                        scaleX = 0.94f + 0.06f * progress
                        scaleY = 0.94f + 0.06f * progress
                        alpha = 0.55f + 0.45f * progress
                    }
            ) {
                background()
            }
        }

        Box(
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    translationX = offsetX.value
                    if (progress > 0f) {
                        scaleY = 1f - 0.03f * progress
                        shadowElevation = 18.dp.toPx() * progress
                    }
                }
                .pointerInput(enabled, containerWidth) {
                    if (!enabled) return@pointerInput
                    awaitEachGesture {
                        val down = awaitFirstDown(requireUnconsumed = false)
                        if (down.position.x > edgePx || animatingBack) {
                            return@awaitEachGesture
                        }
                        showBackground = true
                        var total = 0f
                        while (true) {
                            val event = awaitPointerEvent()
                            val change = event.changes.firstOrNull { it.id == down.id } ?: break
                            if (!change.pressed) break
                            val dx = change.positionChange().x
                            if (total > 0f || dx > 0f) {
                                change.consume()
                                total = (total + dx).coerceIn(0f, widthPx)
                                scope.launch { offsetX.snapTo(total) }
                            }
                        }
                        val threshold = widthPx * 0.28f
                        if (total > threshold && widthPx > 0f) {
                            animatingBack = true
                            scope.launch {
                                offsetX.animateTo(
                                    targetValue = widthPx,
                                    animationSpec = tween(
                                        durationMillis = 220,
                                        easing = FastOutSlowInEasing
                                    )
                                )
                                onBack()
                                offsetX.snapTo(0f)
                                showBackground = false
                                animatingBack = false
                            }
                        } else {
                            scope.launch {
                                offsetX.animateTo(
                                    targetValue = 0f,
                                    animationSpec = spring(
                                        dampingRatio = Spring.DampingRatioNoBouncy,
                                        stiffness = Spring.StiffnessMedium
                                    )
                                )
                                showBackground = false
                            }
                        }
                    }
                }
        ) {
            content()
        }
    }
}
