package com.mathcross.game

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.yandex.mobile.ads.banner.AdSize
import com.yandex.mobile.ads.banner.BannerAdView
import com.yandex.mobile.ads.common.AdRequest
import com.yandex.mobile.ads.common.MobileAds

private val Ink = Color(0xFF25435F)
private val Mint = Color(0xFF45C7B0)

class MainActivity : ComponentActivity() {
    private lateinit var game: GameState
    private lateinit var ads: GameAds
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        game = GameState(this)
        MobileAds.initialize(this) {}
        ads = GameAds(this)
        setContent {
            MaterialTheme(colors = lightColors(primary = Mint, onPrimary = Ink, background = Color(0xFFF0F5FA))) {
                GameScreen(game, ads)
            }
        }
    }
    override fun onPause() { game.save(); super.onPause() }
    override fun onDestroy() { ads.destroy(); super.onDestroy() }
}

@Composable
private fun GameScreen(game: GameState, ads: GameAds) {
    var help by remember { mutableStateOf(false) }
    var levels by remember { mutableStateOf(false) }
    var restart by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colors.background)) {
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(12.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                Column {
                    Text("Math Cross", fontSize = 25.sp, color = Ink, fontWeight = FontWeight.Bold)
                    Text("математический кроссворд", fontSize = 11.sp, color = Ink)
                }
                TextButton(onClick = { levels = true }) { Text("${game.index + 1} / ${game.levels.size}") }
                TextButton(onClick = { help = true }) { Text("?") }
            }
            Card(shape = RoundedCornerShape(18.dp), elevation = 1.dp) {
                Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    val difficulty = listOf("Начальный", "Лёгкий", "Средний", "Сложный", "Мастер")[game.puzzle.tier]
                    Text("УРОВЕНЬ ${game.index + 1} · $difficulty", color = Ink, fontSize = 12.sp)
                    Text("Соберите все примеры", color = Ink, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    LinearProgressIndicator(game.placements.size.toFloat() / game.tokens.size, Modifier.fillMaxWidth())
                    Text("Заполнено ${game.placements.size} из ${game.tokens.size} · Ходов: ${game.moves}", fontSize = 12.sp, color = Ink)
                    Board(game)
                }
            }
            Text(if (game.instant) "Верные элементы закрепляются сразу" else "Заполните поле и нажмите «Проверить»", color = Ink, fontSize = 12.sp)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = { game.check() }, enabled = !game.solved && game.placements.size == game.tokens.size, modifier = Modifier.weight(1f)) { Text("Проверить") }
                OutlinedButton(onClick = { restart = true }, modifier = Modifier.weight(1f)) { Text("Заново") }
            }
            if (game.errors.isNotEmpty()) Text("Сверьте подсвеченные ячейки", color = Color(0xFFAF394F))
            Card(shape = RoundedCornerShape(16.dp), elevation = 1.dp) {
                Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Набор элементов", color = Ink, fontWeight = FontWeight.Bold)
                    Text("Выберите элемент, затем ячейку. Нажмите заполненную ячейку, чтобы перенести элемент.", fontSize = 12.sp, color = Ink)
                    val available = game.order.filter { it !in game.placements.values }
                    val columns = ((LocalConfiguration.current.screenWidthDp - 48) / 52).coerceAtLeast(1)
                    available.chunked(columns).forEach { row ->
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            row.forEach { token ->
                                Tile(display(game.tokens[token]), game.selected == token, false, Modifier.size(46.dp), "Элемент ${display(game.tokens[token])}") {
                                    if (!game.solved) game.selected = if (game.selected == token) null else token
                                }
                            }
                        }
                    }
                    if (available.isEmpty()) Text("Все элементы на поле", fontSize = 12.sp)
                    if (game.selected in game.placements.values) TextButton(onClick = { game.returnSelected() }) { Text("Вернуть выбранный элемент") }
                }
            }
            TextButton(onClick = { restart = true }) {
                Text("Режим: " + if (game.instant) "после каждого хода" else "проверка в финале")
            }
        }
        Banner()
    }
    if (help) AlertDialog(onDismissRequest = { help = false }, title = { Text("Как играть") }, text = {
        Text("Расставьте числа и знаки так, чтобы примеры по горизонтали и вертикали были верными. Знаки равенства уже на месте.\n\nНажмите элемент в наборе, затем свободную ячейку. Для перестановки выберите заполненную ячейку, а затем другую.\n\nВ режиме проверки в финале принимается любое математически верное решение.")
    }, confirmButton = { TextButton(onClick = { help = false }) { Text("Понятно") } })
    if (restart) AlertDialog(onDismissRequest = { restart = false }, title = { Text("Начать заново?") }, text = { Text("Текущая расстановка будет сброшена. Можно также переключить режим проверки.") }, confirmButton = {
        TextButton(onClick = { game.reset(); restart = false }) { Text("Заново") }
    }, dismissButton = { Row {
        TextButton(onClick = { game.toggleMode(); restart = false }) { Text("Сменить режим") }
        TextButton(onClick = { restart = false }) { Text("Отмена") }
    } })
    if (levels) AlertDialog(onDismissRequest = { levels = false }, title = { Text("Уровни") }, text = {
        Column(Modifier.heightIn(max = 360.dp).verticalScroll(rememberScrollState())) {
            (0..game.unlocked).forEach { index ->
                TextButton(onClick = {
                    levels = false
                    if (index != game.index) {
                        if (game.solved) ads.betweenLevels { game.load(index) } else game.load(index)
                    }
                }) { Text("${if (index < game.unlocked) "✓ " else ""}Уровень ${index + 1}") }
            }
        }
    }, confirmButton = { TextButton(onClick = { levels = false }) { Text("Закрыть") } })
    if (game.solved) AlertDialog(onDismissRequest = {}, title = { Text("Блестящая работа!") }, text = {
        Text(if (game.index == game.levels.lastIndex) "Все 250 уровней пройдены!" else "Все строки и столбцы сложились в верные примеры. Ходов: ${game.moves}.")
    }, confirmButton = {
        TextButton(onClick = {
            ads.betweenLevels { game.load(if (game.index == game.levels.lastIndex) 0 else game.index + 1) }
        }) { Text(if (game.index == game.levels.lastIndex) "Сначала" else "Следующий уровень") }
    }, dismissButton = { TextButton(onClick = { game.reset() }) { Text("Повторить") } })
}

@Composable
private fun Board(game: GameState) {
    BoxWithConstraints(Modifier.fillMaxWidth()) {
        val cellSize = maxWidth / game.puzzle.size
        Column {
            repeat(game.puzzle.size) { row ->
                Row {
                    repeat(game.puzzle.size) { col ->
                        val id = "$row,$col"
                        val value = game.puzzle.cells[id]
                        if (value == null) Spacer(Modifier.size(cellSize)) else {
                            val blank = id in game.puzzle.blanks
                            val token = game.placements[id]
                            val text = if (blank) token?.let { game.tokens[it] } ?: "" else value
                            Tile(display(text), token != null && game.selected == token, id in game.errors,
                                Modifier.size(cellSize).padding(1.dp),
                                "Строка ${row + 1}, столбец ${col + 1}: ${if (text.isEmpty()) "пусто" else display(text)}",
                                enabled = blank && !game.locked(id) && !game.solved,
                                given = !blank || game.locked(id)) { game.place(id) }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun Tile(text: String, selected: Boolean, error: Boolean, modifier: Modifier, description: String,
                 enabled: Boolean = true, given: Boolean = false, onClick: () -> Unit) {
    val color = when { error -> Color(0xFFFFDDE4); selected -> Mint; given -> Color(0xFFEAF4F0); else -> Color(0xFFE0ECFF) }
    BoxWithConstraints(modifier.background(color, RoundedCornerShape(4.dp))
        .border(1.dp, if (selected) Mint else Color(0xFF91A9BF), RoundedCornerShape(4.dp))
        .clickable(enabled = enabled, onClick = onClick)
        .semantics { contentDescription = description }, contentAlignment = Alignment.Center) {
        Text(text, color = Ink, fontWeight = FontWeight.Bold, fontSize = (maxWidth.value * if (text.length >= 3) 0.32f else 0.44f).coerceIn(8f, 24f).sp, maxLines = 1)
    }
}

@Composable
private fun Banner() {
    val context = androidx.compose.ui.platform.LocalContext.current
    val banner = remember { BannerAdView(context) }
    DisposableEffect(banner) { onDispose { banner.destroy() } }
    Box(Modifier.fillMaxWidth().height(50.dp), contentAlignment = Alignment.Center) {
        AndroidView(factory = {
            banner.apply {
                setAdUnitId(BuildConfig.BANNER_AD_UNIT_ID)
                setAdSize(AdSize.BANNER_320x50)
                loadAd(AdRequest.Builder().build())
            }
        }, modifier = Modifier.width(320.dp).height(50.dp))
    }
}
