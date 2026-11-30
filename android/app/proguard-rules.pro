# Правила ProGuard/R8 для релизной сборки.

# --- Yandex Mobile Ads SDK --------------------------------
-keep class com.yandex.mobile.ads.** { *; }
-keep interface com.yandex.mobile.ads.** { *; }
-keep class com.yandex.metrica.** { *; }
-dontwarn com.yandex.mobile.ads.**

# --- Kotlin / Compose -------------------------------------
-keep class kotlin.Metadata { *; }
-dontwarn kotlinx.coroutines.**
