package ru.slovo.zaslovom.data

import android.content.Context
import android.content.SharedPreferences

/**
 * Прогресс игрока: открытый уровень, звёзды по уровням, очки, звук.
 * Хранится в SharedPreferences (полный аналог localStorage web-версии).
 */
class ProgressStore(context: Context) {

    private val prefs: SharedPreferences =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /** Последний открытый уровень (1..Levels.TOTAL). */
    var level: Int
        get() = prefs.getInt(KEY_LEVEL, 1).coerceIn(1, Levels.TOTAL)
        set(value) {
            prefs.edit().putInt(KEY_LEVEL, value.coerceIn(1, Levels.TOTAL)).apply()
        }

    /** Всего очков. */
    var score: Int
        get() = prefs.getInt(KEY_SCORE, 0)
        set(value) = prefs.edit().putInt(KEY_SCORE, value).apply()

    /** Звук включён. */
    var soundOn: Boolean
        get() = prefs.getBoolean(KEY_SOUND, true)
        set(value) = prefs.edit().putBoolean(KEY_SOUND, value).apply()

    fun stars(level: Int): Int = prefs.getInt(KEY_STARS + level, 0)

    /** Сохраняет лучший результат уровня (звёзды не уменьшаются). */
    fun setStars(level: Int, stars: Int) {
        if (stars > stars(level)) {
            prefs.edit().putInt(KEY_STARS + level, stars).apply()
        }
    }

    val totalStars: Int
        get() {
            var sum = 0
            for (i in 1..Levels.TOTAL) sum += stars(i)
            return sum
        }

    val solvedCount: Int
        get() {
            var n = 0
            for (i in 1..Levels.TOTAL) if (stars(i) > 0) n++
            return n
        }

    /** Открыт ли уровень для игры. */
    fun isUnlocked(level: Int): Boolean = level <= this.level

    /** Вызывается после победы: открывает следующий уровень и копит очки. */
    fun completeLevel(level: Int, stars: Int, points: Int) {
        setStars(level, stars)
        score += points
        if (level + 1 <= Levels.TOTAL && this.level < level + 1) {
            this.level = level + 1
        }
    }

    /** Сбрасывает звёзды и очки; текущий открытый уровень и звук остаются. */
    fun reset() {
        val keepLevel = level
        val keepSound = soundOn
        prefs.edit().clear().apply()
        level = keepLevel
        soundOn = keepSound
        score = 0
    }

    private companion object {
        const val PREFS = "slovo_za_slovom_v1"
        const val KEY_LEVEL = "level"
        const val KEY_SCORE = "score"
        const val KEY_SOUND = "sound"
        const val KEY_STARS = "stars_"
    }
}
