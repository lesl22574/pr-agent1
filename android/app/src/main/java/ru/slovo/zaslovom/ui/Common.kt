package ru.slovo.zaslovom.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.Button
import androidx.compose.material.ButtonDefaults
import androidx.compose.material.MaterialTheme
import androidx.compose.material.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Общие элементы интерфейса: карточки, кнопки, полосы прогресса.
 * Стиль повторяет web-версию (тёмное стекло, жёлтый акцент).
 */

/** Кликабельность без волнового эффекта — для текстовых и «плоских» зон. */
fun Modifier.tapable(onClick: () -> Unit): Modifier = this.clickable(onClick = onClick)

/** Заголовок крупным шрифтом. */
@Composable
fun GradientTitle(
    text: String,
    modifier: Modifier = Modifier,
    fontSize: Int = 30
) {
    Text(
        text = text,
        modifier = modifier,
        style = MaterialTheme.typography.h1.copy(fontSize = fontSize.sp),
        textAlign = TextAlign.Center
    )
}

/** Основная кнопка с иконкой-глифом (▶, ↻, ▦, ⌂). */
@Composable
fun PrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: String? = null,
    height: Dp = 56.dp
) {
    Button(
        onClick = onClick,
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .clip(RoundedCornerShape(16.dp)),
        colors = ButtonDefaults.buttonColors(
            backgroundColor = Palette.Accent,
            contentColor = Color(0xFF241500)
        ),
        elevation = ButtonDefaults.elevation(defaultElevation = 6.dp)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center
        ) {
            if (icon != null) {
                Text(text = "$icon ", fontWeight = FontWeight.Black, fontSize = 16.sp)
            }
            Text(text = text, fontWeight = FontWeight.Black, fontSize = 17.sp)
        }
    }
}

/** Полупрозрачная кнопка «второго плана». */
@Composable
fun GhostButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    height: Dp = 48.dp
) {
    Button(
        onClick = onClick,
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .clip(RoundedCornerShape(14.dp)),
        colors = ButtonDefaults.buttonColors(
            backgroundColor = Palette.Panel,
            contentColor = Palette.Text
        ),
        border = BorderStroke(1.dp, Palette.Stroke),
        elevation = ButtonDefaults.elevation(defaultElevation = 0.dp)
    ) {
        Text(text = text, fontWeight = FontWeight.Bold, fontSize = 15.sp)
    }
}

/** Компактная кнопка HUD (пауза, стрелки, «все слова»). */
@Composable
fun HudButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = 44.dp,
    tint: Color = Palette.Text
) {
    Box(
        modifier = modifier
            .height(size)
            .clip(RoundedCornerShape(14.dp))
            .border(1.dp, Palette.Stroke, RoundedCornerShape(14.dp))
            .background(Palette.Panel)
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = text,
            color = tint,
            fontSize = (size.value * 0.34f).sp,
            fontWeight = FontWeight.Bold,
            textAlign = TextAlign.Center
        )
    }
}

/** Карточка-панель с полупрозрачным фоном. */
@Composable
fun PanelCard(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(20.dp))
            .background(Palette.Panel)
            .border(1.dp, Palette.Stroke, RoundedCornerShape(20.dp))
            .padding(16.dp),
        content = content
    )
}

/** Тонкая полоса прогресса. */
@Composable
fun ProgressBar(
    fraction: Float,
    modifier: Modifier = Modifier,
    height: Dp = 8.dp,
    brush: Brush = Palette.accentBrush
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .clip(RoundedCornerShape(50.dp))
            .background(Color(0x1AFFFFFF))
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth(fraction.coerceIn(0f, 1f))
                .height(height)
                .clip(RoundedCornerShape(50.dp))
                .background(brush)
        )
    }
}

/** Квадратная плитка-«клетка» для логотипа. */
@Composable
fun LogoTile(
    letter: Char?,
    cellSize: Int,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .size(cellSize.dp)
            .clip(RoundedCornerShape((cellSize * 0.27f).dp))
            .background(if (letter != null) Palette.Accent else Palette.Panel),
        contentAlignment = Alignment.Center
    ) {
        if (letter != null) {
            Text(
                text = letter.toString(),
                color = Color(0xFF16204A),
                fontSize = (cellSize * 0.55f).sp,
                fontWeight = FontWeight.Black
            )
        }
    }
}
