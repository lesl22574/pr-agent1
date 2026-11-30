package ru.slovo.zaslovom.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import ru.slovo.zaslovom.game.GameEngine
import ru.slovo.zaslovom.model.BoardCell
import ru.slovo.zaslovom.model.Word
import kotlin.math.floor

/**
 * Игровое поле кроссворда.
 *
 * Сетка рисуется вручную (как в web-версии): клетки позиционируются по
 * координатам, пустые места остаются прозрачными. Размер клетки
 * подбирается под доступную ширину и высоту.
 */
@Composable
fun BoardView(
    engine: GameEngine,
    modifier: Modifier = Modifier
) {
    val board = engine.board
    val selectedWord = engine.selectedWord
    val selectedCell = engine.selectedCell

    BoxWithConstraints(modifier = modifier) {
        // размеры поля считаем в dp — так одинаково на любом экране
        val density = LocalDensity.current
        val gap = 2.dp
        val cols = board.cols
        val rows = board.rows

        val availW = with(density) { constraints.maxWidth.toDp() }
        val availH = with(density) { constraints.maxHeight.toDp() }

        val cellSide = minOf(
            (availW - gap * (cols - 1)) / cols,
            (availH - gap * (rows - 1)) / rows
        ).coerceIn(14.dp, 56.dp)
        val step = cellSide + gap

        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Box(
                modifier = Modifier
                    .size(step * cols - gap, step * rows - gap)
                    .pointerInput(step, board.rows, board.cols) {
                        detectTapGestures { offset ->
                            val stepPx = step.toPx()
                            val col = floor(offset.x / stepPx).toInt()
                            val row = floor(offset.y / stepPx).toInt()
                            val cell = board.cellAt(row, col)
                            if (cell != null) engine.onCellTap(cell)
                        }
                    }
            ) {
                board.cells.forEach { cell ->
                    androidx.compose.runtime.key(cell) {
                        CellView(
                            cell = cell,
                            step = step,
                            cellSide = cellSide,
                            state = cellState(cell, selectedWord, selectedCell)
                        )
                    }
                }
            }
        }
    }
}

/** Визуальное состояние клетки (совпадает с CSS-классами web-версии). */
private enum class CellState { Tile, Word, Cross, Cursor, Done, Bad }

private fun cellState(cell: BoardCell, word: Word?, cursor: BoardCell?): CellState {
    if (cursor === cell) return CellState.Cursor
    if (word != null && word.bad && word.cells.contains(cell)) return CellState.Bad
    if (word != null && word.cells.contains(cell) && !word.solved) return CellState.Word
    if (cell.bad) return CellState.Bad
    val a = cell.acrossWord
    val d = cell.downWord
    if ((a != null && a.solved) || (d != null && d.solved)) return CellState.Done
    if (word != null && word.solved && word.cells.contains(cell)) return CellState.Done
    if (word != null && (cell.acrossWord === word || cell.downWord === word)) return CellState.Cross
    return CellState.Tile
}

@Composable
private fun CellView(
    cell: BoardCell,
    step: androidx.compose.ui.unit.Dp,
    cellSide: androidx.compose.ui.unit.Dp,
    state: CellState
) {
    val brush: Brush = when (state) {
        CellState.Cursor -> Palette.cursorBrush
        CellState.Word -> Palette.cellHiBrush
        CellState.Cross -> Palette.cellCrossBrush
        CellState.Done -> Palette.cellOkBrush
        CellState.Bad -> Palette.cellBadBrush
        CellState.Tile -> Palette.cellBrush
    }
    val textColor = when (state) {
        CellState.Cursor -> Palette.CursorText
        CellState.Done -> Color(0xFFEAFFF4)
        CellState.Bad -> Color(0xFFFFE3E8)
        else -> Palette.Text
    }
    val cursorBorder = state == CellState.Cursor

    // лёгкая анимация «пружинки» при смене состояния клетки
    val scale = remember { Animatable(1f) }
    LaunchedEffect(state) {
        scale.snapTo(1f)
        scale.animateTo(1.06f, tween(90))
        scale.animateTo(1f, tween(120))
    }

    val radius = RoundedCornerShape((cellSide.value * 0.18f).dp)

    Box(
        modifier = Modifier
            .offset(x = step * cell.col, y = step * cell.row)
            .size(cellSide)
            .scale(scale.value)
            .clip(radius)
            .background(brush)
            .then(
                if (cursorBorder) Modifier.border(2.dp, Color(0xAAFFD66E), radius) else Modifier
            ),
        contentAlignment = Alignment.Center
    ) {
        if (cell.number > 0) {
            Text(
                text = cell.number.toString(),
                color = if (state == CellState.Cursor) Color(0x8C281900) else Color(0x73FFFFFF),
                fontSize = (cellSide.value * 0.28f).sp,
                fontWeight = FontWeight.Bold,
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .padding(start = (cellSide.value * 0.1f).dp, top = (cellSide.value * 0.04f).dp)
            )
        }
        Text(
            text = cell.value?.toString() ?: "",
            color = if (cell.given && state != CellState.Cursor) Palette.Accent else textColor,
            fontSize = (cellSide.value * 0.56f).sp,
            fontWeight = FontWeight.Black,
            textAlign = TextAlign.Center
        )
    }
}
