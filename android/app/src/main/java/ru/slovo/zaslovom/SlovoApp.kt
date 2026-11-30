package ru.slovo.zaslovom

import android.app.Application
import com.yandex.mobile.ads.common.MobileAds

/**
 * Инициализация Yandex Mobile Ads выполняется один раз на процесс.
 *
 * Инициализация нужна для показа рекламы, но игра от неё не зависит:
 * без интернета просто не будет объявлений.
 */
class SlovoApp : Application() {

    override fun onCreate() {
        super.onCreate()
        MobileAds.initialize(this) {
            // SDK готов; никаких действий не требуется
        }
        if (BuildConfig.DEBUG) {
            MobileAds.enableLogging(true)
        }
    }
}
