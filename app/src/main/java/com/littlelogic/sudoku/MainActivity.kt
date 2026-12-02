package com.littlelogic.sudoku

import android.os.Bundle
import android.view.MotionEvent
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.ViewModelProvider
import com.littlelogic.sudoku.ads.AdsController
import com.littlelogic.sudoku.ads.AdsConfig
import com.littlelogic.sudoku.ads.AdsSdk
import com.littlelogic.sudoku.game.SudokuViewModel
import com.littlelogic.sudoku.ui.LittleLogicTheme
import com.littlelogic.sudoku.ui.SudokuApp
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume

class MainActivity : ComponentActivity() {
    private var userInteracted = false

    override fun dispatchTouchEvent(event: MotionEvent): Boolean {
        if (event.actionMasked == MotionEvent.ACTION_DOWN) userInteracted = true
        return super.dispatchTouchEvent(event)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val viewModel = ViewModelProvider(
            this,
            ViewModelProvider.AndroidViewModelFactory.getInstance(application),
        ).get(SudokuViewModel::class.java)

        setContent {
            LittleLogicTheme {
                val adsController = remember { AdsController(this@MainActivity) }
                val adsReady by AdsSdk.ready.collectAsState()
                val adsError by AdsSdk.error.collectAsState()

                LaunchedEffect(adsReady) {
                    if (adsReady) adsController.preload()
                }

                LaunchedEffect(adsController) {
                    if (AdsConfig.SHOW_INTERSTITIAL_ON_START && savedInstanceState == null) {
                        // Never interrupt someone who has started playing or show a late ad.
                        withTimeoutOrNull(5_000L) {
                            AdsSdk.ready.first { it }
                            adsController.adReady.first { it }
                            lifecycle.awaitResumed()
                            if (!userInteracted) adsController.showBetweenLevels { }
                        }
                    }
                }

                DisposableEffect(adsController) {
                    onDispose { adsController.release() }
                }

                SudokuApp(
                    viewModel = viewModel,
                    adsController = adsController,
                    adsReady = adsReady,
                    adsError = adsError,
                )
            }
        }
    }
}

private suspend fun Lifecycle.awaitResumed() {
    if (currentState.isAtLeast(Lifecycle.State.RESUMED)) return
    suspendCancellableCoroutine<Unit> { continuation ->
        lateinit var observer: LifecycleEventObserver
        observer = LifecycleEventObserver { source, _ ->
            if (source.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED) && continuation.isActive) {
                removeObserver(observer)
                continuation.resume(Unit)
            }
        }
        continuation.invokeOnCancellation { removeObserver(observer) }
        addObserver(observer)
    }
}
