package ru.slovo.zaslovom.ads

import android.content.Context
import android.view.View
import android.widget.FrameLayout
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import com.yandex.mobile.ads.banner.AdSize
import com.yandex.mobile.ads.banner.BannerAdEventListener
import com.yandex.mobile.ads.banner.BannerAdView
import com.yandex.mobile.ads.common.AdRequest
import com.yandex.mobile.ads.common.AdRequestError
import com.yandex.mobile.ads.common.ImpressionData
import kotlin.math.roundToInt

/**
 * Приклеенный баннер Yandex Mobile Ads внизу экрана.
 *
 * Пока баннер грузится или если он не загрузился, высота равна нулю —
 * интерфейс не прыгает и не оставляет пустую полосу.
 */
@Composable
fun BannerAd(
    unitId: String,
    modifier: Modifier = Modifier
) {
    if (unitId.isBlank()) return

    val context = LocalContext.current
    val holder = remember(unitId) { BannerHolder(context, unitId) }

    DisposableEffect(unitId) {
        onDispose { holder.destroy() }
    }

    // 50 dp — стандартная высота приклеенного баннера; когда объявление
    // не загрузилось, высота сбрасывается в 0 и место не занимается
    AndroidView(
        modifier = modifier
            .fillMaxWidth()
            .height(50.dp),
        factory = { holder.createView() }
    )
}

private class BannerHolder(
    private val context: Context,
    private val unitId: String
) {
    private var bannerAdView: BannerAdView? = null

    private val container: FrameLayout = FrameLayout(context).apply {
        layoutParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            0
        )
    }

    fun createView(): FrameLayout {
        if (bannerAdView == null) createBanner()
        return container
    }

    private fun createBanner() {
        val metrics = context.resources.displayMetrics
        val widthDp = (metrics.widthPixels / metrics.density).roundToInt()

        val view = BannerAdView(context)
        view.setAdUnitId(unitId)
        view.setAdSize(AdSize.stickySize(widthDp))
        view.visibility = View.GONE
        view.setBannerAdEventListener(object : BannerAdEventListener {

            override fun onAdLoaded() {
                view.visibility = View.VISIBLE
                container.layoutParams = (container.layoutParams as FrameLayout.LayoutParams).apply {
                    height = FrameLayout.LayoutParams.WRAP_CONTENT
                }
                container.requestLayout()
            }

            override fun onAdFailedToLoad(error: AdRequestError) {
                view.visibility = View.GONE
                container.layoutParams = (container.layoutParams as FrameLayout.LayoutParams).apply {
                    height = 0
                }
                container.requestLayout()
            }

            override fun onAdClicked() = Unit
            override fun onLeftApplication() = Unit
            override fun onReturnedToApplication() = Unit
            override fun onImpression(data: ImpressionData?) = Unit
        })

        container.addView(
            view,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.WRAP_CONTENT
            )
        )
        bannerAdView = view
        view.loadAd(AdRequest.Builder().build())
    }

    fun destroy() {
        bannerAdView?.destroy()
        bannerAdView = null
        container.removeAllViews()
    }
}
