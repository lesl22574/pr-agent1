package ru.slovo.zaslovom.ads

import android.app.Activity
import android.os.Handler
import android.os.Looper
import android.util.Log
import com.yandex.mobile.ads.common.AdRequest
import com.yandex.mobile.ads.common.AdRequestError
import com.yandex.mobile.ads.common.ImpressionData
import com.yandex.mobile.ads.interstitial.InterstitialAd
import com.yandex.mobile.ads.interstitial.InterstitialAdEventListener
import ru.slovo.zaslovom.data.GameConfig

/**
 * Межстраничная реклама Yandex Mobile Ads (SDK 5.5.0).
 *
 * Поведение как в web-версии: ролик показывается перед переходом на
 * следующий уровень, не чаще, чем раз в минуту и не после первого
 * уровня. Если ролика нет или он не загрузился — игра идёт дальше.
 */
class AdsManager(private val activity: Activity) {

    private var interstitialAd: InterstitialAd? = null
    private var loading = false
    private var adUnitId: String? = null
    private var lastShownAt: Long = 0L
    private var afterClose: (() -> Unit)? = null
    private var continueOnce = false

    private val handler = Handler(Looper.getMainLooper())
    private var showTimeout: Runnable? = null

    /** Начинает фоновую загрузку ролика. Повторный вызов безопасен. */
    fun preload(unitId: String) {
        this.adUnitId = unitId
        if (unitId.isBlank() || interstitialAd != null || loading) return
        loading = true

        val ad = InterstitialAd(activity)
        ad.setAdUnitId(unitId)
        ad.setInterstitialAdEventListener(object : InterstitialAdEventListener {

            override fun onAdLoaded() {
                loading = false
                Log.d(TAG, "ролик загружен")
            }

            override fun onAdFailedToLoad(error: AdRequestError) {
                loading = false
                interstitialAd = null
                Log.d(TAG, "ролик не загрузился: ${error.code} ${error.description}")
            }

            override fun onAdShown() {
                Log.d(TAG, "ролик показан")
            }

            override fun onAdDismissed() {
                interstitialAd?.destroy()
                interstitialAd = null
                finish()
                reload()
            }

            override fun onAdClicked() = Unit

            override fun onLeftApplication() = Unit

            override fun onReturnedToApplication() = Unit

            override fun onImpression(data: ImpressionData?) = Unit
        })
        interstitialAd = ad
        ad.loadAd(AdRequest.Builder().build())
    }

    /**
     * Показывает ролик и вызывает [onDone] после его закрытия.
     * Если показывать нечего — [onDone] вызывается сразу.
     */
    fun showThenContinue(onDone: () -> Unit) {
        val ad = interstitialAd
        val now = System.currentTimeMillis()
        val tooEarly = now - lastShownAt < GameConfig.AD_MIN_INTERVAL_MS

        if (ad == null || tooEarly) {
            onDone()
            reload()
            return
        }

        // повторный вызов не должен запускать переход на следующий уровень дважды
        if (continueOnce) return
        continueOnce = true
        afterClose = onDone
        lastShownAt = now
        ad.setInterstitialAdEventListener(ShowListener())
        ad.show()

        // если ролик не открылся и не закрылся за 6 секунд —
        // считаем показ неудачным и продолжаем игру
        val timeout = Runnable {
            Log.d(TAG, "ролик не открылся, продолжаем без рекламы")
            finish()
            ad.destroy()
            interstitialAd = null
            reload()
        }
        showTimeout = timeout
        handler.postDelayed(timeout, 6_000L)
    }

    /** Слушатель показанного ролика: продолжаем игру после закрытия. */
    private inner class ShowListener : InterstitialAdEventListener {
        override fun onAdLoaded() = Unit
        override fun onAdFailedToLoad(error: AdRequestError) = Unit
        override fun onAdClicked() = Unit
        override fun onLeftApplication() = Unit
        override fun onReturnedToApplication() = Unit
        override fun onImpression(data: ImpressionData?) = Unit

        override fun onAdShown() {
            // ролик пошёл — таймер-предохранитель больше не нужен
            cancelShowTimeout()
        }

        override fun onAdDismissed() {
            cancelShowTimeout()
            interstitialAd?.destroy()
            interstitialAd = null
            finish()
            reload()
        }
    }

    private fun cancelShowTimeout() {
        showTimeout?.let { handler.removeCallbacks(it) }
        showTimeout = null
    }

    private fun finish() {
        continueOnce = false
        val callback = afterClose
        afterClose = null
        callback?.invoke()
    }

    private fun reload() {
        val unitId = adUnitId ?: return
        preload(unitId)
    }

    fun destroy() {
        cancelShowTimeout()
        interstitialAd?.destroy()
        interstitialAd = null
        afterClose = null
        continueOnce = false
    }

    private companion object {
        const val TAG = "SlovoAds"
    }
}
