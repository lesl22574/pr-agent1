package ru.slovoza.slovo

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlinx.coroutines.delay
import com.yandex.mobile.ads.common.MobileAds
import com.yandex.mobile.ads.common.InitializationListener
import com.yandex.mobile.ads.common.AdRequest
import com.yandex.mobile.ads.common.AdRequestError
import com.yandex.mobile.ads.common.ImpressionData
import com.yandex.mobile.ads.banner.AdSize
import com.yandex.mobile.ads.banner.BannerAdEventListener
import com.yandex.mobile.ads.banner.BannerAdView
import com.yandex.mobile.ads.interstitial.InterstitialAd
import com.yandex.mobile.ads.interstitial.InterstitialAdEventListener
import org.json.JSONArray
import org.json.JSONObject

private val Night = Color(0xFF090D20)
private val Panel = Color(0xFF171D3A)
private val Tile = Color(0xFF2A355B)
private val Gold = Color(0xFFFFC857)
private val Cyan = Color(0xFF63D9E8)
private val Ink = Color(0xFFF2F4FF)
private val Muted = Color(0xFFAAB4D6)
private val Green = Color(0xFF45D6A3)

class MainActivity : ComponentActivity() {
    var adsReady by mutableStateOf(false)
        private set
    private var loadedInterstitial: InterstitialAd? = null
    private var loadingInterstitial = false
    private var continueAfterInterstitial: (() -> Unit)? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        MobileAds.initialize(this, object : InitializationListener {
            override fun onInitializationCompleted() {
                adsReady = true
                preloadInterstitial()
            }
        })
        window.statusBarColor = android.graphics.Color.rgb(9, 13, 32)
        window.navigationBarColor = android.graphics.Color.rgb(9, 13, 32)
        val levels = assets.open("levels.json").bufferedReader().use { it.readText() }
        val prefs = getSharedPreferences("slovo_progress", MODE_PRIVATE)
        val engine = CrosswordEngine(JSONArray(levels), prefs)
        setContent { CrosswordApp(engine) }
    }

    private fun preloadInterstitial() {
        if (!adsReady || isFinishing || loadingInterstitial || loadedInterstitial != null) return
        loadingInterstitial = true
        val ad = InterstitialAd(this).apply { setAdUnitId("demo-interstitial-yandex") }
        ad.setInterstitialAdEventListener(object : InterstitialAdEventListener {
            override fun onAdLoaded() {
                loadingInterstitial = false
                if (isFinishing) ad.onDestroy() else loadedInterstitial = ad
            }
            override fun onAdFailedToLoad(adRequestError: AdRequestError) {
                loadingInterstitial = false
                ad.onDestroy()
            }
            override fun onAdShown() = Unit
            override fun onAdDismissed() = finishInterstitial(ad)
            override fun onImpression(impressionData: ImpressionData?) = Unit
            override fun onAdClicked() = Unit
            override fun onLeftApplication() = Unit
            override fun onReturnedToApplication() = Unit
        })
        ad.loadAd(AdRequest.Builder().build())
    }

    private fun finishInterstitial(ad: InterstitialAd) {
        if (loadedInterstitial === ad) loadedInterstitial = null
        ad.onDestroy()
        val action = continueAfterInterstitial
        continueAfterInterstitial = null
        action?.invoke()
        preloadInterstitial()
    }

    fun showInterstitialAfterCelebration(onContinue: () -> Unit) {
        val ad = loadedInterstitial
        if (ad == null || isFinishing || !ad.isLoaded()) {
            if (ad != null) {
                loadedInterstitial = null
                ad.onDestroy()
            }
            onContinue()
            preloadInterstitial()
            return
        }
        continueAfterInterstitial = onContinue
        try {
            ad.show()
        } catch (_: RuntimeException) {
            continueAfterInterstitial = null
            loadedInterstitial = null
            ad.onDestroy()
            onContinue()
            preloadInterstitial()
        }
    }

    override fun onDestroy() {
        loadedInterstitial?.onDestroy()
        loadedInterstitial = null
        continueAfterInterstitial = null
        super.onDestroy()
    }
}

private data class WordData(val answer: String, val clue: String, val row: Int, val col: Int, val direction: String, val category: String)
private class Cell(val row: Int, val col: Int, val letter: Char) {
    var across: Int? = null
    var down: Int? = null
    var value by mutableStateOf("")
    var given by mutableStateOf(false)
    var bad by mutableStateOf(false)
    var number: Int = 0
}
private class PuzzleWord(val index: Int, val data: WordData) {
    val cells = mutableListOf<Cell>()
    var number: Int = 0
    var solved by mutableStateOf(false)
    var bad by mutableStateOf(false)
    val answer get() = data.answer
    val isAcross get() = data.direction == "a"
}
private data class CrosswordLevel(val rows: Int, val cols: Int, val theme: List<String>, val words: List<WordData>, val reveals: List<Pair<Int, Int>>)

private class CrosswordEngine(private val json: JSONArray, private val prefs: android.content.SharedPreferences) {
    val levelCount = json.length()
    var screen by mutableStateOf("menu")
    var overlay by mutableStateOf("")
    var revision by mutableStateOf(0)
    var level by mutableStateOf(prefs.getInt("level", 1).coerceIn(1, levelCount))
    var unlockedLevel by mutableStateOf(prefs.getInt("level", 1).coerceIn(1, levelCount))
    var score by mutableStateOf(prefs.getInt("score", 0))
    var hintsLeft by mutableStateOf(3)
    var hintsUsed by mutableStateOf(0)
    var wordsSolved by mutableStateOf(0)
    var running by mutableStateOf(false)
    var completed by mutableStateOf(false)
    var selectedWord by mutableStateOf(-1)
    var selectedCell by mutableStateOf(0)
    var puzzle by mutableStateOf<CrosswordLevel?>(null)
    val cells = mutableListOf<Cell>()
    val words = mutableListOf<PuzzleWord>()
    private val stars = mutableStateMapOf<Int, Int>().apply {
        val raw = prefs.getString("stars", "") ?: ""
        raw.split(',').forEach { item ->
            val pair = item.split(':')
            if (pair.size == 2) pair[0].toIntOrNull()?.let { key -> pair[1].toIntOrNull()?.let { put(key, it) } }
        }
    }
    val starTotal get() = stars.values.sum()
    val completedCount get() = stars.count { it.value > 0 }
    val currentCell: Cell? get() = selectedWord.takeIf { it in words.indices }?.let { words[it].cells.getOrNull(selectedCell) }
    val active get() = running && screen == "game" && overlay.isEmpty()

    private fun readLevel(n: Int): CrosswordLevel {
        val o = json.getJSONObject(n - 1)
        val wa = o.getJSONArray("words")
        val list = (0 until wa.length()).map { i ->
            val w = wa.getJSONObject(i)
            WordData(w.getString("w"), w.getString("q"), w.getInt("r"), w.getInt("c"), w.getString("dir"), w.optString("cat", ""))
        }
        val th = o.optJSONArray("theme") ?: JSONArray()
        val themes = (0 until th.length()).map { th.getString(it) }
        val ra = o.optJSONArray("reveal") ?: JSONArray()
        val reveals = (0 until ra.length()).map { i -> val pair = ra.getJSONArray(i); Pair(pair.getInt(0), pair.getInt(1)) }
        return CrosswordLevel(o.getInt("rows"), o.getInt("cols"), themes, list, reveals)
    }

    fun start(n: Int) {
        level = n.coerceIn(1, levelCount)
        val data = readLevel(level)
        puzzle = data
        cells.clear(); words.clear()
        data.words.forEachIndexed { i, wd ->
            val w = PuzzleWord(i, wd); words.add(w)
            wd.answer.forEachIndexed { k, letter ->
                val r = wd.row + if (wd.direction == "d") k else 0
                val c = wd.col + if (wd.direction == "a") k else 0
                val cell = cells.firstOrNull { it.row == r && it.col == c } ?: Cell(r, c, letter).also { cells.add(it) }
                if (wd.direction == "a") cell.across = i else cell.down = i
                w.cells.add(cell)
            }
        }
        // Standard crossword numbering in reading order: each start cell gets one shared number.
        var number = 0
        cells.sortedWith(compareBy<Cell> { it.row }.thenBy { it.col }).forEach { cell ->
            val wa = cell.across?.let { words[it] }; val wd = cell.down?.let { words[it] }
            val a = wa != null && wa.data.row == cell.row && wa.data.col == cell.col
            val d = wd != null && wd.data.row == cell.row && wd.data.col == cell.col
            if (a || d) { number++; cell.number = number; if (a) wa!!.number = number; if (d) wd!!.number = number }
        }
        data.reveals.forEach { (r, c) -> cells.firstOrNull { it.row == r && it.col == c }?.let { it.value = it.letter.toString(); it.given = true } }
        words.forEach { w -> if (w.cells.all { it.value == it.letter.toString() }) w.solved = true }
        hintsLeft = 3; hintsUsed = 0; score = 0
        wordsSolved = words.count { it.solved }; completed = false; running = true; overlay = ""; screen = "game"
        selectedWord = words.indices.filter { !words[it].solved }.minByOrNull { words[it].answer.length } ?: 0
        selectedCell = firstOpen(words.getOrNull(selectedWord) ?: return)
        revision++
    }

    private fun firstOpen(word: PuzzleWord): Int = word.cells.indexOfFirst { it.value != it.letter.toString() }.let { if (it < 0) 0 else it }
    fun chooseWord(index: Int, cellIndex: Int? = null) {
        if (index !in words.indices) return
        selectedWord = index; selectedCell = (cellIndex ?: firstOpen(words[index])).coerceIn(0, words[index].cells.lastIndex); revision++
    }
    fun chooseCell(cell: Cell) {
        val same = currentCell === cell
        val oldDir = words.getOrNull(selectedWord)?.data?.direction
        val prefer = if (same) if (oldDir == "a") "d" else "a" else oldDir ?: "a"
        var wi = if (prefer == "a") cell.across else cell.down
        if (wi == null) wi = cell.across ?: cell.down
        if (wi != null) chooseWord(wi, words[wi].cells.indexOf(cell))
    }
    fun jumpWord(step: Int) {
        if (words.isEmpty()) return
        for (k in 1..words.size) {
            val i = (selectedWord + step * k + words.size * 2) % words.size
            if (!words[i].solved) { chooseWord(i); return }
        }
    }
    fun moveCursor(step: Int) {
        val w = words.getOrNull(selectedWord) ?: return
        val next = (selectedCell + step).coerceIn(0, w.cells.lastIndex)
        selectedCell = next; revision++
    }
    fun type(ch: Char) {
        if (!active || ch !in 'А'..'Я' && ch != 'Ё') return
        val originalIndex = selectedWord
        val w = words.getOrNull(originalIndex) ?: return
        val cell = w.cells.getOrNull(selectedCell) ?: return
        if (cell.given || w.solved) { moveCursor(1); return }
        cell.value = ch.toString(); clearBad(cell); checkAt(cell)
        val current = words.getOrNull(selectedWord)
        if (selectedWord == originalIndex && current != null && !current.solved) {
            val next = (selectedCell + 1 until current.cells.size).firstOrNull { current.cells[it].value != current.cells[it].letter.toString() }
            if (next != null) selectedCell = next
        }
        revision++
    }
    fun backspace() {
        val w = words.getOrNull(selectedWord) ?: return
        val cell = w.cells.getOrNull(selectedCell) ?: return
        if (cell.given || w.solved) { moveCursor(-1); return }
        if (cell.value.isNotEmpty()) { cell.value = ""; clearBad(cell) }
        else { selectedCell = (selectedCell - 1).coerceAtLeast(0); val prev = w.cells[selectedCell]; if (!prev.given && !w.solved) { prev.value = ""; clearBad(prev) } }
        revision++
    }
    private fun clearBad(cell: Cell) {
        listOfNotNull(cell.across, cell.down).forEach { i -> if (words[i].bad) { words[i].bad = false; words[i].cells.forEach { if (!it.given) it.bad = false } } }
    }
    private fun checkAt(cell: Cell) {
        listOfNotNull(cell.across, cell.down).forEach { i ->
            val w = words[i]
            if (!w.solved && !w.bad && w.cells.all { it.value.isNotEmpty() }) {
                if (w.cells.indices.all { w.cells[it].value == w.answer[it].toString() }) solve(w)
                else { w.bad = true; w.cells.forEach { if (!it.given && it.value.isNotEmpty()) it.bad = true } }
            }
        }
    }
    private fun solve(w: PuzzleWord) {
        w.solved = true; w.bad = false; w.cells.forEach { it.bad = false }
        score += w.answer.length * 10; wordsSolved++
        if (wordsSolved >= words.size) win()
        else if (words.getOrNull(selectedWord)?.solved == true) jumpWord(1)
    }
    fun hint() {
        if (!active || hintsLeft <= 0) return
        var w = words.getOrNull(selectedWord)
        if (w == null || w.solved) { jumpWord(1); w = words.getOrNull(selectedWord) }
        val target = w?.cells?.filter { it.value != it.letter.toString() }?.randomOrNull() ?: return
        target.value = target.letter.toString(); target.given = true; hintsLeft--; hintsUsed++; checkAt(target); revision++
    }
    private fun win() {
        if (completed) return
        completed = true; running = false
        val earned = if (hintsUsed == 0) 3 else if (hintsUsed <= 2) 2 else 1
        if (earned > (stars[level] ?: 0)) stars[level] = earned
        if (level < levelCount && level + 1 > unlockedLevel) unlockedLevel = level + 1
        persist(); overlay = "win"; revision++
    }
    fun pause() { running = false; overlay = "pause"; revision++ }
    fun resume() { overlay = ""; running = true; revision++ }
    fun restart() = start(level)
    fun toMenu() { running = false; overlay = ""; screen = "menu"; revision++ }
    fun selectLevels() { running = false; overlay = ""; screen = "levels"; revision++ }
    fun showOverlay(name: String) {
        overlay = name
        if (name.isNotEmpty()) running = false
        else if (screen == "game" && !completed) running = true
        revision++
    }
    fun persist() {
        prefs.edit().putInt("level", unlockedLevel).putInt("score", prefs.getInt("score", 0) + score)
            .putString("stars", stars.entries.joinToString(",") { "${it.key}:${it.value}" }).apply()
    }
    fun starsFor(n: Int) = stars[n] ?: 0
    fun levelAt(n: Int): CrosswordLevel = readLevel(n)
    fun savedScore() = prefs.getInt("score", 0)
    fun resetProgress() { stars.clear(); level = 1; unlockedLevel = 1; score = 0; prefs.edit().clear().apply(); screen = "menu"; overlay = ""; revision++ }
}

@OptIn(ExperimentalComposeUiApi::class)
@Composable
private fun CrosswordApp(engine: CrosswordEngine) {
    val activity = LocalContext.current as? MainActivity
    val keyboard = LocalSoftwareKeyboardController.current
    val focus = remember { FocusRequester() }
    var imeValue by remember { mutableStateOf(TextFieldValue("")) }
    var committed by remember { mutableStateOf("") }
    val revision = engine.revision
    LaunchedEffect(engine.screen, engine.level, engine.active) {
        if (engine.screen == "game" && engine.overlay.isEmpty()) {
            delay(250)
            try { focus.requestFocus(); keyboard?.show() } catch (_: Exception) { }
        } else keyboard?.hide()
    }
    BackHandler(enabled = engine.screen != "menu" || engine.overlay.isNotEmpty()) {
        when {
            engine.overlay == "pause" -> engine.resume()
            engine.overlay == "words" || engine.overlay == "howto" || engine.overlay == "reset" -> engine.showOverlay("")
            engine.overlay.isNotEmpty() -> Unit
            engine.screen == "game" -> engine.pause()
            engine.screen == "levels" -> engine.toMenu()
        }
    }
    MaterialTheme {
        Column(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF111938), Night)))) {
            Box(Modifier.weight(1f).fillMaxWidth()) {
                when (engine.screen) {
                    "menu" -> MenuScreen(engine)
                    "levels" -> LevelsScreen(engine)
                    else -> GameScreen(engine, focus, imeValue) { next ->
                        if (next.composition == null) {
                            val before = committed
                            val after = next.text
                            if (after.length > before.length && after.startsWith(before)) after.substring(before.length).forEach { engine.type(it.toString().uppercase().firstOrNull() ?: it) }
                            else if (after.length < before.length) repeat(before.length - after.length) { engine.backspace() }
                            committed = after
                        }
                        imeValue = next
                    }
                }
                if (engine.overlay.isNotEmpty()) Overlay(engine) { continueAfterWin ->
                    if (engine.overlay == "win" && engine.level < engine.levelCount && activity != null) {
                        activity.showInterstitialAfterCelebration(continueAfterWin)
                    } else continueAfterWin()
                }
            }
            // Keep the banner out of active gameplay, where the system keyboard and board need space.
            val showBanner = engine.screen != "game"
            if (showBanner && activity?.adsReady == true) {
                BottomYandexBanner(Modifier.fillMaxWidth())
            }
        }
    }
}

@Composable
private fun BottomYandexBanner(modifier: Modifier = Modifier) {
    val activity = LocalContext.current as? MainActivity ?: return
    BoxWithConstraints(modifier.background(Color.White), contentAlignment = Alignment.Center) {
        val widthDp = maxWidth.value.toInt()
        if (widthDp > 0) {
            key(widthDp) {
                val banner = remember(widthDp) {
                    BannerAdView(activity).apply {
                        setAdUnitId("demo-banner-yandex")
                        setAdSize(AdSize.stickySize(activity, widthDp))
                        setBannerAdEventListener(object : BannerAdEventListener {
                            override fun onAdLoaded() = Unit
                            override fun onAdFailedToLoad(adRequestError: AdRequestError) = Unit
                            override fun onAdClicked() = Unit
                            override fun onLeftApplication() = Unit
                            override fun onReturnedToApplication() = Unit
                            override fun onImpression(impressionData: ImpressionData?) = Unit
                        })
                        loadAd(AdRequest.Builder().build())
                    }
                }
                DisposableEffect(banner) {
                    onDispose {
                        banner.setBannerAdEventListener(null)
                        banner.destroy()
                    }
                }
                AndroidView(factory = { banner }, modifier = Modifier.fillMaxWidth().wrapContentHeight())
            }
        }
    }
}

@Composable
private fun MenuScreen(engine: CrosswordEngine) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
        Spacer(Modifier.height(20.dp))
        Text("✦  СЛОВО  ✦", color = Gold, fontSize = 18.sp, fontWeight = FontWeight.Black, letterSpacing = 4.sp)
        Text("ЗА СЛОВОМ", color = Ink, fontSize = 34.sp, fontWeight = FontWeight.Black, letterSpacing = 2.sp)
        Text("КРОССВОРДЫ · 130 УРОВНЕЙ", color = Muted, fontSize = 13.sp, letterSpacing = 2.sp, modifier = Modifier.padding(top = 8.dp))
        Spacer(Modifier.height(30.dp))
        Surface(color = Panel.copy(alpha = .92f), shape = RoundedCornerShape(24.dp), elevation = 8.dp, modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(20.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                    Stat("${engine.unlockedLevel}", "УРОВЕНЬ")
                    Stat("${engine.starTotal}", "ЗВЁЗДЫ")
                    Stat("${engine.savedScore()}", "ОЧКИ")
                }
                Spacer(Modifier.height(18.dp))
                LinearProgressIndicator(progress = (engine.completedCount.toFloat() / engine.levelCount).coerceIn(0f, 1f), color = Gold, backgroundColor = Tile, modifier = Modifier.fillMaxWidth().height(7.dp))
                Text("Пройдено ${engine.completedCount} из ${engine.levelCount}", color = Muted, fontSize = 12.sp, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 9.dp))
            }
        }
        Spacer(Modifier.height(24.dp))
        ActionButton(if (engine.completedCount > 0) "▶   ПРОДОЛЖИТЬ" else "▶   ИГРАТЬ", Modifier.fillMaxWidth(), true) { engine.start(engine.unlockedLevel.coerceAtMost(engine.levelCount)) }
        Spacer(Modifier.height(12.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            ActionButton("▦  УРОВНИ", Modifier.weight(1f)) { engine.selectLevels() }
            ActionButton("?  КАК ИГРАТЬ", Modifier.weight(1f)) { engine.showOverlay("howto") }
        }
        Text("Сбросить прогресс", color = Muted, fontSize = 12.sp, modifier = Modifier.clickable { engine.showOverlay("reset") }.padding(top = 16.dp))
        Text("Слова открываются по мере прохождения", color = Muted, fontSize = 12.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 10.dp, bottom = 28.dp))
    }
}

@Composable
private fun Stat(value: String, label: String) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(value, color = Gold, fontWeight = FontWeight.Black, fontSize = 25.sp)
        Text(label, color = Muted, fontSize = 10.sp, letterSpacing = 1.sp)
    }
}

@Composable
private fun LevelsScreen(engine: CrosswordEngine) {
    Column(Modifier.fillMaxSize()) {
        Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
            ActionButton("←", Modifier.size(48.dp)) { engine.toMenu() }
            Column(Modifier.padding(start = 14.dp)) {
                Text("ВЫБЕРИТЕ УРОВЕНЬ", color = Ink, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                Text("★ ${engine.starTotal} / ${engine.levelCount * 3}", color = Gold, fontSize = 12.sp)
            }
        }
        LazyColumn(Modifier.fillMaxSize().padding(horizontal = 12.dp), contentPadding = PaddingValues(bottom = 20.dp)) {
            items((1..engine.levelCount).chunked(5)) { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    row.forEach { n ->
                        val unlocked = n <= engine.unlockedLevel
                        val starCount = engine.starsFor(n)
                        Surface(color = when { !unlocked -> Color(0xFF13182D); starCount > 0 -> Color(0xFF28444A); n == engine.level -> Color(0xFF5A4722); else -> Panel }, shape = RoundedCornerShape(14.dp), modifier = Modifier.weight(1f).padding(vertical = 4.dp).clickable(enabled = unlocked) { engine.start(n) }) {
                            Column(Modifier.height(66.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                                Text(if (unlocked) "$n" else "🔒", color = if (unlocked) Ink else Muted, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                                Text("${"★".repeat(starCount)}${"☆".repeat(3-starCount)}", color = if (starCount > 0) Gold else Muted.copy(alpha = .45f), fontSize = 10.sp)
                            }
                        }
                    }
                    repeat(5-row.size) { Spacer(Modifier.weight(1f)) }
                }
            }
        }
    }
}

@Composable
private fun GameScreen(engine: CrosswordEngine, focus: FocusRequester, imeValue: TextFieldValue, onIme: (TextFieldValue) -> Unit) {
    val p = engine.puzzle ?: return
    val current = engine.words.getOrNull(engine.selectedWord)
    Column(Modifier.fillMaxSize().padding(horizontal = 10.dp, vertical = 5.dp)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            ActionButton("Ⅱ", Modifier.size(46.dp)) { engine.pause() }
            Column(Modifier.weight(1f).padding(horizontal = 10.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("УРОВЕНЬ ${engine.level}", color = Ink, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Text("  ·  ${p.theme.joinToString(" · ") { categoryName(it) }}", color = Cyan, fontSize = 10.sp, maxLines = 1)
                }
                Spacer(Modifier.height(5.dp))
                LinearProgressIndicator((engine.wordsSolved.toFloat() / engine.words.size).coerceIn(0f,1f), color = Green, backgroundColor = Tile, modifier = Modifier.fillMaxWidth().height(5.dp))
            }
            ActionButton("💡 ${engine.hintsLeft}", Modifier.height(46.dp)) { engine.hint() }
        }
        Spacer(Modifier.height(8.dp))
        CrosswordBoard(engine, Modifier.weight(1f).fillMaxWidth())
        Spacer(Modifier.height(6.dp))
        Surface(color = Panel, shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(horizontal = 9.dp, vertical = 8.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    ActionButton("‹", Modifier.size(40.dp)) { engine.jumpWord(-1) }
                    Column(Modifier.weight(1f).clickable { engine.showOverlay("words") }.padding(horizontal = 10.dp)) {
                        Text(if (current?.isAcross == true) "ПО ГОРИЗОНТАЛИ  ·  ${current.number}" else "ПО ВЕРТИКАЛИ  ·  ${current?.number ?: "—"}", color = Cyan, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
                        Text(current?.data?.clue ?: "Выберите клетку", color = Ink, fontSize = 14.sp, maxLines = 2, lineHeight = 18.sp)
                        Text("${current?.answer?.length ?: 0} букв   ·   нажмите, чтобы открыть список", color = Muted, fontSize = 10.sp)
                    }
                    ActionButton("›", Modifier.size(40.dp)) { engine.jumpWord(1) }
                    ActionButton("≡", Modifier.size(40.dp).padding(start = 3.dp)) { engine.showOverlay("words") }
                }
            }
        }
        // Invisible native input target: Android's own IME provides the keys; no in-game keyboard is drawn.
        BasicTextField(value = imeValue, onValueChange = onIme, modifier = Modifier.size(1.dp).alpha(.01f).focusRequester(focus), textStyle = TextStyle(color = Color.Transparent), keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters, autoCorrect = false, keyboardType = KeyboardType.Text), singleLine = true)
    }
}

@Composable
private fun CrosswordBoard(engine: CrosswordEngine, modifier: Modifier = Modifier) {
    val p = engine.puzzle ?: return
    BoxWithConstraints(modifier.background(Color.White.copy(alpha=.025f), RoundedCornerShape(18.dp)).padding(5.dp), contentAlignment = Alignment.Center) {
        val size = minOf(maxWidth / p.cols, maxHeight / p.rows).coerceAtLeast(15.dp)
        val step = size + 2.dp
        val width = step * p.cols - 2.dp
        val height = step * p.rows - 2.dp
        Box(Modifier.width(width).height(height).horizontalScroll(rememberScrollState()).verticalScroll(rememberScrollState())) {
            Column {
                for (r in 0 until p.rows) {
                    Row {
                        for (c in 0 until p.cols) {
                            val cell = engine.cells.firstOrNull { it.row == r && it.col == c }
                            if (cell == null) Spacer(Modifier.size(size).padding(1.dp))
                            else {
                                val isCurrent = engine.currentCell === cell
                                val word = engine.words.getOrNull(engine.selectedWord)
                                val inSelected = word?.cells?.contains(cell) == true
                                val acrossSolved = cell.across?.let { engine.words[it].solved } == true
                                val downSolved = cell.down?.let { engine.words[it].solved } == true
                                val bg = when {
                                    isCurrent -> Gold
                                    cell.bad || word?.bad == true && inSelected -> Color(0xFF9B3E58)
                                    inSelected -> Color(0xFF425B8B)
                                    acrossSolved || downSolved -> Color(0xFF236B65)
                                    else -> Tile
                                }
                                Box(Modifier.size(size).padding(1.dp).background(bg, RoundedCornerShape((size.value*.16f).dp)).clickable { engine.chooseCell(cell) }, contentAlignment = Alignment.Center) {
                                    if (cell.number > 0) Text("${cell.number}", color = Color.White.copy(alpha=.62f), fontSize = (size.value*.22f).sp, modifier = Modifier.align(Alignment.TopStart).padding(start=2.dp, top=1.dp))
                                    Text(cell.value, color = if (isCurrent) Night else Ink, fontSize = (size.value*.55f).sp, fontWeight = FontWeight.Black, textAlign = TextAlign.Center)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalComposeUiApi::class)
@Composable
private fun Overlay(engine: CrosswordEngine, onContinueAfterWin: (() -> Unit) -> Unit) {
    val name = engine.overlay
    Dialog(onDismissRequest = {
        if (name == "pause") engine.resume()
        else if (name == "words" || name == "howto" || name == "reset") engine.showOverlay("")
    }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().background(Color.Black.copy(alpha=.72f)).padding(20.dp), contentAlignment = Alignment.Center) {
            Surface(color = Panel, shape = RoundedCornerShape(26.dp), modifier = Modifier.fillMaxWidth().heightIn(max = 620.dp)) {
                when (name) {
                    "pause" -> Column(Modifier.padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("ПАУЗА", color = Gold, fontSize = 27.sp, fontWeight = FontWeight.Black)
                        Text("Уровень ${engine.level}  ·  ${engine.wordsSolved} из ${engine.words.size} слов", color = Muted, modifier = Modifier.padding(12.dp))
                        ActionButton("▶   ПРОДОЛЖИТЬ", Modifier.fillMaxWidth(), true) { engine.resume() }
                        Spacer(Modifier.height(10.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            ActionButton("↻  ЗАНОВО", Modifier.weight(1f)) { engine.restart() }
                            ActionButton("⌂  В МЕНЮ", Modifier.weight(1f)) { engine.toMenu() }
                        }
                    }
                    "win" -> Column(Modifier.padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("🎆   🏆   🎆", fontSize = 38.sp)
                        Text("УРОВЕНЬ ПРОЙДЕН!", color = Gold, fontSize = 23.sp, fontWeight = FontWeight.Black, textAlign = TextAlign.Center)
                        Text("${"★".repeat(if (engine.hintsUsed == 0) 3 else if (engine.hintsUsed <= 2) 2 else 1)}${"☆".repeat(if (engine.hintsUsed == 0) 0 else if (engine.hintsUsed <= 2) 1 else 2)}", color = Gold, fontSize = 32.sp, modifier = Modifier.padding(10.dp))
                        Text("Слов разгадано: ${engine.wordsSolved} из ${engine.words.size}\nПодсказок: ${engine.hintsUsed}\nОчки: ${engine.score}", color = Muted, textAlign = TextAlign.Center, lineHeight = 24.sp)
                        Spacer(Modifier.height(20.dp))
                        ActionButton(if (engine.level < engine.levelCount) "▶   СЛЕДУЮЩИЙ УРОВЕНЬ" else "УРОВНИ", Modifier.fillMaxWidth(), true) {
                            val continueGame: () -> Unit = {
                                if (engine.level < engine.levelCount) engine.start(engine.level + 1) else engine.selectLevels()
                            }
                            if (engine.level < engine.levelCount) onContinueAfterWin(continueGame) else continueGame()
                        }
                        Spacer(Modifier.height(8.dp)); ActionButton("▦   ВСЕ УРОВНИ", Modifier.fillMaxWidth()) { engine.selectLevels() }
                    }
                    "words" -> Column(Modifier.fillMaxWidth().heightIn(max = 600.dp).padding(16.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) { Text("ВСЕ СЛОВА", color = Gold, fontWeight = FontWeight.Black, fontSize = 20.sp, modifier = Modifier.weight(1f)); Text("✕", color = Ink, modifier = Modifier.clickable { engine.showOverlay("") }.padding(8.dp)) }
                        LazyColumn {
                            items(engine.words) { w ->
                                Row(Modifier.fillMaxWidth().clickable { engine.chooseWord(w.index); engine.showOverlay("") }.padding(vertical = 9.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Text("${w.number}.", color = Cyan, fontWeight = FontWeight.Bold, modifier = Modifier.width(34.dp))
                                    Column(Modifier.weight(1f)) { Text("${if (w.isAcross) "Горизонтально" else "Вертикально"} · ${w.answer.length} букв", color = Muted, fontSize = 10.sp); Text(w.data.clue, color = Ink, fontSize = 14.sp) }
                                    Text(if (w.solved) "✓" else "", color = Green, fontSize = 18.sp)
                                }
                                Divider(color = Color.White.copy(alpha=.08f))
                            }
                        }
                    }
                    "howto" -> Column(Modifier.padding(22.dp)) {
                        Text("КАК ИГРАТЬ", color = Gold, fontSize = 22.sp, fontWeight = FontWeight.Black)
                        Text("\n1. Нажимайте на клетку, чтобы выбрать слово. Повторное нажатие переключает направление.\n\n2. Вводите буквы с помощью обычной клавиатуры Android.\n\n3. Заполните слово по подсказке. Верные слова отмечаются автоматически.\n\n4. За каждое разгаданное слово начисляются очки. Подсказки открывают случайную букву.\n\nЗаработайте до трёх звёзд — без подсказок!", color = Ink, lineHeight = 22.sp)
                        Spacer(Modifier.height(14.dp)); ActionButton("ПОНЯТНО", Modifier.fillMaxWidth(), true) { engine.showOverlay("") }
                    }
                    "reset" -> Column(Modifier.padding(22.dp)) {
                        Text("СБРОСИТЬ ПРОГРЕСС?", color = Gold, fontWeight = FontWeight.Black, fontSize = 20.sp)
                        Text("Все звёзды, очки и открытые уровни будут удалены.", color = Ink, modifier = Modifier.padding(vertical = 16.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            ActionButton("ОТМЕНА", Modifier.weight(1f)) { engine.showOverlay("") }
                            ActionButton("СБРОСИТЬ", Modifier.weight(1f), true) { engine.resetProgress() }
                        }
                    }
                    else -> Spacer(Modifier.height(1.dp))
                }
            }
        }
    }
}

@Composable
private fun ActionButton(text: String, modifier: Modifier = Modifier, primary: Boolean = false, onClick: () -> Unit) {
    Surface(color = if (primary) Gold else Color(0xFF293455), shape = RoundedCornerShape(15.dp), elevation = if (primary) 5.dp else 1.dp, modifier = modifier.heightIn(min = 46.dp).clickable(onClick = onClick)) {
        Box(Modifier.padding(horizontal = 12.dp, vertical = 10.dp), contentAlignment = Alignment.Center) {
            Text(text, color = if (primary) Color(0xFF241800) else Ink, fontSize = 13.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, maxLines = 2)
        }
    }
}

private fun categoryName(code: String): String = when (code) {
    "animals" -> "ЖИВОТНЫЕ"; "science" -> "НАУКА"; "food" -> "ЕДА"; "nature" -> "ПРИРОДА"; "home" -> "ДОМ"; "sport" -> "СПОРТ"; "art" -> "ИСКУССТВО"; "travel" -> "ПУТЕШЕСТВИЯ"; "profession" -> "ПРОФЕССИИ"; "abstract" -> "РАЗНОЕ"; "body" -> "ТЕЛО"; "geography" -> "ГЕОГРАФИЯ"; else -> code.uppercase()
}
