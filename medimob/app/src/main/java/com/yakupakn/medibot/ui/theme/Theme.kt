package com.yakupakn.medibot.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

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

@Composable
fun MediBotTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme

    MaterialTheme(
        colorScheme = colorScheme,
        typography = Typography,
        content = content
    )
}
