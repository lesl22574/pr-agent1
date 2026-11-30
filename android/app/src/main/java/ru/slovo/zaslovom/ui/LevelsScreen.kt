package ru.slovo.zaslovom.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import ru.slovo.zaslovom.data.Levels
import ru.slovo.zaslovom.data.ProgressStore
import ru.slovo.zaslovom.data.Texts

/**
 * Экран выбора уровня: сетка плиток, замки и звёзды.
 *
 * Сетка собрана из строк — это работает на любой версии Compose 1.0.x
 * и не требует Lazy-гридов.
 */
@Composable
fun LevelsScreen(
    progress: ProgressStore,
    refreshKey: Int = 0,
    onBack: () -> Unit,
    onPickLevel: (Int) -> Unit
) {
    val currentLevel = progress.level
    val starsPerLevel = remember(refreshKey) { (1..Levels.TOTAL).map { progress.stars(it) } }
    val totalStars = starsPerLevel.sum()
    val solved = starsPerLevel.count { it > 0 }
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 14.dp)
    ) {

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            HudButton(text = "←", onClick = onBack, size = 42.dp)
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(start = 12.dp)
            ) {
                Text(
                    text = Texts.LEVEL_SELECT,
                    color = Palette.Text,
                    fontSize = 17.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "★ $totalStars / ${Levels.TOTAL * 3}   ·   ${Texts.COMPLETED}: $solved",
                    color = Palette.Muted,
                    fontSize = 11.sp
                )
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(bottom = 14.dp)
        ) {
            val perRow = 4
            val numbers = (1..Levels.TOTAL).toList()
            numbers.chunked(perRow).forEach { rowNumbers ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    rowNumbers.forEach { number ->
                        val stars = starsPerLevel.getOrElse(number - 1) { 0 }
                        LevelTile(
                            number = number,
                            stars = stars,
                            locked = number > currentLevel,
                            current = number == currentLevel && stars == 0,
                            modifier = Modifier.weight(1f),
                            onClick = { onPickLevel(number) }
                        )
                    }
                    // добиваем строку пустыми местами, чтобы плитки не растягивались
                    repeat(perRow - rowNumbers.size) {
                        Spacer(modifier = Modifier.weight(1f))
                    }
                }
            }
        }
    }
}

@Composable
private fun LevelTile(
    number: Int,
    stars: Int,
    locked: Boolean,
    current: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val background = when {
        locked -> Palette.cellBrush
        stars > 0 -> Palette.cellOkBrush
        current -> Palette.cellHiBrush
        else -> Palette.cellBrush
    }
    val borderColor = if (current) Palette.Accent else Palette.Stroke

    Box(
        modifier = modifier
            .aspectRatio(1f)
            .clip(RoundedCornerShape(14.dp))
            .background(background)
            .border(if (current) 2.dp else 1.dp, borderColor, RoundedCornerShape(14.dp))
            .tapable { if (!locked) onClick() },
        contentAlignment = Alignment.Center
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                text = if (locked) "🔒" else number.toString(),
                color = if (locked) Palette.Muted else Palette.Text,
                fontSize = 17.sp,
                fontWeight = FontWeight.Black
            )
            if (!locked) {
                Spacer(Modifier.height(2.dp))
                Row {
                    repeat(3) { index ->
                        Text(
                            text = "★",
                            color = if (index < stars) Palette.Accent else Color(0x33FFFFFF),
                            fontSize = 8.sp
                        )
                    }
                }
            }
        }
    }
}
