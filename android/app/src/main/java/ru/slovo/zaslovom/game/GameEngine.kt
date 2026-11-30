package ru.slovo.zaslovom.game

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import ru.slovo.zaslovom.audio.Sfx
import ru.slovo.zaslovom.data.GameConfig
import ru.slovo.zaslovom.data.LevelSpec
import ru.slovo.zaslovom.data.Levels
import ru.slovo.zaslovom.data.ProgressStore
import ru.slovo.zaslovom.data.Texts
import ru.slovo.zaslovom.model.Board
import ru.slovo.zaslovom.model.BoardCell
import ru.slovo.zaslovom.model.Word

/** Итог уровня для экрана победы. */
data class LevelResult(
    val level: Int,
    val stars: Int,
    val score: Int,
    val wordsSolved: Int,
    val wordsTotal: Int,
    val timeSpent: Int,
    val hintsUsed: Int,
    val bestStarsBefore: Int,
    val isLastLevel: Boolean
)

/**
 * Игровая логика уровня: выбор слова, ввод букв с клавиатуры Android,
 * автопроверка, подсказки, таймер, звёзды.
 *
 * Это прямой перенос функций из game/js/game.js.
 */
class GameEngine(
    private val scope: CoroutineScope,
    private val progress: ProgressStore,
    private val sfx: Sfx
) {

    var level: Int by mutableStateOf(1)
        private set

    var board: Board by mutableStateOf(Board(Levels.all.first()))
        private set

    /** Индекс выбранного слова. */
    var selectedWordIndex: Int by mutableStateOf(0)
        private set

    /** Позиция курсора внутри выбранного слова. */
    var cursorIndex: Int by mutableStateOf(0)
        private set

    var timeLeftSeconds: Int by mutableStateOf(0)
        private set

    var timeTotalSeconds: Int by mutableStateOf(0)
        private set

    var hintsLeft: Int by mutableStateOf(GameConfig.HINTS_PER_LEVEL)
        private set

    var hintsUsed: Int by mutableStateOf(0)
        private set

    var score: Int by mutableStateOf(0)
        private set

    var wordsSolved: Int by mutableStateOf(0)
        private set

    var running: Boolean by mutableStateOf(false)
        private set

    /** Уровень пройден — показываем экран победы. */
    var finished: Boolean by mutableStateOf(false)
        private set

    /** Время вышло — показываем «Время вышло». */
    var failed: Boolean by mutableStateOf(false)
        private set

    /** Результат для экрана победы. */
    var result: LevelResult? by mutableStateOf(null)
        private set

    /** Короткое сообщение поверх поля («Не подходит», «Отлично!»). */
    var flashMessage: String? by mutableStateOf(null)
        private set

    var flashIsGood: Boolean by mutableStateOf(false)
        private set

    val selectedWord: Word?
        get() = board.words.getOrNull(selectedWordIndex)

    val selectedCell: BoardCell?
        get() = selectedWord?.cells?.getOrNull(cursorIndex)

    val timeText: String get() = formatTime(timeLeftSeconds)

    val timeFraction: Float
        get() = if (timeTotalSeconds <= 0) 0f else timeLeftSeconds.toFloat() / timeTotalSeconds

    private var timerJob: Job? = null
    private var autoHopJob: Job? = null

    // ---------------------------------------------------------
    //  Запуск уровня
    // ---------------------------------------------------------
    fun startLevel(number: Int) {
        cancelJobs()
        val spec: LevelSpec = Levels.get(number) ?: return
        level = number
        board = Board(spec)
        timeTotalSeconds = spec.time
        timeLeftSeconds = spec.time
        hintsLeft = GameConfig.HINTS_PER_LEVEL
        hintsUsed = 0
        score = 0
        wordsSolved = 0
        finished = false
        failed = false
        result = null
        running = true

        // Первое слово — самое короткое: с него проще начать.
        var first = 0
        var bestLen = Int.MAX_VALUE
        board.words.forEach { w ->
            if (w.text.length < bestLen) {
                bestLen = w.text.length
                first = w.index
            }
        }
        selectWord(first)
        startTimer()
        sfx.play("tap")
    }

    /** Загружает уровень в фоне, но НЕ запускает игру и таймер. */
    fun prepareLevel(number: Int) {
        cancelJobs()
        val spec: LevelSpec = Levels.get(number) ?: return
        level = number
        board = Board(spec)
        timeTotalSeconds = spec.time
        timeLeftSeconds = spec.time
        hintsLeft = GameConfig.HINTS_PER_LEVEL
        hintsUsed = 0
        score = 0
        wordsSolved = 0
        finished = false
        failed = false
        result = null
        running = false
        var first = 0
        var bestLen = Int.MAX_VALUE
        board.words.forEach { w ->
            if (w.text.length < bestLen) {
                bestLen = w.text.length
                first = w.index
            }
        }
        selectWord(first)
    }

    /** Запускает игру на заранее подготовленном уровне. */
    fun launchPrepared() {
        if (board.words.isEmpty()) return
        cancelJobs()
        finished = false
        failed = false
        result = null
        timeLeftSeconds = timeTotalSeconds
        hintsLeft = GameConfig.HINTS_PER_LEVEL
        hintsUsed = 0
        score = 0
        wordsSolved = 0
        board.words.forEach { it.solved = false; it.bad = false }
        board.cells.forEach { it.value = null; it.given = false; it.bad = false }
        running = true
        startTimer()
    }

    fun restart() = startLevel(level)

    // ---------------------------------------------------------
    //  Выбор слова и клетки
    // ---------------------------------------------------------
    fun selectWord(index: Int, cursor: Int? = null) {
        val word = board.words.getOrNull(index) ?: return
        selectedWordIndex = index
        cursorIndex = cursor ?: firstUnsolvedCell(word)
    }

    private fun firstUnsolvedCell(word: Word): Int {
        val k = word.cells.indexOfFirst { it.value != it.letter }
        return if (k < 0) 0 else k
    }

    /**
     * Нажатие на клетку. Повторное нажатие на ту же клетку меняет
     * направление слова (как в web-версии).
     */
    fun onCellTap(cell: BoardCell) {
        if (!running || finished) return
        val sameCell = selectedCell === cell
        var across = selectedWord?.across ?: true
        if (sameCell) across = !across

        var word = board.wordOf(cell, across)
        if (word == null) word = cell.acrossWord ?: cell.downWord
        if (word == null) return

        selectWord(word.index, word.cells.indexOf(cell))
        sfx.play("tap")
        sfx.vibrate(8)
    }

    // ---------------------------------------------------------
    //  Ввод с клавиатуры Android
    // ---------------------------------------------------------
    /** Буква с клавиатуры: встаёт в текущую клетку, курсор идёт дальше. */
    fun typeLetter(raw: Char) {
        if (!running || finished || failed) return
        val letter = normalizeLetter(raw) ?: return
        // ввод начинается с выбранной клетки
        val word = selectedWord ?: return
        val cell = selectedCell ?: return

        // В решённом слове или в «подаренной» клетке просто идём дальше.
        if (word.solved || cell.given) {
            moveCursor(1)
            return
        }

        cell.value = letter
        cell.bad = false
        clearBadFlags(cell)
        sfx.play("type")
        checkWordsAt(cell)
        val current = selectedWord
        if (current != null && !current.solved) advanceCursor(current)
    }

    /** Backspace: стереть букву в текущей клетке. */
    fun backspace() {
        if (!running || finished || failed) return
        val word = selectedWord ?: return
        val cell = selectedCell ?: return

        if (word.solved || cell.given) {
            moveCursor(-1)
            return
        }

        if (cell.value != null) {
            cell.value = null
            cell.bad = false
            clearBadFlags(cell)
            sfx.play("erase")
        } else {
            // клетка пустая — стираем предыдущую
            moveCursor(-1, stayInWord = true)
            val prev = selectedCell
            val prevWord = selectedWord
            if (prev != null && prevWord != null && !prevWord.solved &&
                !prev.given && prev.value != null
            ) {
                prev.value = null
                prev.bad = false
                clearBadFlags(prev)
                sfx.play("erase")
            }
        }
    }

    /** «↔» — следующее нерешённое слово. */
    fun nextWord() {
        if (!running) return
        val next = nextWordIndex(selectedWordIndex, 1)
        if (next != selectedWordIndex) {
            selectWord(next)
            sfx.play("tap")
        } else {
            sfx.play("error")
        }
    }

    fun previousWord() {
        if (!running) return
        val prev = nextWordIndex(selectedWordIndex, -1)
        if (prev != selectedWordIndex) {
            selectWord(prev)
            sfx.play("tap")
        } else {
            sfx.play("error")
        }
    }

    private fun nextWordIndex(from: Int, direction: Int): Int {
        val words = board.words
        if (words.isEmpty()) return from
        for (k in 1..words.size) {
            val i = ((from + direction * k) % words.size + words.size) % words.size
            if (!words[i].solved) return i
        }
        return from
    }

    // ---------------------------------------------------------
    //  Проверка слов
    // ---------------------------------------------------------
    private fun normalizeLetter(raw: Char): Char? = when (raw) {
        in 'А'..'Я', 'Ё' -> if (raw == 'Ё') 'Е' else raw
        in 'а'..'я', 'ё' -> {
            val up = raw.uppercaseChar()
            if (up == 'Ё') 'Е' else up
        }
        else -> null
    }

    private fun clearBadFlags(cell: BoardCell) {
        listOfNotNull(cell.acrossWord, cell.downWord).forEach { word ->
            if (word.bad) {
                word.bad = false
                word.cells.forEach { it.bad = false }
            }
        }
    }

    private fun checkWordsAt(cell: BoardCell) {
        listOfNotNull(cell.acrossWord, cell.downWord).forEach { word ->
            if (word.solved) return@forEach
            if (!word.filled()) return@forEach
            if (word.correct()) {
                solveWord(word)
            } else {
                word.bad = true
                word.cells.forEach { if (!it.given && it.value != null) it.bad = true }
                sfx.play("error")
                if (GameConfig.VIBRATE) sfx.vibrate(60)
                showFlash(Texts.WRONG_WORD, false)
            }
        }
    }

    private var toastJob: Job? = null

    private fun showFlash(text: String, good: Boolean, millis: Long = 1200) {
        flashMessage = text
        flashIsGood = good
        toastJob?.cancel()
        toastJob = scope.launch {
            delay(millis)
            if (flashMessage == text) flashMessage = null
        }
    }

    private fun solveWord(word: Word) {
        word.solved = true
        word.bad = false
        word.cells.forEach { it.bad = false }
        wordsSolved += 1
        score += word.text.length * GameConfig.SCORE_PER_LETTER
        timeLeftSeconds = (timeLeftSeconds + GameConfig.TIME_BONUS_PER_WORD).coerceAtMost(timeTotalSeconds)
        sfx.play("correct")
        if (GameConfig.VIBRATE) sfx.vibrate(25)
        if (word.text.length >= 7) showFlash("${word.text}! ${Texts.GREAT}", true, 1300)

        if (wordsSolved < board.words.size) {
            // через мгновение переходим к следующему нерешённому слову
            autoHopJob?.cancel()
            autoHopJob = scope.launch {
                delay(700)
                if (!running || finished) return@launch
                val current = selectedWord
                if (current != null && current.solved) {
                    val next = nextWordIndex(selectedWordIndex, 1)
                    if (next != selectedWordIndex) selectWord(next)
                }
            }
        } else {
            completeLevel()
        }
    }

    // ---------------------------------------------------------
    //  Курсор
    // ---------------------------------------------------------
    private fun advanceCursor(word: Word) {
        for (k in cursorIndex + 1 until word.cells.size) {
            if (word.cells[k].value != word.cells[k].letter) {
                cursorIndex = k
                return
            }
        }
        cursorIndex = word.cells.size - 1
    }

    private fun moveCursor(step: Int, stayInWord: Boolean = false) {
        val word = selectedWord ?: return
        var index = cursorIndex + step
        if (index < 0) index = 0
        if (index >= word.cells.size) {
            if (stayInWord) {
                index = word.cells.size - 1
            } else {
                val next = nextWordIndex(selectedWordIndex, 1)
                if (next != word.index) {
                    selectWord(next)
                    return
                }
                index = word.cells.size - 1
            }
        }
        cursorIndex = index
    }

    // ---------------------------------------------------------
    //  Подсказка
    // ---------------------------------------------------------
    fun useHint() {
        if (!running || finished || failed) return
        if (hintsLeft <= 0) {
            showFlash(Texts.NO_HINTS, false, 1400)
            sfx.play("error")
            return
        }

        var word = selectedWord
        if (word == null || word.solved) {
            val index = nextWordIndex(selectedWordIndex, 1)
            selectWord(index)
            word = board.words[index]
        }

        val targets = word.cells.filter { it.value != it.letter }
        val target = targets.randomOrNull() ?: return
        target.value = target.letter
        target.given = true
        target.bad = false

        hintsLeft -= 1
        hintsUsed += 1
        sfx.play("reveal")
        checkWordsAt(target)
    }

    // ---------------------------------------------------------
    //  Таймер
    // ---------------------------------------------------------
    private fun startTimer() {
        timerJob?.cancel()
        timerJob = scope.launch {
            var lastTick = System.currentTimeMillis()
            while (true) {
                delay(250)
                val now = System.currentTimeMillis()
                if (!running || finished || failed) {
                    lastTick = now
                    continue
                }
                if (now - lastTick >= 1000) {
                    lastTick = now
                    timeLeftSeconds = (timeLeftSeconds - 1).coerceAtLeast(0)
                    if (timeLeftSeconds <= 10 && timeLeftSeconds > 0) sfx.play("tick")
                    if (timeLeftSeconds <= 0) {
                        failLevel()
                        return@launch
                    }
                }
            }
        }
    }

    fun pause() {
        running = false
    }

    fun resume() {
        if (!finished && !failed) running = true
    }

    private fun cancelJobs() {
        timerJob?.cancel()
        timerJob = null
        autoHopJob?.cancel()
        autoHopJob = null
        toastJob?.cancel()
        toastJob = null
    }

    // ---------------------------------------------------------
    //  Финал уровня
    // ---------------------------------------------------------
    private fun completeLevel() {
        if (finished) return
        finished = true
        running = false
        timerJob?.cancel()

        val stars = when {
            hintsUsed == 0 -> 3
            hintsUsed <= 2 -> 2
            else -> 1
        }
        val bestBefore = progress.stars(level)
        val bonus = timeLeftSeconds.coerceAtLeast(0)
        score += bonus * GameConfig.SCORE_PER_SECOND

        result = LevelResult(
            level = level,
            stars = stars,
            score = score,
            wordsSolved = wordsSolved,
            wordsTotal = board.words.size,
            timeSpent = (timeTotalSeconds - timeLeftSeconds).coerceAtLeast(0),
            hintsUsed = hintsUsed,
            bestStarsBefore = bestBefore,
            isLastLevel = level >= Levels.TOTAL
        )

        progress.completeLevel(level, stars, score)
        sfx.play("win")
    }

    private fun failLevel() {
        if (failed || finished) return
        failed = true
        running = false
        timerJob?.cancel()
        sfx.play("lose")
    }

    fun dispose() {
        cancelJobs()
    }

    companion object {
        fun formatTime(seconds: Int): String {
            val s = seconds.coerceAtLeast(0)
            val m = s / 60
            val rest = s % 60
            return "$m:${if (rest < 10) "0$rest" else rest}"
        }
    }
}
