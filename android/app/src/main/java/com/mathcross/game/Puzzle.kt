package com.mathcross.game

/** Pure Kotlin model; tokens keep identity even when their values are equal. */
data class Entry(val row: Int, val col: Int, val down: Boolean) {
    fun ids() = (0..4).map { "${row + if (down) it else 0},${col + if (down) 0 else it}" }
}
data class Puzzle(
    val size: Int,
    val tier: Int,
    val entries: List<Entry>,
    val cells: Map<String, String>,
    val blanks: List<String>
) {
    fun invalid(placements: Map<String, String>): Set<String> {
        val values = cells + placements
        return entries.flatMap { entry ->
            val ids = entry.ids()
            val a = values[ids[0]]?.toIntOrNull()
            val b = values[ids[2]]?.toIntOrNull()
            val c = values[ids[4]]?.toIntOrNull()
            val valid = a != null && b != null && c != null && when (values[ids[1]]) {
                "+" -> a + b == c
                "-" -> a - b == c
                "*" -> a * b == c
                "/" -> b != 0 && a == b * c
                else -> false
            }
            if (valid) emptyList() else ids.filter { it in blanks }
        }.toSet()
    }
}

fun display(value: String) = when (value) {
    "*" -> "×"
    "/" -> "÷"
    "-" -> "−"
    else -> value
}
