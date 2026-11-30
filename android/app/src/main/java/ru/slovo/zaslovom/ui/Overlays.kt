package ru.slovo.zaslovom.ui

import androidx.compose.foundation.background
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import ru.slovo.zaslovom.data.GameConfig
import ru.slovo.zaslovom.data.Levels
import ru.slovo.zaslovom.data.Texts
import ru.slovo.zaslovom.game.GameEngine
import ru.slovo.zaslovom.game.LevelResult
import ru.slovo.zaslovom.model.Word

/** Общая «шторка» диалога на тёмном фоне. */
@Composable
private fun SheetDialog(
    onDismiss: () -> Unit,
    dismissible: Boolean = true,
    content: @Composable () -> Unit
) {
    Dialog(
        onDismissRequest = { if (dismissible) onDismiss() },
        properties = DialogProperties(dismissOnBackPress = dismissible, dismissOnClickOutside = false)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(Palette.Bg1)
                .padding(18.dp)
        ) {
            content()
        }
    }
}

/** Пауза. */
@Composable
fun PauseOverlay(
    engine: GameEngine,
    onResume: () -> Unit,
    onRestart: () -> Unit,
    onMenu: () -> Unit
) {
    SheetDialog(onDismiss = onResume) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                text = Texts.PAUSE,
                color = Palette.Text,
                fontSize = 22.sp,
                fontWeight = FontWeight.Black,
                modifier = Modifier.fillMaxWidth(),
                textAlign = TextAlign.Center
            )
            Spacer(Modifier.height(14.dp))
            PanelCard(modifier = Modifier.fillMaxWidth()) {
                StatRow(Texts.WORDS, "${engine.wordsSolved} / ${engine.board.words.size}")
                StatRow(Texts.TIME, engine.timeText)
                StatRow(Texts.SCORE, engine.score.toString())
            }
            Spacer(Modifier.height(14.dp))
            PrimaryButton(text = Texts.RESUME, icon = "▶", onClick = onResume)
            Spacer(Modifier.height(8.dp))
            Row(modifier = Modifier.fillMaxWidth()) {
                GhostButton(text = "↻  ${Texts.RETRY}", onClick = onRestart, modifier = Modifier.weight(1f))
                Spacer(Modifier.width(8.dp))
                GhostButton(text = "⌂  ${Texts.TO_MENU}", onClick = onMenu, modifier = Modifier.weight(1f))
            }
        }
    }
}

/** Победа: звёзды, статистика, «Следующий уровень». */
@Composable
fun WinOverlay(
    result: LevelResult,
    onNext: () -> Unit,
    onRetry: () -> Unit,
    onLevels: () -> Unit
) {
    SheetDialog(onDismiss = {}, dismissible = false) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                text = if (result.isLastLevel) "🏆" else if (result.stars == 3) "🌟" else "★",
                fontSize = 34.sp
            )
            Text(
                text = if (result.isLastLevel) Texts.WIN_ALL else Texts.WIN,
                color = Palette.Text,
                fontSize = 21.sp,
                fontWeight = FontWeight.Black,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(top = 6.dp)
            )
            Text(
                text = if (result.isLastLevel) Texts.WIN_ALL_TEXT
                else if (result.stars > result.bestStarsBefore) Texts.NEW_RECORD
                else "${Texts.STARS_GOT}: ${result.stars}/3",
                color = Palette.Muted,
                fontSize = 12.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(top = 4.dp, bottom = 10.dp)
            )

            // три звезды
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                repeat(3) { index ->
                    Text(
                        text = "★",
                        fontSize = 34.sp,
                        color = if (index < result.stars) Palette.Accent else Color(0x22FFFFFF)
                    )
                }
            }
            Spacer(Modifier.height(12.dp))

            PanelCard(modifier = Modifier.fillMaxWidth()) {
                StatRow(Texts.LEVEL, "${result.level} / ${Levels.TOTAL}")
                StatRow(Texts.WORDS, "${result.wordsSolved} / ${result.wordsTotal}")
                StatRow(Texts.TIME_SPENT, GameEngine.formatTime(result.timeSpent))
                StatRow(Texts.HINTS_USED, "${result.hintsUsed} / ${GameConfig.HINTS_PER_LEVEL}")
                StatRow(Texts.SCORE, "+${result.score}")
            }

            Spacer(Modifier.height(14.dp))
            PrimaryButton(
                text = if (result.isLastLevel) Texts.LEVELS else Texts.NEXT_LEVEL,
                icon = "▶",
                onClick = onNext
            )
            Spacer(Modifier.height(8.dp))
            Row(modifier = Modifier.fillMaxWidth()) {
                GhostButton(text = "↻  ${Texts.AGAIN}", onClick = onRetry, modifier = Modifier.weight(1f))
                Spacer(Modifier.width(8.dp))
                GhostButton(text = "▦  ${Texts.LEVELS}", onClick = onLevels, modifier = Modifier.weight(1f))
            }
        }
    }
}

/** Время вышло. */
@Composable
fun FailOverlay(
    engine: GameEngine,
    onRetry: () -> Unit,
    onMenu: () -> Unit
) {
    SheetDialog(onDismiss = {}, dismissible = false) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(text = "⏳", fontSize = 32.sp)
            Text(
                text = Texts.GAME_OVER,
                color = Palette.Text,
                fontSize = 21.sp,
                fontWeight = FontWeight.Black,
                modifier = Modifier.padding(top = 6.dp)
            )
            Text(
                text = Texts.GAME_OVER_TEXT,
                color = Palette.Muted,
                fontSize = 12.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(top = 4.dp, bottom = 12.dp)
            )
            PanelCard(modifier = Modifier.fillMaxWidth()) {
                StatRow(Texts.WORDS, "${engine.wordsSolved} / ${engine.board.words.size}")
                StatRow(Texts.HINTS_USED, engine.hintsUsed.toString())
                StatRow(Texts.SCORE, engine.score.toString())
            }
            Spacer(Modifier.height(14.dp))
            PrimaryButton(text = Texts.AGAIN, icon = "↻", onClick = onRetry)
            Spacer(Modifier.height(8.dp))
            GhostButton(text = "⌂  ${Texts.TO_MENU}", onClick = onMenu)
        }
    }
}

/** Список всех слов уровня. */
@Composable
fun AllWordsOverlay(
    engine: GameEngine,
    onClose: () -> Unit
) {
    fun pick(word: Word) {
        if (word.solved) return
        engine.selectWord(word.index)
        onClose()
    }

    SheetDialog(onDismiss = onClose) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = Texts.ALL_WORDS,
                    color = Palette.Text,
                    fontSize = 19.sp,
                    fontWeight = FontWeight.Black,
                    modifier = Modifier.weight(1f)
                )
                HudButton(text = "✕", onClick = onClose, size = 38.dp)
            }
            Spacer(Modifier.height(10.dp))

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(400.dp)
                    .verticalScroll(rememberScrollState())
            ) {
                ClueGroup(engine, across = true, onPick = ::pick)
                Spacer(Modifier.height(10.dp))
                ClueGroup(engine, across = false, onPick = ::pick)
            }
        }
    }
}

@Composable
private fun ClueGroup(
    engine: GameEngine,
    across: Boolean,
    onPick: (Word) -> Unit
) {
    val words = engine.board.sortedWords(across)
    if (words.isEmpty()) return
    Text(
        text = if (across) Texts.ACROSS else Texts.DOWN,
        color = Palette.Accent2,
        fontSize = 12.sp,
        fontWeight = FontWeight.Bold,
        modifier = Modifier.padding(bottom = 6.dp)
    )
    words.forEach { word ->
        ClueRow(word = word, text = word.clue, onClick = { onPick(word) })
        Spacer(Modifier.height(6.dp))
    }
}

@Composable
private fun ClueRow(word: Word, text: String, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(if (word.solved) Color(0x1F2FA76D) else Palette.Panel)
            .tapable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = word.number.toString(),
            color = Palette.Muted,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.width(22.dp)
        )
        Text(
            text = if (word.solved) "✓ ${word.text}" else text,
            color = if (word.solved) Palette.Good else Palette.Text,
            fontSize = 13.sp,
            modifier = Modifier.weight(1f)
        )
        Text(
            text = Texts.lettersCount(word.text.length),
            color = Palette.Muted,
            fontSize = 10.sp
        )
    }
}

/** «Как играть». */
@Composable
fun HowToOverlay(onClose: () -> Unit) {
    SheetDialog(onDismiss = onClose) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = Texts.HOW_TO,
                    color = Palette.Text,
                    fontSize = 19.sp,
                    fontWeight = FontWeight.Black,
                    modifier = Modifier.weight(1f)
                )
                HudButton(text = "✕", onClick = onClose, size = 38.dp)
            }
            Spacer(Modifier.height(8.dp))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(360.dp)
                    .verticalScroll(rememberScrollState())
            ) {
                Texts.HOW_TO_STEPS.forEachIndexed { index, step ->
                    Row(modifier = Modifier.padding(bottom = 10.dp)) {
                        Text(
                            text = "${index + 1}.",
                            color = Palette.Accent,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.width(20.dp)
                        )
                        Text(text = step, color = Palette.Text, fontSize = 13.sp)
                    }
                }
                Text(
                    text = Texts.TIPS.first(),
                    color = Palette.Muted,
                    fontSize = 11.sp,
                    modifier = Modifier.padding(top = 6.dp)
                )
            }
            Spacer(Modifier.height(10.dp))
            PrimaryButton(text = Texts.OK, onClick = onClose, height = 48.dp)
        }
    }
}

/** Подтверждение сброса прогресса. */
@Composable
fun ConfirmOverlay(
    onConfirm: () -> Unit,
    onCancel: () -> Unit
) {
    SheetDialog(onDismiss = onCancel) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                text = Texts.RESET_CONFIRM,
                color = Palette.Text,
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center
            )
            Spacer(Modifier.height(16.dp))
            Row(modifier = Modifier.fillMaxWidth()) {
                GhostButton(text = Texts.NO, onClick = onCancel, modifier = Modifier.weight(1f))
                Spacer(Modifier.width(8.dp))
                Box(modifier = Modifier.weight(1f)) {
                    PrimaryButton(text = Texts.YES, onClick = onConfirm, height = 48.dp)
                }
            }
        }
    }
}

/** Строка «подпись — значение» для статистики. */
@Composable
fun StatRow(label: String, value: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 3.dp),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(text = label, color = Palette.Muted, fontSize = 12.sp)
        Text(text = value, color = Palette.Text, fontSize = 12.sp, fontWeight = FontWeight.Bold)
    }
}

/** Заглушка полноэкранного контейнера (используется в Activity). */
@Composable
fun FullScreenBox(content: @Composable () -> Unit) {
    Box(modifier = Modifier.fillMaxSize().background(Palette.backgroundBrush)) { content() }
}
