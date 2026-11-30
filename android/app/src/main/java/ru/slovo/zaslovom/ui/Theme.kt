package ru.slovo.zaslovom.ui

import androidx.compose.material.MaterialTheme
import androidx.compose.material.Shapes
import androidx.compose.material.Typography
import androidx.compose.material.darkColors
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Палитра и тема: тёмная «космическая» раскраска web-версии.
 */
object Palette {
    val Bg0 = Color(0xFF070A18)
    val Bg1 = Color(0xFF0E1330)
    val Bg2 = Color(0xFF191B4A)

    val Text = Color(0xFFEEF1FF)
    val Muted = Color(0xFF9AA4D2)

    val Accent = Color(0xFFFFCF5C)
    val Accent2 = Color(0xFF5AD2FE)
    val Accent3 = Color(0xFFB07CFF)
    val Good = Color(0xFF45E08A)
    val Bad = Color(0xFFFF6B81)

    val Panel = Color(0x14FFFFFF)
    val Panel2 = Color(0x1FFFFFFF)
    val Stroke = Color(0x21FFFFFF)

    val CellTop = Color(0xFF2C3A7D)
    val CellBottom = Color(0xFF1D2454)

    val CellHiTop = Color(0xFF41519F)
    val CellHiBottom = Color(0xFF2A3169)

    val CellCrossTop = Color(0xFF333F8C)
    val CellCrossBottom = Color(0xFF232A5E)

    val CellOkTop = Color(0xFF2FA76D)
    val CellOkBottom = Color(0xFF1C6B47)

    val CellBadTop = Color(0xFFB8354C)
    val CellBadBottom = Color(0xFF6D1E2C)

    val CursorTop = Color(0xFFFFE294)
    val CursorBottom = Color(0xFFFFB43A)
    val CursorText = Color(0xFF241500)

    val cellBrush = Brush.verticalGradient(listOf(CellTop, CellBottom))
    val cellHiBrush = Brush.verticalGradient(listOf(CellHiTop, CellHiBottom))
    val cellCrossBrush = Brush.verticalGradient(listOf(CellCrossTop, CellCrossBottom))
    val cellOkBrush = Brush.verticalGradient(listOf(CellOkTop, CellOkBottom))
    val cellBadBrush = Brush.verticalGradient(listOf(CellBadTop, CellBadBottom))
    val cursorBrush = Brush.verticalGradient(listOf(CursorTop, CursorBottom))

    val accentBrush = Brush.horizontalGradient(listOf(Accent, Accent2, Accent3))
    val titleBrush = Brush.horizontalGradient(listOf(Color.White, Accent, Accent2, Color.White))
    val backgroundBrush = Brush.verticalGradient(
        0f to Color(0xFF1B2054),
        0.55f to Color(0xFF0B0E24),
        1f to Bg0
    )
}

private val AppColors = darkColors(
    primary = Palette.Accent,
    primaryVariant = Palette.Accent2,
    secondary = Palette.Accent3,
    background = Palette.Bg0,
    surface = Palette.Bg1,
    onPrimary = Color(0xFF241500),
    onSecondary = Color.White,
    onBackground = Palette.Text,
    onSurface = Palette.Text
)

private val AppTypography = Typography(
    h1 = TextStyle(fontSize = 30.sp, fontWeight = FontWeight.Black, letterSpacing = 1.5.sp),
    h2 = TextStyle(fontSize = 22.sp, fontWeight = FontWeight.Bold),
    h3 = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold),
    body1 = TextStyle(fontSize = 15.sp),
    body2 = TextStyle(fontSize = 13.sp),
    button = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold),
    caption = TextStyle(fontSize = 12.sp)
)

private val AppShapes = Shapes(
    small = androidx.compose.foundation.shape.RoundedCornerShape(10.dp),
    medium = androidx.compose.foundation.shape.RoundedCornerShape(18.dp),
    large = androidx.compose.foundation.shape.RoundedCornerShape(24.dp)
)

@Composable
fun SlovoTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colors = AppColors,
        typography = AppTypography,
        shapes = AppShapes,
        content = content
    )
}
