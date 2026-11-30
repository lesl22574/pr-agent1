package ru.slovo.zaslovom.audio

import android.content.Context
import android.media.AudioAttributes
import android.media.SoundPool
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/**
 * Звук и вибрация.
 *
 * Web-версия синтезировала звуки на WebAudio. В Android свой генератор
 * не нужен: все короткие эффекты заранее собираются как WAV-файлы во
 * внутренней папке приложения и проигрываются через SoundPool —
 * без ресурсов в APK и без задержек.
 */
class Sfx(context: Context) {

    private val appContext = context.applicationContext

    private val pool: SoundPool = SoundPool.Builder()
        .setMaxStreams(6)
        .setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_GAME)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()
        )
        .build()

    private val ids = HashMap<String, Int>()

    @Volatile
    var muted: Boolean = false

    private val vibrator: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        (appContext.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
    } else {
        @Suppress("DEPRECATION")
        appContext.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }

    init {
        // звуки собираются в фоне, чтобы не тормозить запуск
        Thread(Runnable { prepareSounds() }, "sfx-prepare").start()
    }

    /** Короткий сигнал: набор частот и длительностей. */
    private fun tone(vararg segments: Pair<Double, Double>): FloatArray =
        ToneSynth.render(segments.toList())

    private fun prepareSounds() {
        val sounds = mapOf(
            "tap" to tone(520.0 to 0.06, 660.0 to 0.03),
            "type" to tone(660.0 to 0.05, 880.0 to 0.03),
            "erase" to tone(380.0 to 0.05, 240.0 to 0.05),
            "correct" to tone(660.0 to 0.12, 880.0 to 0.12, 1320.0 to 0.18),
            "error" to tone(200.0 to 0.12, 140.0 to 0.16),
            "reveal" to tone(880.0 to 0.08, 1500.0 to 0.12),
            "star0" to tone(700.0 to 0.14),
            "star1" to tone(920.0 to 0.14),
            "star2" to tone(1140.0 to 0.14),
            "win" to tone(523.0 to 0.12, 659.0 to 0.12, 784.0 to 0.12, 1046.0 to 0.24),
            "lose" to tone(440.0 to 0.12, 370.0 to 0.12, 294.0 to 0.12, 220.0 to 0.2),
            "tick" to tone(1000.0 to 0.04),
            "unlock" to tone(400.0 to 0.1, 800.0 to 0.1, 1200.0 to 0.12)
        )

        for ((name, samples) in sounds) {
            val path = ToneSynth.writeWav(appContext.cacheDir, "sfx_$name.wav", samples)
            if (path != null) {
                synchronized(ids) { ids[name] = pool.load(path, 1) }
            }
        }
    }

    /** Проигрывает эффект по имени; молча игнорирует ошибки. */
    fun play(name: String, volume: Float = 1f) {
        if (muted) return
        val id = synchronized(ids) { ids[name] } ?: return
        val vol = (0.55f * volume).coerceIn(0f, 1f)
        try {
            pool.play(id, vol, vol, 1, 0, 1f)
        } catch (e: IllegalStateException) {
            // пул уже освобождён — просто молчим
        }
    }

    /** Вибрация на мобильных (аналог navigator.vibrate). */
    fun vibrate(ms: Long) {
        if (muted) return
        val v = vibrator ?: return
        if (!v.hasVibrator()) return
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                v.vibrate(ms)
            }
        } catch (e: Exception) {
            // на устройстве без вибрации просто молчим
        }
    }

    fun release() {
        try {
            pool.release()
        } catch (e: IllegalStateException) {
            // повторное освобождение безопасно игнорировать
        }
    }
}
