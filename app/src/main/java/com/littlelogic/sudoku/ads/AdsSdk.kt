package com.littlelogic.sudoku.ads

import android.content.Context
import android.util.Log
import com.yandex.mobile.ads.common.MobileAds
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** Initializes the Yandex Mobile Ads SDK before requesting ads. */
object AdsSdk {
    private val _ready = MutableStateFlow(false)
    val ready: StateFlow<Boolean> = _ready.asStateFlow()
    private val _error = MutableStateFlow<String?>(null)
    val error: StateFlow<String?> = _error.asStateFlow()

    fun initialize(context: Context) {
        // Privacy settings (user consent, COPPA, location) belong here, before init.
        try {
            MobileAds.initialize(context.applicationContext) {
                _ready.value = true
            }
        } catch (error: Exception) {
            Log.e("YandexAds", "Failed to initialize Yandex Mobile Ads", error)
            _error.value = error.localizedMessage ?: error.javaClass.simpleName
        }
    }
}
