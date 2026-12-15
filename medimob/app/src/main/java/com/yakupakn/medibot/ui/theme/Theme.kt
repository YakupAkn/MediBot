package com.yakupakn.medibot.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density

private val DarkColorScheme = darkColorScheme(
    primary = TealPrimary,
    secondary = AmberSecondary,
    tertiary = TealDark
)

private val LightColorScheme = lightColorScheme(
    primary = TealPrimary,
    secondary = AmberSecondary,
    tertiary = TealDark,
    background = SlateBackground,
    surface = Color.White
)

/** Yüksek kontrastlı karanlık tema (yaşlı modu). */
private val ElderDarkColorScheme = darkColorScheme(
    primary = Color(0xFF5EEAD4),
    onPrimary = Color.Black,
    secondary = Color(0xFFFFD54F),
    onSecondary = Color.Black,
    tertiary = Color(0xFF99F6E4),
    background = Color.Black,
    onBackground = Color.White,
    surface = Color(0xFF0B0B0B),
    onSurface = Color.White,
    onSurfaceVariant = Color(0xFFE5E7EB),
    outline = Color(0xFFD1D5DB)
)

/** Yüksek kontrastlı aydınlık tema (yaşlı modu). */
private val ElderLightColorScheme = lightColorScheme(
    primary = Color(0xFF064E3B),
    onPrimary = Color.White,
    secondary = Color(0xFF7C4A00),
    onSecondary = Color.White,
    tertiary = Color(0xFF0F766E),
    background = Color.White,
    onBackground = Color.Black,
    surface = Color.White,
    onSurface = Color.Black,
    onSurfaceVariant = Color(0xFF1F2937),
    outline = Color(0xFF111827)
)

/** Tema geçiş animasyonunda kullanılacak arka plan rengi. */
fun themeBackgroundColor(darkTheme: Boolean, elderlyMode: Boolean = false): Color =
    when {
        elderlyMode && darkTheme -> ElderDarkColorScheme.background
        elderlyMode -> ElderLightColorScheme.background
        darkTheme -> DarkColorScheme.background
        else -> LightColorScheme.background
    }

@Composable
fun MediBotTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    elderlyMode: Boolean = false,
    content: @Composable () -> Unit
) {
    val colorScheme = when {
        elderlyMode && darkTheme -> ElderDarkColorScheme
        elderlyMode -> ElderLightColorScheme
        darkTheme -> DarkColorScheme
        else -> LightColorScheme
    }

    if (elderlyMode) {
        // Yaşlı modu: tüm yazıları %35 büyüt.
        val current = LocalDensity.current
        CompositionLocalProvider(
            LocalDensity provides Density(
                density = current.density,
                fontScale = current.fontScale * 1.35f
            )
        ) {
            MaterialTheme(
                colorScheme = colorScheme,
                typography = Typography,
                content = content
            )
        }
    } else {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = Typography,
            content = content
        )
    }
}
