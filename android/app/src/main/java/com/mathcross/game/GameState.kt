package com.mathcross.game

import android.content.Context
import androidx.compose.runtime.*
import org.json.JSONArray
import org.json.JSONObject

class GameState(context: Context) {
    private val prefs = context.getSharedPreferences("math_cross", Context.MODE_PRIVATE)
    val levels: List<Puzzle> = JSONArray(context.assets.open("levels.json").bufferedReader().use { it.readText() }).let { array ->
        (0 until array.length()).map { parse(array.getJSONObject(it)) }
    }
    var unlocked by mutableStateOf(prefs.getInt("unlocked", 0).coerceIn(levels.indices))
        private set
    var index by mutableStateOf(prefs.getInt("level", 0).coerceIn(0, unlocked))
        private set
    var selected by mutableStateOf<Int?>(null)
    val placements = mutableStateMapOf<String, Int>()
    var errors by mutableStateOf(emptySet<String>())
    var solved by mutableStateOf(false)
        private set
    var moves by mutableStateOf(0)
        private set
    var instant by mutableStateOf(prefs.getBoolean("instant", false))
        private set
    val puzzle get() = levels[index]
    val tokens get() = puzzle.blanks.map { puzzle.cells.getValue(it) }
    var order by mutableStateOf(tokens.indices.shuffled())
        private set
    init {
        val saved = runCatching { JSONObject(prefs.getString("placements", "{}") ?: "{}") }.getOrDefault(JSONObject())
        saved.keys().forEach { id ->
            val token = saved.optInt(id, -1)
            if (id in puzzle.blanks && token in tokens.indices && token !in placements.values) placements[id] = token
        }
        moves = prefs.getInt("moves", 0)
        solved = placements.size == tokens.size && puzzle.invalid(values()).isEmpty()
    }
    fun values() = placements.mapValues { tokens[it.value] }
    fun locked(id: String) = instant && placements[id]?.let { tokens[it] == puzzle.cells[id] } == true
    fun place(id: String) {
        if (solved || locked(id)) return
        errors = emptySet()
        val token = selected
        if (token == null) {
            selected = placements[id]
            return
        }
        if (instant && tokens[token] != puzzle.cells[id]) {
            errors = setOf(id)
            return
        }
        val origin = placements.entries.firstOrNull { it.value == token }?.key
        val displaced = placements.remove(id)
        if (origin != null) {
            placements.remove(origin)
            if (displaced != null && displaced != token) placements[origin] = displaced
        }
        placements[id] = token
        selected = null
        moves++
        if (instant && placements.size == tokens.size) check()
        save()
    }
    fun returnSelected() {
        val id = placements.entries.firstOrNull { it.value == selected }?.key ?: return
        if (locked(id) || solved) return
        placements.remove(id)
        selected = null
        errors = emptySet()
        moves++
        save()
    }
    fun check() {
        if (placements.size != tokens.size || solved) return
        errors = puzzle.invalid(values())
        if (errors.isEmpty()) {
            solved = true
            unlocked = maxOf(unlocked, (index + 1).coerceAtMost(levels.lastIndex))
        }
        save()
    }
    fun load(next: Int) {
        if (next !in 0..unlocked) return
        index = next
        reset()
    }
    fun reset() {
        placements.clear(); selected = null; errors = emptySet(); solved = false; moves = 0
        order = tokens.indices.shuffled()
        save()
    }
    fun toggleMode() {
        instant = !instant
        reset()
    }
    fun save() {
        prefs.edit().putInt("level", index).putInt("unlocked", unlocked)
            .putInt("moves", moves).putBoolean("instant", instant)
            .putString("placements", JSONObject(placements.toMap()).toString()).apply()
    }
    private fun parse(raw: JSONObject): Puzzle {
        val numbers = raw.getJSONObject("numbers")
        val cells = mutableMapOf<String, String>()
        numbers.keys().forEach { cells[it] = numbers.getInt(it).toString() }
        val entries = raw.getJSONArray("entries").let { list ->
            (0 until list.length()).map { i ->
                val e = list.getJSONArray(i)
                Entry(e.getInt(0), e.getInt(1), e.getString(2) == "d").also {
                    cells[it.ids()[1]] = raw.getJSONArray("ops").getString(i)
                    cells[it.ids()[3]] = "="
                }
            }
        }
        val blanks = raw.getJSONArray("blanks").let { list -> (0 until list.length()).map { list.getString(it) } }
        return Puzzle(raw.getInt("size"), raw.getInt("tier"), entries, cells, blanks)
    }
}
