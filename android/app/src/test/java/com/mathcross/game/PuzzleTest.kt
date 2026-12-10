package com.mathcross.game

import org.junit.Assert.*
import org.junit.Test

class PuzzleTest {
    private fun puzzle(op: String, a: String, b: String, c: String): Puzzle = Puzzle(
        5, 0, listOf(Entry(0, 0, false)),
        mapOf("0,0" to a, "0,1" to op, "0,2" to b, "0,3" to "=", "0,4" to c),
        listOf("0,0", "0,2", "0,4")
    )
    @Test fun acceptsAlternateSolution() {
        assertTrue(puzzle("+", "1", "2", "3").invalid(mapOf("0,0" to "2", "0,2" to "1")).isEmpty())
    }
    @Test fun highlightsWrongEquation() {
        assertEquals(setOf("0,0", "0,2", "0,4"), puzzle("-", "8", "3", "4").invalid(emptyMap()))
    }
    @Test fun divisionMustBeExact() {
        assertFalse(puzzle("/", "7", "2", "3").invalid(emptyMap()).isEmpty())
        assertTrue(puzzle("/", "8", "2", "4").invalid(emptyMap()).isEmpty())
    }
    @Test fun divisionByZeroIsRejected() {
        assertFalse(puzzle("/", "0", "0", "0").invalid(emptyMap()).isEmpty())
    }
    @Test fun verticalCoordinates() {
        assertEquals(listOf("1,2", "2,2", "3,2", "4,2", "5,2"), Entry(1, 2, true).ids())
    }
}
