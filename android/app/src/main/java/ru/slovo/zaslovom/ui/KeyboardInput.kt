package ru.slovo.zaslovom.ui

import android.content.Context
import android.view.View
import android.view.inputmethod.InputMethodManager
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.unit.sp
import ru.slovo.zaslovom.game.GameEngine

/**
 * Управление клавиатурой Android через InputMethodManager —
 * без экспериментальных API Compose, работает на всех версиях.
 */
class KeyboardController(
    private val view: View,
    context: Context
) {
    private val imm: InputMethodManager? =
        context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager

    fun show() {
        view.post {
            if (!view.hasWindowFocus()) return@post
            imm?.showSoftInput(view, InputMethodManager.SHOW_IMPLICIT)
        }
    }

    fun hide() {
        imm?.hideSoftInputFromWindow(view.windowToken, 0)
    }
}

/**
 * Невидимое поле ввода — «мост» между игрой и клавиатурой Android.
 *
 * Экранной клавиатуры в игре нет: игрок пользуется обычной клавиатурой
 * Android (ЙЦУКЕН или той, что выбрана в системе). Каждая введённая
 * буква сразу уходит в игровое поле, после чего строка очищается,
 * поэтому буфер всегда пустой. Нажатие Backspace (строка пустая и
 * остаётся пустой) тоже доходит до игры.
 */
@Composable
fun KeyboardInput(
    engine: GameEngine,
    focusRequester: FocusRequester,
    keyboard: KeyboardController,
    modifier: Modifier = Modifier,
    paused: Boolean = false
) {
    var field by remember { mutableStateOf(TextFieldValue("")) }

    // клавиатура открывается, когда игра идёт, и прячется на паузе
    LaunchedEffect(engine.running, engine.level, paused) {
        if (engine.running && !paused) {
            focusRequester.requestFocus()
            keyboard.show()
        } else {
            keyboard.hide()
        }
    }

    BasicTextField(
        value = field,
        onValueChange = { newValue ->
            handleInput(engine, field.text, newValue.text)
            // очищаем буфер: поле всегда пустое
            field = TextFieldValue("")
        },
        modifier = modifier.focusRequester(focusRequester),
        textStyle = TextStyle(color = Color.Transparent, fontSize = 1.sp),
        cursorBrush = SolidColor(Color.Transparent),
        keyboardOptions = KeyboardOptions(
            keyboardType = KeyboardType.Text,
            capitalization = KeyboardCapitalization.Characters,
            autoCorrect = false,
            imeAction = ImeAction.Done
        ),
        keyboardActions = KeyboardActions(
            onDone = {
                engine.nextWord()
                keyboard.show()
            }
        ),
        singleLine = true
    )
}

/**
 * Сравнивает старое и новое содержимое поля и превращает разницу
 * в действия игры: новая буква → ввод, строка стала короче → Backspace.
 */
private fun handleInput(engine: GameEngine, old: String, new: String) {
    when {
        new.length > old.length -> {
            new.substring(old.length).forEach { ch ->
                if (ch.isLetter()) engine.typeLetter(ch)
            }
        }
        new.length < old.length -> engine.backspace()
        new.isEmpty() && old.isEmpty() -> {
            // Backspace в пустом поле: клавиатура ничего не меняет,
            // поэтому ловим это отдельным вызовом из клавиши «⌫» системной панели
            engine.backspace()
        }
        new.isNotEmpty() -> {
            // тот же символ ввели повторно — заменяем букву в клетке
            engine.backspace()
            new.takeLast(1).forEach { ch -> if (ch.isLetter()) engine.typeLetter(ch) }
        }
    }
}

/** Контроллер клавиатуры, привязанный к текущему окну. */
@Composable
fun rememberKeyboardController(): KeyboardController {
    val view = LocalView.current
    val context = LocalContext.current
    return remember(view, context) { KeyboardController(view, context) }
}
