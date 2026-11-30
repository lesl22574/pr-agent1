package ru.slovo.zaslovom.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import ru.slovo.zaslovom.data.Levels
import ru.slovo.zaslovom.data.ProgressStore
import ru.slovo.zaslovom.data.Texts

/** Снимок прогресса для меню. */
private data class MenuSnapshot(
    val level: Int,
    val stars: Int,
    val score: Int,
    val solved: Int
)

/**
 * Главное меню: логотип, статистика, прогресс и кнопки.
 */
@Composable
fun MenuScreen(
    progress: ProgressStore,
    refreshKey: Int = 0,
    onPlay: () -> Unit,
    onLevels: () -> Unit,
    onHowTo: () -> Unit,
    onReset: () -> Unit,
    onToggleSound: () -> Unit
) {
    val tip = remember { Texts.TIPS.random() }
    var soundOn by remember { mutableStateOf(progress.soundOn) }

    // прогресс перечитывается при каждом показе меню; refreshKey
    // заставляет перечитать его после сброса
    val snapshot = remember(refreshKey) {
        MenuSnapshot(
            level = progress.level,
            stars = progress.totalStars,
            score = progress.score,
            solved = progress.solvedCount
        )
    }
    val level = snapshot.level
    val starsTotal = snapshot.stars
    val score = snapshot.score
    val solved = snapshot.solved

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 18.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Spacer(Modifier.height(8.dp))
        CrosswordLogo()
        Spacer(Modifier.height(12.dp))
        GradientTitle(text = Texts.GAME_TITLE, fontSize = 28)
        Text(
            text = Texts.TAGLINE,
            color = Palette.Muted,
            fontSize = 14.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 6.dp)
        )

        Spacer(Modifier.height(20.dp))

        PanelCard(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceEvenly
            ) {
                StatColumn(value = level.toString(), label = Texts.LEVEL)
                StatColumn(value = starsTotal.toString(), label = Texts.STARS)
                StatColumn(value = score.toString(), label = Texts.SCORE)
            }
            Spacer(Modifier.height(12.dp))
            ProgressBar(
                fraction = solved.toFloat() / Levels.TOTAL,
                height = 8.dp
            )
            Text(
                text = "${Texts.COMPLETED}: $solved / ${Levels.TOTAL}",
                color = Palette.Muted,
                fontSize = 12.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 6.dp)
            )
        }

        Spacer(Modifier.height(18.dp))

        PrimaryButton(
            text = if (solved > 0) Texts.CONTINUE else Texts.PLAY,
            onClick = onPlay,
            height = 58.dp
        )
        Spacer(Modifier.height(10.dp))
        Row(modifier = Modifier.fillMaxWidth()) {
            GhostButton(
                text = "▦  ${Texts.LEVELS}",
                onClick = onLevels,
                modifier = Modifier.weight(1f)
            )
            Spacer(Modifier.width(10.dp))
            GhostButton(
                text = "?  ${Texts.HOW_TO}",
                onClick = onHowTo,
                modifier = Modifier.weight(1f)
            )
        }
        Spacer(Modifier.height(6.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(44.dp)
                .tapable(onClick = onReset),
            contentAlignment = Alignment.Center
        ) {
            Text(text = Texts.RESET, color = Palette.Muted, fontSize = 13.sp)
        }

        Spacer(Modifier.height(6.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .height(40.dp)
                    .tapable {
                        onToggleSound()
                        soundOn = progress.soundOn
                    }
                    .padding(end = 12.dp),
                contentAlignment = Alignment.CenterStart
            ) {
                Text(
                    text = if (soundOn) "🔊" else "🔇",
                    fontSize = 20.sp
                )
            }
            Text(
                text = tip,
                color = Palette.Muted,
                fontSize = 11.sp,
                maxLines = 3,
                modifier = Modifier.weight(1f)
            )
        }
        Spacer(Modifier.height(10.dp))
    }
}

@Composable
private fun StatColumn(value: String, label: String) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(
            text = value,
            color = Palette.Text,
            fontSize = 24.sp,
            fontWeight = FontWeight.Black
        )
        Text(text = label, color = Palette.Muted, fontSize = 11.sp)
    }
}

/**
 * Логотип: сетка 5×5 из «клеток» с буквами СЛОВО по верхнему и левому краю.
 * Точный повтор buildLogo() из web-версии.
 */
@Composable
fun CrosswordLogo(cellSize: Int = 26, word: String = "СЛОВО") {
    val n = word.length
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        repeat(n) { r ->
            Row {
                repeat(n) { c ->
                    val letter: Char? = when {
                        r == 0 -> word[c]
                        c == 0 -> word[r]
                        else -> null
                    }
                    LogoTile(
                        letter = letter,
                        cellSize = cellSize,
                        modifier = Modifier.padding(3.dp)
                    )
                }
            }
        }
    }
}
