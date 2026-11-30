package ru.slovo.zaslovom.audio

import java.io.File
import java.io.FileOutputStream
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.min
import kotlin.math.sin

/**
 * Мини-синтезатор: собирает короткие WAV-файлы (те же нотки, что в
 * web-версии на WebAudio). Файлы пишутся в кеш приложения один раз.
 */
object ToneSynth {

    private const val SAMPLE_RATE = 44100

    /**
     * Рендерит последовательность нот.
     * @param segments пары «частота (Гц) — длительность (с)»
     */
    fun render(segments: List<Pair<Double, Double>>): FloatArray {
        val total = segments.sumOf { (it.second * SAMPLE_RATE).toInt() } + SAMPLE_RATE / 20
        val out = FloatArray(total)
        var offset = 0
        segments.forEach { (freq, dur) ->
            val n = (dur * SAMPLE_RATE).toInt()
            for (i in 0 until n) {
                val t = i.toDouble() / SAMPLE_RATE
                val env = envelope(i, n)
                out[offset + i] += (sin(2.0 * PI * freq * t) * env).toFloat()
            }
            offset += n
        }
        // мягкое ограничение амплитуды
        for (i in out.indices) out[i] = (out[i] * 0.33f).coerceIn(-1f, 1f)
        return out
    }

    /** Быстрая атака + экспоненциальное затухание, без щелчков. */
    private fun envelope(i: Int, n: Int): Double {
        val attack = (SAMPLE_RATE * 0.006).toInt().coerceAtLeast(1)
        val a = min(1.0, i.toDouble() / attack)
        val d = exp(-3.2 * i.toDouble() / n)
        return a * d
    }

    /** Пишет моно-WAV 16 бит и возвращает путь (или null при ошибке). */
    fun writeWav(dir: File, name: String, samples: FloatArray): String? {
        return try {
            if (!dir.exists()) dir.mkdirs()
            val file = File(dir, name)
            FileOutputStream(file).use { fos ->
                val dataLen = samples.size * 2
                val header = ByteArray(44)
                fun putAscii(offset: Int, text: String) {
                    text.forEachIndexed { i, ch -> header[offset + i] = ch.code.toByte() }
                }
                fun putInt(offset: Int, value: Int) {
                    header[offset] = (value and 0xFF).toByte()
                    header[offset + 1] = ((value shr 8) and 0xFF).toByte()
                    header[offset + 2] = ((value shr 16) and 0xFF).toByte()
                    header[offset + 3] = ((value shr 24) and 0xFF).toByte()
                }
                fun putShort(offset: Int, value: Int) {
                    header[offset] = (value and 0xFF).toByte()
                    header[offset + 1] = ((value shr 8) and 0xFF).toByte()
                }

                putAscii(0, "RIFF")
                putInt(4, 36 + dataLen)
                putAscii(8, "WAVE")
                putAscii(12, "fmt ")
                putInt(16, 16)
                putShort(20, 1)              // PCM
                putShort(22, 1)              // mono
                putInt(24, SAMPLE_RATE)
                putInt(28, SAMPLE_RATE * 2)  // byte rate
                putShort(32, 2)              // block align
                putShort(34, 16)             // bits per sample
                putAscii(36, "data")
                putInt(40, dataLen)

                fos.write(header)
                val buf = ByteArray(dataLen)
                samples.forEachIndexed { i, s ->
                    val v = (s * 32767f).toInt().coerceIn(-32768, 32767)
                    buf[i * 2] = (v and 0xFF).toByte()
                    buf[i * 2 + 1] = ((v shr 8) and 0xFF).toByte()
                }
                fos.write(buf)
            }
            file.absolutePath
        } catch (e: Exception) {
            null
        }
    }
}
