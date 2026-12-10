package com.mathcross.game

import android.app.Activity
import com.yandex.mobile.ads.common.AdRequest
import com.yandex.mobile.ads.common.AdRequestError
import com.yandex.mobile.ads.common.ImpressionData
import com.yandex.mobile.ads.interstitial.InterstitialAd
import com.yandex.mobile.ads.interstitial.InterstitialAdEventListener

/** SDK 5.x API. Never wait for an ad when moving to another level. */
class GameAds(private val activity: Activity) {
    private var ready = false
    private var continuation: (() -> Unit)? = null
    var showing = false
        private set
    private val interstitial = InterstitialAd(activity)
    init {
        interstitial.setAdUnitId(BuildConfig.INTERSTITIAL_AD_UNIT_ID)
        interstitial.setInterstitialAdEventListener(object : InterstitialAdEventListener {
            override fun onAdLoaded() { ready = true }
            override fun onAdFailedToLoad(error: AdRequestError) { ready = false }
            override fun onAdShown() { showing = true }
            override fun onAdDismissed() {
                showing = false
                finishTransition()
                preload()
            }
            override fun onAdClicked() {}
            override fun onLeftApplication() {}
            override fun onReturnedToApplication() {}
            override fun onImpression(data: ImpressionData?) {}
        })
        preload()
    }
    private fun preload() { interstitial.loadAd(AdRequest.Builder().build()) }
    fun betweenLevels(next: () -> Unit) {
        if (continuation != null || showing) return
        if (!ready || activity.isFinishing || activity.isDestroyed) {
            next()
            if (!activity.isFinishing && !activity.isDestroyed) preload()
            return
        }
        ready = false
        continuation = next
        showing = true
        try { interstitial.show() } catch (_: RuntimeException) {
            showing = false
            finishTransition()
            preload()
        }
    }
    private fun finishTransition() {
        val action = continuation
        continuation = null
        if (!activity.isFinishing && !activity.isDestroyed) action?.invoke()
    }
    fun destroy() {
        continuation = null
        interstitial.setInterstitialAdEventListener(null)
        interstitial.destroy()
    }
}
