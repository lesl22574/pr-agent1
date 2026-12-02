package com.littlelogic.sudoku.ads

/**
 * Single place for ad placement IDs.
 *
 * The values below are demo placements from the Yandex Mobile Ads SDK 5.0.0
 * samples. Before publishing, replace them with the real R-M-... IDs created
 * in the Yandex Advertising Network partner interface.
 */
object AdsConfig {
    // Set to true to allow one interstitial on a fresh app launch.
    const val SHOW_INTERSTITIAL_ON_START = false
    const val BANNER_AD_UNIT_ID = "R-M-DEMO-320x50"
    const val INTERSTITIAL_AD_UNIT_ID = "R-M-DEMO-interstitial"
}
