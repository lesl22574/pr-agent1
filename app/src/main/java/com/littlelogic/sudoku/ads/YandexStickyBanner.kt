package com.littlelogic.sudoku.ads

import android.util.Log
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.material.Text
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.sp
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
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

private const val TAG = "YandexAds"

/**
 * Banner pinned to the bottom of the screen in the Scaffold bottom bar.
 * SDK 5.x uses a fixed 320x50 dp banner; it is centred and never overlaps the board.
 */
@Composable
fun YandexStickyBanner(modifier: Modifier = Modifier) {
    val context = LocalContext.current
    var loadError by remember { mutableStateOf<String?>(null) }

    val banner = remember {
        BannerAdView(context).apply {
            setAdUnitId(AdsConfig.BANNER_AD_UNIT_ID)
            setAdSize(AdSize.BANNER_320x50)
            setBannerAdEventListener(object : BannerAdEventListener {
                override fun onAdLoaded() {
                    Log.d(TAG, "banner loaded")
                    loadError = null
                }

                override fun onAdFailedToLoad(error: AdRequestError) {
                    val message = "Баннер: ошибка ${error.code}: ${error.description} (блок: ${AdsConfig.BANNER_AD_UNIT_ID})"
                    Log.e(TAG, message)
                    loadError = message
                }

                override fun onImpression(data: ImpressionData?) = Unit

                override fun onAdClicked() = Unit

                override fun onLeftApplication() = Unit

                override fun onReturnedToApplication() = Unit
            })
        }
    }

    LaunchedEffect(banner) {
        banner.loadAd(AdRequest.Builder().build())
    }

    DisposableEffect(banner) {
        onDispose { banner.destroy() }
    }

    Column(modifier = modifier.fillMaxWidth()) {
        Box(
            modifier = Modifier.fillMaxWidth().height(50.dp),
            contentAlignment = Alignment.Center,
        ) {
            AndroidView(
                factory = { banner },
                modifier = Modifier.width(320.dp).height(50.dp),
            )
        }
        loadError?.let { message ->
            Text(message, modifier = Modifier.fillMaxWidth().padding(8.dp), color = Color.Red, fontSize = 12.sp)
        }
    }
}
