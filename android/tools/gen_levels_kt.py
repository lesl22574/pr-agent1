#!/usr/bin/env python3
# ============================================================
#  Генератор Kotlin-данных уровней для Android-версии игры
#  «Слово за словом».
#
#  Читает web-версию  game/js/levels.js  и создаёт
#  app/src/main/java/ru/slovo/zaslovom/data/Levels.kt
#
#  Запуск (из папки android):
#      python3 tools/gen_levels_kt.py
#
#  Скрипт ничего не меняет в web-версии — он только читает.
# ============================================================
import json
import os
import re
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ANDROID_DIR = os.path.dirname(HERE)
REPO_DIR = os.path.dirname(ANDROID_DIR)
LEVELS_JS = os.path.join(REPO_DIR, 'game', 'js', 'levels.js')
OUT_KT = os.path.join(
    ANDROID_DIR, 'app', 'src', 'main', 'java',
    'ru', 'slovo', 'zaslovom', 'data', 'Levels.kt'
)

# Сколько уровней попадает в одну функцию: так каждая функция
# остаётся далеко ниже лимита JVM на размер метода (64 КБ).
CHUNK = 10


def load_levels():
    """Вытаскивает window.LEVELS из levels.js через node."""
    script = (
        "global.window={};"
        "require(process.argv[1]);"
        "process.stdout.write(JSON.stringify(window.LEVELS));"
    )
    raw = subprocess.check_output(['node', '-e', script, LEVELS_JS])
    return json.loads(raw.decode('utf-8'))


def kstr(value):
    """Строковый литерал Kotlin."""
    out = value.replace('\\', '\\\\').replace('"', '\\"')
    out = out.replace('$', '\\$')
    return '"' + out + '"'


def fmt_word(w, level_no):
    if w.get('dir') not in ('a', 'd'):
        raise ValueError('level %s: bad dir %r' % (level_no, w.get('dir')))
    text = w['w']
    if not re.match(r'^[А-ЯЁ]+$', text):
        raise ValueError('level %s: bad word %r' % (level_no, text))
    for ch in (text, w['q']):
        if '"' in ch or '\\' in ch or '$' in ch:
            raise ValueError('level %s: unsupported char in %r' % (level_no, ch))
    across = 'true' if w['dir'] == 'a' else 'false'
    return '            WordSpec(%s, %s, %d, %d, %s, %s)' % (
        kstr(text), kstr(w['q']), w['r'], w['c'], across, kstr(w['cat'])
    )


def fmt_level(lv):
    no = lv['n']
    words = ',\n'.join(fmt_word(w, no) for w in lv['words'])
    theme = ', '.join(kstr(t) for t in lv.get('theme', []))
    if lv.get('reveal'):
        raise ValueError('level %s: reveal не поддерживается сборкой' % no)
    return (
        '        LevelSpec(\n'
        '            number = %d, difficulty = %d, rows = %d, cols = %d, time = %d,\n'
        '            theme = listOf(%s),\n'
        '            words = listOf(\n%s\n            )\n'
        '        )' % (no, lv['d'], lv['rows'], lv['cols'], lv['time'], theme, words)
    )


def main():
    data = load_levels()
    levels = data['ru']
    total = data['total']

    parts = []
    parts.append('''package ru.slovo.zaslovom.data

/*
 * Данные 130 уровней: сетки, слова, определения, темы.
 *
 * ФАЙЛ СГЕНЕРИРОВАН АВТОМАТИЧЕСКИ (tools/gen_levels_kt.py) из
 * game/js/levels.js — web-версии игры. Править вручную не нужно:
 * поменяйте уровни в web-версии и запустите генератор заново.
 */

/** Одно слово уровня. */
data class WordSpec(
    val text: String,
    val clue: String,
    val row: Int,
    val col: Int,
    val across: Boolean,
    val category: String
)

/** Описание уровня: размер поля, лимит времени, темы и слова. */
data class LevelSpec(
    val number: Int,
    val difficulty: Int,
    val rows: Int,
    val cols: Int,
    val time: Int,
    val theme: List<String>,
    val words: List<WordSpec>
)

object Levels {

    /** Всего уровней в игре. */
    const val TOTAL = %d

    /** Все уровни по порядку (индекс 0 — уровень 1). */
    val all: List<LevelSpec> = chunks()

    /** Уровень по номеру (1..TOTAL) или null, если номера нет. */
    fun get(number: Int): LevelSpec? = all.getOrNull(number - 1)
''' % total)

    chunk_count = (len(levels) + CHUNK - 1) // CHUNK
    chunk_list = ' +\n        '.join('levelChunk%d()' % (i + 1) for i in range(chunk_count))
    parts.append('''
    private fun chunks(): List<LevelSpec> =
        %s
''' % chunk_list)

    for i in range(0, len(levels), CHUNK):
        chunk = levels[i:i + CHUNK]
        parts.append('\n    private fun levelChunk%d(): List<LevelSpec> = listOf(\n' % (i // CHUNK + 1))
        parts.append(',\n'.join(fmt_level(lv) for lv in chunk))
        parts.append('\n    )\n')

    parts.append('}\n')

    text = ''.join(parts)
    os.makedirs(os.path.dirname(OUT_KT), exist_ok=True)
    with open(OUT_KT, 'w', encoding='utf-8') as fh:
        fh.write(text)

    words = sum(len(lv['words']) for lv in levels)
    print('уровней: %d, слов: %d' % (len(levels), words))
    print('записано: %s (%d КБ)' % (OUT_KT, len(text.encode('utf-8')) // 1024))


if __name__ == '__main__':
    main()
