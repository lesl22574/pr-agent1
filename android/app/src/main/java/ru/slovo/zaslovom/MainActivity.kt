package ru.slovo.zaslovom

import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import ru.slovo.zaslovom.ads.AdsManager
import ru.slovo.zaslovom.ads.BannerAd
import ru.slovo.zaslovom.audio.Sfx
import ru.slovo.zaslovom.data.GameConfig
import ru.slovo.zaslovom.data.Levels
import ru.slovo.zaslovom.data.ProgressStore
import ru.slovo.zaslovom.game.GameEngine
import ru.slovo.zaslovom.ui.AllWordsOverlay
import ru.slovo.zaslovom.ui.ConfirmOverlay
import ru.slovo.zaslovom.ui.FailOverlay
import ru.slovo.zaslovom.ui.FullScreenBox
import ru.slovo.zaslovom.ui.GameScreen
import ru.slovo.zaslovom.ui.HowToOverlay
import ru.slovo.zaslovom.ui.LevelsScreen
import ru.slovo.zaslovom.ui.MenuScreen
import ru.slovo.zaslovom.ui.PauseOverlay
import ru.slovo.zaslovom.ui.SlovoTheme
import ru.slovo.zaslovom.ui.WinOverlay

/** Экраны приложения. */
enum class Screen { Menu, Levels, Game }

/** Что показано поверх игры. */
enum class Overlay { None, Pause, Win, Fail, AllWords, HowTo, ConfirmReset }

class MainActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        setContent {
            SlovoTheme {
                SlovoAppRoot()
            }
        }
    }

    /**
     * Физическая Back: если открыт диалог — закрываем его, если игра —
     * ставим паузу, если список уровней — в меню.
     */
    override fun onBackPressed() {
        backHandler?.invoke() ?: super.onBackPressed()
    }

    override fun onPause() {
        super.onPause()
        pauseHandler?.invoke()
    }

    companion object {
        /** Back: закрыть диалог → пауза в игре → меню. */
        var backHandler: (() -> Unit)? = null

        /** Уход приложения в фон: игровой уровень встаёт на паузу. */
        var pauseHandler: (() -> Unit)? = null
    }
}

@Composable
private fun SlovoAppRoot() {
    val context = LocalContext.current
    val activity = context as MainActivity
    val scope = rememberCoroutineScope()

    val progress = remember { ProgressStore(context) }
    val sfx = remember { Sfx(context) }
    val ads = remember { AdsManager(activity) }
    val engine = remember { GameEngine(scope, progress, sfx) }

    var screen by remember { mutableStateOf(Screen.Menu) }
    var resetKey by remember { mutableStateOf(0) }
    var overlay by remember { mutableStateOf(Overlay.None) }
    var adPaused by remember { mutableStateOf(false) }

    // звук берём из сохранённых настроек
    SideEffect { sfx.muted = !progress.soundOn }

    // Первый ролик загружается заранее, пока игрок в меню.
    LaunchedEffect(Unit) { ads.preload(BuildConfig.INTERSTITIAL_AD_UNIT_ID) }

    // ресурсы освобождаем при закрытии экрана
    DisposableEffect(Unit) {
        onDispose {
            engine.dispose()
            ads.destroy()
            sfx.release()
            MainActivity.backHandler = null
            MainActivity.pauseHandler = null
        }
    }

    fun showBannerFor(currentScreen: Screen): Boolean = currentScreen != Screen.Game

    fun startLevel(number: Int) {
        engine.startLevel(number)
        overlay = Overlay.None
        screen = Screen.Game
    }

    fun nextLevelAfterWin() {
        // переход уже запущен (реклама открыта) — второй раз не начинаем
        if (adPaused) return
        val result = engine.result
        if (result == null) {
            screen = Screen.Levels
            return
        }
        if (result.isLastLevel) {
            overlay = Overlay.None
            screen = Screen.Levels
            return
        }
        val next = result.level + 1
        val showAd = result.level >= GameConfig.AD_FIRST_LEVEL_SKIP
        if (!showAd) {
            startLevel(next)
            return
        }
        overlay = Overlay.None
        adPaused = true
        engine.pause()
        // следующий уровень готовится, пока идёт ролик
        engine.prepareLevel(next)
        ads.showThenContinue {
            adPaused = false
            engine.launchPrepared()
            screen = Screen.Game
        }
    }

    // системные обработчики: Back и уход приложения в фон
    SideEffect {
        MainActivity.pauseHandler = {
            if (screen == Screen.Game && overlay == Overlay.None &&
                !engine.finished && !engine.failed
            ) {
                engine.pause()
                overlay = Overlay.Pause
            }
        }

        MainActivity.backHandler = {
            when {
                overlay == Overlay.Pause -> {
                    overlay = Overlay.None
                    engine.resume()
                }
                overlay == Overlay.AllWords || overlay == Overlay.HowTo ||
                    overlay == Overlay.ConfirmReset -> overlay = Overlay.None
                overlay == Overlay.Win || overlay == Overlay.Fail -> Unit
                screen == Screen.Game -> {
                    engine.pause()
                    overlay = Overlay.Pause
                }
                screen == Screen.Levels -> screen = Screen.Menu
                else -> Unit
            }
        }
    }

    // как только уходим с игрового экрана, прячем клавиатуру
    val activityWindow = activity.window
    LaunchedEffect(screen) {
        if (screen != Screen.Game) {
            val imm = activity.getSystemService(
                android.content.Context.INPUT_METHOD_SERVICE
            ) as? android.view.inputmethod.InputMethodManager
            imm?.hideSoftInputFromWindow(activityWindow.decorView.windowToken, 0)
        }
    }

    FullScreenBox {
        Column(modifier = Modifier.fillMaxSize()) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxSize()
            ) {
                when (screen) {
                    Screen.Menu -> MenuScreen(
                        progress = progress,
                        refreshKey = resetKey,
                        onPlay = { startLevel(progress.level.coerceAtMost(Levels.TOTAL)) },
                        onLevels = {
                            resetKey += 1
                            screen = Screen.Levels
                        },
                        onHowTo = { overlay = Overlay.HowTo },
                        onReset = { overlay = Overlay.ConfirmReset },
                        onToggleSound = {
                            progress.soundOn = !progress.soundOn
                            sfx.muted = !progress.soundOn
                            if (progress.soundOn) sfx.play("tap")
                        }
                    )

                    Screen.Levels -> LevelsScreen(
                        progress = progress,
                        refreshKey = resetKey,
                        onBack = {
                            resetKey += 1
                            screen = Screen.Menu
                        },
                        onPickLevel = { number ->
                            if (progress.isUnlocked(number)) startLevel(number)
                            else {
                                sfx.play("error")
                            }
                        }
                    )

                    Screen.Game -> GameScreen(
                        engine = engine,
                        onPause = {
                            engine.pause()
                            overlay = Overlay.Pause
                        },
                        onAllWords = { overlay = Overlay.AllWords },
                        overlayVisible = overlay != Overlay.None
                    )
                }
            }

            if (showBannerFor(screen)) {
                BannerAd(
                    unitId = BuildConfig.BANNER_AD_UNIT_ID,
                    modifier = Modifier
                )
            }
        }

        // ---------- оверлеи ----------
        when (overlay) {
            Overlay.Pause -> PauseOverlay(
                engine = engine,
                onResume = {
                    overlay = Overlay.None
                    engine.resume()
                },
                onRestart = {
                    overlay = Overlay.None
                    engine.restart()
                },
                onMenu = {
                    overlay = Overlay.None
                    engine.dispose()
                    resetKey += 1
                    screen = Screen.Menu
                }
            )

            Overlay.Win -> engine.result?.let { result ->
                WinOverlay(
                    result = result,
                    onNext = { nextLevelAfterWin() },
                    onRetry = {
                        overlay = Overlay.None
                        engine.restart()
                    },
                    onLevels = {
                        overlay = Overlay.None
                        resetKey += 1
                        screen = Screen.Levels
                    }
                )
            }

            Overlay.Fail -> FailOverlay(
                engine = engine,
                onRetry = {
                    overlay = Overlay.None
                    engine.restart()
                },
                onMenu = {
                    overlay = Overlay.None
                    resetKey += 1
                    screen = Screen.Menu
                }
            )

            Overlay.AllWords -> AllWordsOverlay(
                engine = engine,
                onClose = { overlay = Overlay.None }
            )

            Overlay.HowTo -> HowToOverlay(onClose = { overlay = Overlay.None })

            Overlay.ConfirmReset -> ConfirmOverlay(
                onConfirm = {
                    progress.reset()
                    resetKey += 1
                    overlay = Overlay.None
                    screen = Screen.Menu
                },
                onCancel = { overlay = Overlay.None }
            )

            Overlay.None -> Unit
        }

        // экран победы/проигрыша появляется сам, когда уровень закончен
        LaunchedEffect(engine.finished, engine.failed, overlay, adPaused, screen) {
            if (screen != Screen.Game || adPaused) return@LaunchedEffect
            when {
                engine.finished && overlay == Overlay.None -> overlay = Overlay.Win
                engine.failed && overlay == Overlay.None -> overlay = Overlay.Fail
            }
        }
    }
}
