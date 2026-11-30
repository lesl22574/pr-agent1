package ru.slovo.zaslovom.data

/**
 * Русские тексты интерфейса — перенос game/js/locale-ru.js.
 */
object Texts {

    const val GAME_TITLE = "СЛОВО ЗА СЛОВОМ"
    const val TAGLINE = "Кроссворды · 130 уровней"

    const val PLAY = "Играть"
    const val CONTINUE = "Продолжить"
    const val LEVELS = "Уровни"
    const val HOW_TO = "Как играть"
    const val NEXT_LEVEL = "Следующий уровень"
    const val RETRY = "Заново"
    const val AGAIN = "Повторить"
    const val TO_MENU = "В меню"
    const val CLOSE = "Закрыть"
    const val OK = "Понятно"
    const val BACK = "Назад"

    const val HINT = "Подсказка"
    const val ALL_WORDS = "Все слова"
    const val PAUSE = "Пауза"
    const val RESUME = "Продолжить"
    const val RESTART = "Начать уровень заново"
    const val RESET = "Сбросить прогресс"
    const val RESET_CONFIRM = "Сбросить весь прогресс: уровни, звёзды и очки?"
    const val YES = "Да, сбросить"
    const val NO = "Отмена"
    const val PROGRESS_RESET = "Прогресс сброшен"

    const val LEVEL = "Уровень"
    const val THEME = "Тема"
    const val TIME = "Время"
    const val WORDS = "Слова"
    const val SCORE = "Очки"
    const val STARS = "Звёзды"

    const val ACROSS = "По горизонтали"
    const val DOWN = "По вертикали"
    const val ACROSS_SHORT = "гориз."
    const val DOWN_SHORT = "вертик."

    const val LEVEL_SELECT = "Выберите уровень"
    const val COMPLETED = "Пройдено"

    const val GAME_OVER = "Время вышло!"
    const val GAME_OVER_TEXT = "Попробуйте ещё раз — в этот раз получится быстрее."
    const val WIN = "Уровень пройден!"
    const val WIN_ALL = "Все 130 уровней пройдены!"
    const val WIN_ALL_TEXT = "Вы настоящий мастер слов. Невероятный результат!"
    const val TIME_SPENT = "Затрачено времени"
    const val HINTS_USED = "Использовано подсказок"
    const val BONUS_TIME = "Бонус времени"
    const val NEW_RECORD = "Новый рекорд!"
    const val STARS_GOT = "Получено звёзд"
    const val NO_HINTS = "Подсказки закончились"
    const val WORD_SOLVED = "Есть!"
    const val WRONG_WORD = "Не подходит"
    const val GREAT = "Отлично!"
    const val CONTINUE_HINT = "Нажмите на клетку и вводите буквы"
    const val OFFLINE = "Офлайн-режим"

    /** Порядок уровней открывается последовательно. */
    fun wordsWord(n: Int): String = plural(n, "слово", "слова", "слов")

    fun lettersWord(n: Int): String = plural(n, "буква", "буквы", "букв")

    fun lettersCount(n: Int): String = "$n ${lettersWord(n)}"

    /** Русские склонения: 1 слово, 2 слова, 5 слов. */
    fun plural(n: Int, one: String, few: String, many: String): String {
        val n10 = n % 10
        val n100 = n % 100
        return when {
            n10 == 1 && n100 != 11 -> one
            n10 in 2..4 && n100 !in 11..14 -> few
            else -> many
        }
    }

    val CATEGORIES: Map<String, String> = mapOf(
        "animals" to "Животные",
        "nature" to "Природа",
        "food" to "Еда",
        "home" to "Дом и быт",
        "tech" to "Техника",
        "science" to "Наука",
        "transport" to "Транспорт",
        "sport" to "Спорт",
        "jobs" to "Профессии",
        "clothes" to "Одежда",
        "art" to "Искусство",
        "city" to "Город",
        "abstract" to "Общие слова"
    )

    fun category(code: String): String = CATEGORIES[code] ?: code

    /** Инструкция «Как играть» (game/js/locale-ru.js → howto.steps). */
    val HOW_TO_STEPS: List<String> = listOf(
        "Нажмите на любую клетку кроссворда — выбранное слово подсветится, " +
            "а его определение появится внизу.",
        "Вводите буквы с клавиатуры Android: буквы встают по порядку — клетка за клеткой.",
        "Кнопка «↔» в панели определения переключает на следующее слово. " +
            "Повторное нажатие на клетку меняет направление слова.",
        "Как только слово собрано верно, оно закрывается зелёным и приносит бонус времени.",
        "Кнопка «Подсказка» открывает одну букву. Чем меньше подсказок — " +
            "тем больше звёзд за уровень!",
        "Уровни открываются по порядку: закончите один — откроется следующий. Всего их 130."
    )

    /** Подсказки-советы в меню (game/js/locale-ru.js → tips). */
    val TIPS: List<String> = listOf(
        "Короткие слова — обычно самые простые. Начните с них!",
        "Если слово не подходит — проверьте, нет ли опечатки: буквы можно переписать.",
        "Пересечения — лучшие подсказки: буква на перекрёстке принадлежит сразу двум словам.",
        "Кнопка «Все слова» показывает список определений — удобно, если застряли.",
        "Совет: включайте звук — так интереснее!"
    )
}
