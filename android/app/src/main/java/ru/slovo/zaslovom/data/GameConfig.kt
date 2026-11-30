package ru.slovo.zaslovom.data

/**
 * Настройки игры — те же, что в web-версии (game/js/config.js).
 */
object GameConfig {
    /** Подсказок на уровень. */
    const val HINTS_PER_LEVEL = 3

    /** +секунд за каждое угаданное слово. */
    const val TIME_BONUS_PER_WORD = 2

    /** Очков за букву угаданного слова (10 очков за клетку). */
    const val SCORE_PER_LETTER = 10

    /** Множитель бонуса за оставшееся время. */
    const val SCORE_PER_SECOND = 2

    /** С какого уровня показывать межстраничную рекламу (после 1-го — нет). */
    const val AD_FIRST_LEVEL_SKIP = 1

    /** Минимальная пауза между роликами, мс. */
    const val AD_MIN_INTERVAL_MS = 60_000L

    /** Вибрация при верном/неверном слове. */
    const val VIBRATE = true
}
