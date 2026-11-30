package ru.slovo.zaslovom.model

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import ru.slovo.zaslovom.data.LevelSpec

/**
 * Клетка кроссворда.
 *
 * Значение ([value]) и признак ошибки ([bad]) — наблюдаемые состояния Compose:
 * когда игрок вводит букву, поле перерисовывается само.
 */
class BoardCell(
    val row: Int,
    val col: Int,
    val letter: Char
) {
    var value: Char? by mutableStateOf(null)
    var given: Boolean = false
    var bad: Boolean by mutableStateOf(false)
    var number: Int = 0
    var acrossWord: Word? = null
    var downWord: Word? = null

    val isEmpty: Boolean get() = value == null
    val isCorrect: Boolean get() = value == letter
}

/** Слово уровня: ответ, определение, место на поле. */
class Word(
    val index: Int,
    val text: String,
    val clue: String,
    val across: Boolean,
    val category: String
) {
    var number: Int = 0
    var solved: Boolean by mutableStateOf(false)
    var bad: Boolean by mutableStateOf(false)
    val cells: MutableList<BoardCell> = ArrayList(text.length)

    fun filled(): Boolean = cells.all { it.value != null }

    fun correct(): Boolean = cells.all { it.value == it.letter }
}

/**
 * Разобранная сетка уровня: слова, клетки, нумерация.
 *
 * Логика нумерации повторяет web-версию: клетки обходятся слева-направо,
 * сверху-вниз, номер получает каждая клетка, с которой начинается слово.
 */
class Board(val spec: LevelSpec) {

    val rows: Int = spec.rows
    val cols: Int = spec.cols
    val time: Int = spec.time
    val theme: List<String> = spec.theme

    val words: List<Word>
    val cells: List<BoardCell>

    private val byPosition: Map<Long, BoardCell>

    init {
        val wordsList = ArrayList<Word>(spec.words.size)
        val cellsList = ArrayList<BoardCell>()
        val map = HashMap<Long, BoardCell>(spec.words.size * 6)

        spec.words.forEachIndexed { index, w ->
            val word = Word(index, w.text, w.clue, w.across, w.category)
            w.text.forEachIndexed { k, ch ->
                val r = w.row + if (w.across) 0 else k
                val c = w.col + if (w.across) k else 0
                val key = key(r, c)
                val cell = map.getOrPut(key) {
                    BoardCell(r, c, ch).also { cellsList.add(it) }
                }
                if (w.across) cell.acrossWord = word else cell.downWord = word
                word.cells.add(cell)
            }
            wordsList.add(word)
        }

        // нумерация
        var number = 0
        cellsList.sortedWith(compareBy({ it.row }, { it.col })).forEach { cell ->
            val a = cell.acrossWord
            val d = cell.downWord
            val startsAcross = a != null && a.cells.first() === cell
            val startsDown = d != null && d.cells.first() === cell
            if (startsAcross || startsDown) {
                number++
                cell.number = number
                if (startsAcross) a?.let { it.number = number }
                if (startsDown) d?.let { it.number = number }
            }
        }

        words = wordsList
        cells = cellsList
        byPosition = map
    }

    fun cellAt(row: Int, col: Int): BoardCell? = byPosition[key(row, col)]

    fun wordOf(cell: BoardCell, across: Boolean): Word? =
        if (across) cell.acrossWord else cell.downWord

    /** Слова по порядку номеров — для списка определений. */
    fun sortedWords(across: Boolean): List<Word> =
        words.filter { it.across == across }.sortedBy { it.number }

    companion object {
        private fun key(r: Int, c: Int): Long = (r.toLong() shl 32) or (c.toLong() and 0xFFFFFFFFL)
    }
}
