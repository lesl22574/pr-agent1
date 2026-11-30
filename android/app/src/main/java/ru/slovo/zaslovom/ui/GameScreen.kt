package ru.slovo.zaslovom.ui

import android.view.HapticFeedbackConstants
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import ru.slovo.zaslovom.data.Texts
import ru.slovo.zaslovom.game.GameEngine

/**
 * Игровой экран: HUD, таймер, поле, панель определения.
 *
 * Экранной клавиатуры здесь нет — ввод идёт с обычной клавиатуры Android.
 * Скрытое поле ввода держит фокус и получает нажатия клавиш.
 */
@Composable
fun GameScreen(
    engine: GameEngine,
    onPause: () -> Unit,
    onAllWords: () -> Unit,
    overlayVisible: Boolean = false
) {
    val word = engine.selectedWord
    val haptic = LocalView.current

    // скрытое поле ввода: клавиатура Android + аппаратные клавиши
    val focusRequester = remember { FocusRequester() }
    val keyboard = rememberKeyboardController()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 8.dp, vertical = 6.dp)
    ) {
        // ---------- верхняя строка ----------
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            HudButton(text = "⏸", onClick = onPause, size = 42.dp)
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 10.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "${Texts.LEVEL} ${engine.level}",
                        color = Palette.Text,
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = engine.board.theme.joinToString(" · ") { Texts.category(it) },
                        color = Palette.Muted,
                        fontSize = 11.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                ProgressBar(
                    fraction = if (engine.board.words.isEmpty()) 0f
                    else engine.wordsSolved.toFloat() / engine.board.words.size,
                    height = 6.dp,
                    modifier = Modifier.padding(top = 4.dp)
                )
            }
            HudButton(
                text = "💡 ${engine.hintsLeft}",
                onClick = {
                    engine.useHint()
                    haptic.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                },
                size = 42.dp,
                tint = if (engine.hintsLeft > 0) Palette.Accent else Palette.Muted
            )
        }

        // ---------- таймер ----------
        Column(modifier = Modifier.padding(top = 8.dp, bottom = 4.dp)) {
            ProgressBar(
                fraction = engine.timeFraction,
                height = 7.dp,
                brush = when {
                    engine.timeFraction <= 0.18f ->
                        androidx.compose.ui.graphics.Brush.horizontalGradient(
                            listOf(Palette.Bad, Color(0xFFFF9AA8))
                        )
                    engine.timeFraction <= 0.4f ->
                        androidx.compose.ui.graphics.Brush.horizontalGradient(
                            listOf(Color(0xFFFFB43A), Palette.Accent)
                        )
                    else -> Palette.accentBrush
                }
            )
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 3.dp),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(text = engine.timeText, color = Palette.Text, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                Text(
                    text = "${engine.wordsSolved} / ${engine.board.words.size} " +
                        Texts.wordsWord(engine.board.words.size),
                    color = Palette.Muted,
                    fontSize = 12.sp
                )
                Text(text = "${engine.score}", color = Palette.Accent, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            }
        }

        // ---------- поле ----------
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(vertical = 4.dp)
        ) {
            BoardView(engine = engine, modifier = Modifier.fillMaxSize())
            engine.flashMessage?.let { message ->
                androidx.compose.material.Surface(
                    modifier = Modifier
                        .align(Alignment.TopCenter)
                        .padding(top = 6.dp),
                    shape = androidx.compose.foundation.shape.RoundedCornerShape(50.dp),
                    color = if (engine.flashIsGood) Palette.Good.copy(alpha = 0.95f)
                        else Palette.Bad.copy(alpha = 0.95f)
                ) {
                    Text(
                        text = message,
                        color = Color.White,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)
                    )
                }
            }
        }

        // ---------- определение ----------
        ClueBar(
            dirText = if (word?.across == true) Texts.ACROSS else Texts.DOWN,
            number = word?.number ?: 0,
            length = word?.text?.length ?: 0,
            clue = when {
                word == null -> Texts.CONTINUE_HINT
                word.solved -> "✓ ${word.text} — ${word.clue}"
                else -> word.clue
            },
            solved = word?.solved == true,
            onPrev = { engine.previousWord() },
            onNext = { engine.nextWord() },
            onSwitchDir = {
                val cell = engine.selectedCell
                if (cell != null) engine.onCellTap(cell)
            },
            onAllWords = onAllWords
        )

        // ---------- невидимый ввод ----------
        KeyboardInput(
            engine = engine,
            paused = overlayVisible,
            focusRequester = focusRequester,
            keyboard = keyboard,
            modifier = Modifier.width(1.dp).padding(top = 2.dp)
        )
    }
}

/** Панель с определением: направление, номер, длина, стрелки, «Все слова». */
@Composable
private fun ClueBar(
    dirText: String,
    number: Int,
    length: Int,
    clue: String,
    solved: Boolean,
    onPrev: () -> Unit,
    onNext: () -> Unit,
    onSwitchDir: () -> Unit,
    onAllWords: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 2.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        HudButton(text = "‹", onClick = onPrev, size = 44.dp)
        Spacer(Modifier.width(6.dp))
        Box(modifier = Modifier.weight(1f)) {
            PanelCard(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = dirText,
                            color = if (solved) Palette.Good else Palette.Accent2,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = "#$number",
                            color = Palette.Muted,
                            fontSize = 11.sp
                        )
                    }
                    Text(
                        text = if (length > 0) Texts.lettersCount(length) else "",
                        color = Palette.Muted,
                        fontSize = 11.sp
                    )
                }
                Text(
                    text = clue,
                    color = Palette.Text,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Medium,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.padding(top = 4.dp)
                )
            }
            // нажатие на определение меняет направление слова
            Box(
                modifier = Modifier
                    .matchParentSize()
                    .clickable(onClick = onSwitchDir)
            )
        }
        Spacer(Modifier.width(6.dp))
        HudButton(text = "›", onClick = onNext, size = 44.dp)
        Spacer(Modifier.width(6.dp))
        HudButton(text = "≡", onClick = onAllWords, size = 44.dp)
    }
}
