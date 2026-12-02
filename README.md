# Little Logic Sudoku — Android

The repository contains a native Android version of the attached Sudoku game, implemented with Kotlin and Jetpack Compose. The browser version remains available in `index.html`.

## Open and run

1. Open this repository’s root folder in Android Studio (Ladybug or newer).
2. Allow Gradle sync to complete, then choose an emulator or connected Android device.
3. Run the `app` configuration.

The app targets Android 7.0 (API 24) and newer. The project uses Android Gradle Plugin 8.7.3, Kotlin 2.0.21, and Compose Material. Android Studio will download the required build components during sync.

## Included in the native app

- 9 × 9 Sudoku board with generated puzzles that have a unique solution.
- Easy, medium, and hard difficulties.
- Russian and English interface.
- Number pad, pencil notes, erase, undo, and up to three hints per puzzle.
- Timer, progress, level progression, and a friendly completion screen.
- Automatic local save and restore of the current puzzle.
- Responsive Compose layout that adapts to phone screen sizes.
- Yandex Mobile Ads SDK: sticky banner at the bottom and a preloaded interstitial between completed levels.

The Android implementation is fully native and does not embed a WebView. Sudoku remains playable offline; ad requests require an internet connection.

## Yandex ads

The app uses Yandex Mobile Ads SDK 5.0.0 and demo placements `R-M-DEMO-320x50` and `R-M-DEMO-interstitial`. Before publishing, replace the placement IDs in `app/src/main/java/com/littlelogic/sudoku/ads/AdsConfig.kt` with IDs from your Yandex Advertising Network account.

The interstitial is requested at the transition after a puzzle is solved. If it is unavailable, the game continues without it. To enable an optional interstitial at a fresh app launch, set `SHOW_INTERSTITIAL_ON_START` to `true` in `AdsConfig.kt` (it is disabled by default). It is skipped if loading takes more than five seconds or the player has already touched the screen.

The app initializes the Yandex Mobile Ads SDK before requesting ads. If banner loading fails, the error code, description, and placement ID are shown at the bottom of the screen and logged under `YandexAds` in Logcat. Initialization exceptions are displayed there as well.
