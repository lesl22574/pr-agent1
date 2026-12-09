#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function shuffle(rng, arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getLevelSpec(index) {
  // 250 levels total (0..249)
  // Progressive grid sizes: 5x5 -> 7x7 -> 9x9 -> 11x11 -> 13x13 -> 14x14
  if (index < 20) {
    return { tier: 0, size: 5, minEq: 2, maxEq: 3, maxNum: 9, maxRes: 36, minBlank: 3, maxBlank: 5, ops: ["+", "-"] };
  }
  if (index < 50) {
    return { tier: 0, size: 7, minEq: 4, maxEq: 5, maxNum: 9, maxRes: 45, minBlank: 5, maxBlank: 7, ops: ["+", "-", "*"] };
  }
  if (index < 85) {
    return { tier: 1, size: 9, minEq: 6, maxEq: 8, maxNum: 12, maxRes: 72, minBlank: 7, maxBlank: 10, ops: ["+", "-", "*", "/"] };
  }
  if (index < 125) {
    return { tier: 2, size: 11, minEq: 8, maxEq: 11, maxNum: 15, maxRes: 100, minBlank: 10, maxBlank: 13, ops: ["+", "-", "*", "/"] };
  }
  if (index < 175) {
    return { tier: 3, size: 13, minEq: 11, maxEq: 14, maxNum: 18, maxRes: 150, minBlank: 13, maxBlank: 17, ops: ["+", "-", "*", "/"] };
  }
  // Final 75 levels: 14x14 (tier 3 for 175..199, tier 4 for 200..249)
  const tier = index < 200 ? 3 : 4;
  return { tier, size: 14, minEq: 13, maxEq: 17, maxNum: 20, maxRes: 200, minBlank: 16, maxBlank: 22, ops: ["+", "-", "*", "/"] };
}

function canPlaceEquation(grid, size, row, col, dir, isFirst) {
  const dr = dir === "down" ? 1 : 0;
  const dc = dir === "across" ? 1 : 0;
  const endR = row + dr * 4;
  const endC = col + dc * 4;
  if (row < 0 || col < 0 || endR >= size || endC >= size) return { ok: false };

  // Cells immediately before start and after end must be empty
  const beforeR = row - dr;
  const beforeC = col - dc;
  if (beforeR >= 0 && beforeC >= 0 && grid[beforeR][beforeC]) return { ok: false };
  const afterR = endR + dr;
  const afterC = endC + dc;
  if (afterR < size && afterC < size && grid[afterR][afterC]) return { ok: false };

  let intersections = 0;
  const perpR = dc;
  const perpC = dr;

  for (let offset = 0; offset < 5; offset += 1) {
    const r = row + dr * offset;
    const c = col + dc * offset;
    const isNumPos = offset === 0 || offset === 2 || offset === 4;
    const existing = grid[r][c];

    if (existing) {
      // Can only intersect at number positions with perpendicular equations
      if (!isNumPos || existing.type !== "num") return { ok: false };
      if (existing.dirs.has(dir)) return { ok: false };
      intersections += 1;
    } else {
      // Non-intersecting cell must not touch occupied cells perpendicularly
      const n1r = r - perpR;
      const n1c = c - perpC;
      if (n1r >= 0 && n1r < size && n1c >= 0 && n1c < size && grid[n1r][n1c]) return { ok: false };
      const n2r = r + perpR;
      const n2c = c + perpC;
      if (n2r >= 0 && n2r < size && n2c >= 0 && n2c < size && grid[n2r][n2c]) return { ok: false };
    }
  }

  if (!isFirst && intersections === 0) return { ok: false };
  return { ok: true, intersections };
}

function placeEquation(grid, row, col, dir) {
  const dr = dir === "down" ? 1 : 0;
  const dc = dir === "across" ? 1 : 0;
  for (let offset = 0; offset < 5; offset += 1) {
    const r = row + dr * offset;
    const c = col + dc * offset;
    const type = offset === 1 ? "op" : (offset === 3 ? "eq" : "num");
    if (!grid[r][c]) {
      grid[r][c] = { type, dirs: new Set([dir]) };
    } else {
      grid[r][c].dirs.add(dir);
    }
  }
}

function generateLayout(rng, size, targetEq) {
  const grid = Array.from({ length: size }, () => Array(size).fill(null));
  const entries = [];

  // Place first equation at a varied position near center or edges
  const firstDir = rng() < 0.5 ? "across" : "down";
  const maxStartR = firstDir === "down" ? size - 5 : size - 1;
  const maxStartC = firstDir === "across" ? size - 5 : size - 1;
  const firstR = randInt(rng, 0, maxStartR);
  const firstC = randInt(rng, 0, maxStartC);
  placeEquation(grid, firstR, firstC, firstDir);
  entries.push({ row: firstR, col: firstC, direction: firstDir });

  // Iteratively add intersecting equations
  for (let step = 1; step < targetEq; step += 1) {
    const candidates = [];
    for (const dir of ["across", "down"]) {
      const maxR = dir === "down" ? size - 5 : size - 1;
      const maxC = dir === "across" ? size - 5 : size - 1;
      for (let r = 0; r <= maxR; r += 1) {
        for (let c = 0; c <= maxC; c += 1) {
          const check = canPlaceEquation(grid, size, r, c, dir, false);
          if (check.ok) {
            candidates.push({ row: r, col: c, direction: dir, intersections: check.intersections });
          }
        }
      }
    }
    if (!candidates.length) break;

    // Prefer single-intersection candidates most of the time so the math solver stays fast and flexible,
    // occasionally allowing double intersections for richer crossword loops
    const single = candidates.filter((c) => c.intersections === 1);
    const pool = (single.length && rng() < 0.78) ? single : candidates;
    const pick = pool[Math.floor(rng() * pool.length)];
    placeEquation(grid, pick.row, pick.col, pick.direction);
    entries.push({ row: pick.row, col: pick.col, direction: pick.direction });
  }

  // Center the bounding box within the size x size grid
  let minR = size, maxR = -1, minC = size, maxC = -1;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (grid[r][c]) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
  }
  const usedH = maxR - minR + 1;
  const usedW = maxC - minC + 1;
  const shiftR = Math.floor((size - usedH) / 2) - minR;
  const shiftC = Math.floor((size - usedW) / 2) - minC;

  return entries.map((e) => ({
    row: e.row + shiftR,
    col: e.col + shiftC,
    direction: e.direction
  }));
}

function evalOp(a, op, b) {
  if (op === "+") return a + b;
  if (op === "-") return a - b;
  if (op === "*") return a * b;
  if (op === "/") return b !== 0 && a % b === 0 ? a / b : null;
  return null;
}

function solveEquationValues(rng, entries, spec) {
  // Build equation cell lists: each eq has [idA, idB, idC]
  const eqCells = entries.map((e) => {
    const dr = e.direction === "down" ? 1 : 0;
    const dc = e.direction === "across" ? 1 : 0;
    return [
      `${e.row},${e.col}`,
      `${e.row + dr * 2},${e.col + dc * 2}`,
      `${e.row + dr * 4},${e.col + dc * 4}`
    ];
  });

  const numbers = {};
  const ops = Array(entries.length).fill(null);
  let nodesVisited = 0;
  const maxNodes = 400;

  // Backtracking solver over equations in order
  function backtrack(eqIdx) {
    if (eqIdx === entries.length) return true;
    nodesVisited += 1;
    if (nodesVisited > maxNodes) return false;
    const [idA, idB, idC] = eqCells[eqIdx];
    const hasA = numbers[idA] !== undefined;
    const hasB = numbers[idB] !== undefined;
    const hasC = numbers[idC] !== undefined;

    const opList = shuffle(rng, spec.ops);
    const candidates = [];

    if (hasA && hasB && hasC) {
      const a = numbers[idA], b = numbers[idB], c = numbers[idC];
      for (const op of opList) {
        if (evalOp(a, op, b) === c) {
          candidates.push({ a, b, c, op });
        }
      }
    } else if (hasA && hasB && !hasC) {
      const a = numbers[idA], b = numbers[idB];
      for (const op of opList) {
        const c = evalOp(a, op, b);
        if (c !== null && c >= 1 && c <= spec.maxRes) {
          candidates.push({ a, b, c, op });
        }
      }
    } else if (hasA && !hasB && hasC) {
      const a = numbers[idA], c = numbers[idC];
      for (const op of opList) {
        let b = null;
        if (op === "+") b = c - a;
        else if (op === "-") b = a - c;
        else if (op === "*") b = a !== 0 && c % a === 0 ? c / a : null;
        else if (op === "/") b = c !== 0 && a % c === 0 ? a / c : null;
        if (b !== null && b >= 1 && b <= spec.maxRes) {
          candidates.push({ a, b, c, op });
        }
      }
    } else if (!hasA && hasB && hasC) {
      const b = numbers[idB], c = numbers[idC];
      for (const op of opList) {
        let a = null;
        if (op === "+") a = c - b;
        else if (op === "-") a = c + b;
        else if (op === "*") a = b !== 0 && c % b === 0 ? c / b : null;
        else if (op === "/") a = c * b;
        if (a !== null && a >= 1 && a <= spec.maxRes) {
          candidates.push({ a, b, c, op });
        }
      }
    } else if (hasA && !hasB && !hasC) {
      const a = numbers[idA];
      for (let tries = 0; tries < 24; tries += 1) {
        const op = opList[tries % opList.length];
        const b = randInt(rng, 1, spec.maxNum);
        const c = evalOp(a, op, b);
        if (c !== null && c >= 1 && c <= spec.maxRes) {
          candidates.push({ a, b, c, op });
        }
      }
    } else if (!hasA && hasB && !hasC) {
      const b = numbers[idB];
      for (let tries = 0; tries < 24; tries += 1) {
        const op = opList[tries % opList.length];
        const a = op === "/" ? b * randInt(rng, 1, Math.max(2, Math.floor(spec.maxRes / Math.max(1, b)))) : randInt(rng, 1, spec.maxNum);
        const c = evalOp(a, op, b);
        if (a >= 1 && a <= spec.maxRes && c !== null && c >= 1 && c <= spec.maxRes) {
          candidates.push({ a, b, c, op });
        }
      }
    } else if (!hasA && !hasB && hasC) {
      const c = numbers[idC];
      for (let tries = 0; tries < 24; tries += 1) {
        const op = opList[tries % opList.length];
        if (op === "+") {
          if (c >= 2) {
            const a = randInt(rng, 1, Math.min(c - 1, spec.maxNum));
            const b = c - a;
            if (b >= 1 && b <= spec.maxRes) candidates.push({ a, b, c, op });
          }
        } else if (op === "-") {
          const b = randInt(rng, 1, spec.maxNum);
          const a = c + b;
          if (a <= spec.maxRes) candidates.push({ a, b, c, op });
        } else if (op === "*") {
          const divs = [];
          for (let d = 1; d <= Math.min(c, spec.maxNum); d += 1) {
            if (c % d === 0 && c / d <= spec.maxRes) divs.push(d);
          }
          if (divs.length) {
            const a = divs[Math.floor(rng() * divs.length)];
            candidates.push({ a, b: c / a, c, op });
          }
        } else if (op === "/") {
          const b = randInt(rng, 1, spec.maxNum);
          const a = c * b;
          if (a <= spec.maxRes) candidates.push({ a, b, c, op });
        }
      }
    } else {
      // None assigned yet (first equation)
      for (let tries = 0; tries < 24; tries += 1) {
        const op = opList[tries % opList.length];
        let a = randInt(rng, 1, spec.maxNum);
        const b = randInt(rng, 1, spec.maxNum);
        if (op === "/") a = b * randInt(rng, 1, spec.maxNum);
        const c = evalOp(a, op, b);
        if (a <= spec.maxRes && c !== null && c >= 1 && c <= spec.maxRes) {
          candidates.push({ a, b, c, op });
        }
      }
    }

    const ordered = shuffle(rng, candidates).slice(0, 10);
    for (const cand of ordered) {
      if (!hasA) numbers[idA] = cand.a;
      if (!hasB) numbers[idB] = cand.b;
      if (!hasC) numbers[idC] = cand.c;
      ops[eqIdx] = cand.op;

      if (backtrack(eqIdx + 1)) return true;

      if (!hasA) delete numbers[idA];
      if (!hasB) delete numbers[idB];
      if (!hasC) delete numbers[idC];
      ops[eqIdx] = null;
    }
    return false;
  }

  if (!backtrack(0)) return null;
  return { numbers, ops };
}

function chooseBlanks(rng, entries, numbers, spec) {
  // Collect all number and operator cell IDs
  const opIds = entries.map((e) => {
    const dr = e.direction === "down" ? 1 : 0;
    const dc = e.direction === "across" ? 1 : 0;
    return `${e.row + dr},${e.col + dc}`;
  });
  const numIds = Object.keys(numbers);

  // Target blank count
  const targetBlanks = Math.min(
    randInt(rng, spec.minBlank, spec.maxBlank),
    Math.floor((numIds.length + opIds.length) * 0.62)
  );

  // Track how many blanks per equation (keep at most 3 blanks per equation so it stays solvable & fun)
  const eqCellSets = entries.map((e) => {
    const dr = e.direction === "down" ? 1 : 0;
    const dc = e.direction === "across" ? 1 : 0;
    return new Set([
      `${e.row},${e.col}`,
      `${e.row + dr},${e.col + dc}`,
      `${e.row + dr * 2},${e.col + dc * 2}`,
      `${e.row + dr * 4},${e.col + dc * 4}`
    ]);
  });
  const eqBlankCounts = Array(entries.length).fill(0);

  // Mix ~75% number blanks and ~25% operator blanks
  const pool = shuffle(rng, [
    ...numIds.map((id) => ({ id, kind: "num" })),
    ...shuffle(rng, opIds).slice(0, Math.max(1, Math.floor(targetBlanks * 0.3))).map((id) => ({ id, kind: "op" }))
  ]);

  const blanks = [];
  for (const item of pool) {
    if (blanks.length >= targetBlanks) break;
    let ok = true;
    for (let i = 0; i < eqCellSets.length; i += 1) {
      if (eqCellSets[i].has(item.id) && eqBlankCounts[i] >= 3) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    blanks.push(item.id);
    for (let i = 0; i < eqCellSets.length; i += 1) {
      if (eqCellSets[i].has(item.id)) eqBlankCounts[i] += 1;
    }
  }
  return blanks;
}

function generateAllLevels(total = 250) {
  const levels = [];
  const seenSignatures = new Set();

  for (let i = 0; i < total; i += 1) {
    const spec = getLevelSpec(i);
    let built = null;

    for (let attempt = 0; attempt < 200; attempt += 1) {
      const rng = mulberry32(10007 + i * 7919 + attempt * 104729);
      const targetEq = randInt(rng, spec.minEq, spec.maxEq);
      const entries = generateLayout(rng, spec.size, targetEq);
      if (entries.length < spec.minEq) continue;

      const sig = `${spec.size}:` + entries
        .map((e) => `${e.row},${e.col},${e.direction[0]}`)
        .sort()
        .join("|");
      // Encourage unique layouts across levels (allow fallback after 80 attempts for 5x5)
      if (attempt < 80 && seenSignatures.has(sig)) continue;

      const solved = solveEquationValues(rng, entries, spec);
      if (!solved) continue;

      const blanks = chooseBlanks(rng, entries, solved.numbers, spec);
      if (blanks.length < 2) continue;

      seenSignatures.add(sig);
      built = {
        tier: spec.tier,
        size: spec.size,
        entries: entries.map((e) => [e.row, e.col, e.direction === "across" ? "a" : "d"]),
        numbers: solved.numbers,
        ops: solved.ops,
        blanks
      };
      break;
    }

    if (!built) {
      throw new Error(`Failed to generate level ${i + 1}`);
    }
    levels.push(built);
  }

  return levels;
}

const levels = generateAllLevels(250);

// Validate every single level
for (let i = 0; i < levels.length; i += 1) {
  const lvl = levels[i];
  for (let eIdx = 0; eIdx < lvl.entries.length; eIdx += 1) {
    const [r, c, d] = lvl.entries[eIdx];
    const dr = d === "d" ? 1 : 0;
    const dc = d === "a" ? 1 : 0;
    const a = lvl.numbers[`${r},${c}`];
    const b = lvl.numbers[`${r + dr * 2},${c + dc * 2}`];
    const res = lvl.numbers[`${r + dr * 4},${c + dc * 4}`];
    const op = lvl.ops[eIdx];
    if (evalOp(a, op, b) !== res) {
      throw new Error(`Validation failed on level ${i + 1}, eq ${eIdx}`);
    }
  }
}

const sizeCounts = {};
const uniqueLayouts = new Set();
for (const lvl of levels) {
  sizeCounts[lvl.size] = (sizeCounts[lvl.size] || 0) + 1;
  uniqueLayouts.add(`${lvl.size}:` + lvl.entries.map((e) => e.join(",")).sort().join("|"));
}

const outPath = path.join(__dirname, "levels.js");
const header = "/* 250 заранее рассчитанных уровней с динамической сеткой (от 5×5 до 14×14). */\n";
const body = "window.MATH_CROSSWORD_LEVELS = [\n" + levels.map((l) => "  " + JSON.stringify(l)).join(",\n") + "\n];\n";
fs.writeFileSync(outPath, header + body, "utf8");

console.log("Generated 250 levels successfully!");
console.log("Grid size distribution:", sizeCounts);
console.log("Unique layouts:", uniqueLayouts.size, "/ 250");
