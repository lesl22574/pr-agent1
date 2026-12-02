package com.littlelogic.sudoku

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.lifecycle.ViewModelProvider
import com.littlelogic.sudoku.ads.AdsController
import com.littlelogic.sudoku.ads.AdsSdk
import com.littlelogic.sudoku.game.SudokuViewModel
import com.littlelogic.sudoku.ui.LittleLogicTheme
import com.littlelogic.sudoku.ui.SudokuApp

class MainActivity : ComponentActivity() {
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
