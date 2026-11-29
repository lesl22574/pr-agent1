/* ============================================================
   ГЕНЕРАТОР КРОССВОРДОВ
   Собирает "американский" кроссворд: все буквы принадлежат
   словам, каждое слово пересекается минимум с одним другим,
   между параллельными словами всегда есть пустая клетка.
   ============================================================ */
(function () {
  'use strict';

  /* Быстрый детерминированный ГПСЧ (mulberry32) */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rand) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  const MAX_DIM = 16;   // максимальный размер сетки
  const MIN_WORDS = 8;  // минимально допустимое число слов в сетке

  /* Попытка собрать сетку из набора слов. Возвращает сетку или null. */
  function attempt(words, rand, opts) {
    const R = MAX_DIM, C = MAX_DIM;
    const cells = new Array(R * C).fill(null);
    const placed = [];
    const maxWords = opts.maxWords || 40;

    const at = (r, c) => (r < 0 || c < 0 || r >= R || c >= C) ? undefined : cells[r * C + c];

    /* Проверка возможности поставить слово. Возвращает число пересечений или -1. */
    function check(w, r, c, dir) {
      const dr = dir === 'across' ? 0 : 1;
      const dc = dir === 'across' ? 1 : 0;
      const pr = dir === 'across' ? 1 : 0;   // перпендикулярное смещение
      const pc = dir === 'across' ? 0 : 1;
      const endR = r + dr * (w.length - 1), endC = c + dc * (w.length - 1);
      if (r < 0 || c < 0 || endR >= R || endC >= C) return -1;

      // клетка до начала и после конца должны быть свободны
      if (at(r - dr, c - dc)) return -1;
      if (at(endR + dr, endC + dc)) return -1;

      let cross = 0;
      for (let i = 0; i < w.length; i++) {
        const rr = r + dr * i, cc = c + dc * i, cell = at(rr, cc);
        if (cell) {
          if (cell.ch !== w[i]) return -1;
          // уже есть слово в этом же направлении -> наложение запрещено
          if (dir === 'across' ? cell.a : cell.d) return -1;
          cross++;
        } else {
          // соседи по перпендикуляру должны быть пусты (иначе склеятся слова)
          if (at(rr - pr, cc - pc)) return -1;
          if (at(rr + pr, cc + pc)) return -1;
        }
      }
      return cross;
    }

    function place(entry, r, c, dir) {
      const dr = dir === 'across' ? 0 : 1;
      const dc = dir === 'across' ? 1 : 0;
      for (let i = 0; i < entry.w.length; i++) {
        const rr = r + dr * i, cc = c + dc * i;
        let cell = cells[rr * C + cc];
        if (!cell) { cell = cells[rr * C + cc] = { ch: entry.w[i], a: false, d: false }; }
        if (dir === 'across') cell.a = true; else cell.d = true;
      }
      placed.push({ w: entry.w, clue: entry.clue, cat: entry.cat, r: r, c: c, dir: dir });
    }

    // Первое слово — самое длинное, ставим горизонтально в центр
    const first = words[0];
    const fr = Math.floor(R / 2), fc = Math.floor((C - first.w.length) / 2);
    place(first, fr, fc, 'across');

    const midR = R / 2, midC = C / 2;

    function bestSpot(entry) {
      let best = null;
      const w = entry.w;
      for (let r = 0; r < R; r++) {
        for (let c = 0; c < C; c++) {
          if (!cells[r * C + c]) continue;
          const letter = cells[r * C + c].ch;
          for (let i = 0; i < w.length; i++) {
            if (w[i] !== letter) continue;
            // горизонтально: клетка (r,c) — i-я буква слова
            let dir = 'across';
            let sr = r, sc = c - i;
            let k = check(w, sr, sc, dir);
            if (k > 0) {
              const score = k * 120 - (Math.abs(sr + w.length / 2 - midR) + Math.abs(sc + w.length / 2 - midC)) * 4 - Math.abs(sr - midR) * 3;
              if (!best || score > best.score) best = { r: sr, c: sc, dir: dir, score: score, key: k + '|' + sr + '|' + sc };
            }
            // вертикально
            dir = 'down';
            sr = r - i; sc = c;
            k = check(w, sr, sc, dir);
            if (k > 0) {
              const score = k * 120 - (Math.abs(sr + w.length / 2 - midR) + Math.abs(sc + w.length / 2 - midC)) * 4 - Math.abs(sc - midC) * 3;
              if (!best || score > best.score) best = { r: sr, c: sc, dir: dir, score: score, key: k + '|' + sr + '|' + sc };
            }
          }
        }
      }
      return best;
    }

    for (let pass = 0; pass < 2 && placed.length < maxWords; pass++) {
      let progress = false;
      for (let n = pass === 0 ? 1 : 0; n < words.length && placed.length < maxWords; n++) {
        const entry = words[n];
        if (pass === 1 && placed.some(p => p.w === entry.w)) continue;
        if (pass === 0 && n === 0) continue;
        const spot = bestSpot(entry);
        if (spot) { place(entry, spot.r, spot.c, spot.dir); progress = true; }
      }
      if (!progress) break;
    }

    if (placed.length < MIN_WORDS) return null;

    // Нормализация в минимальный прямоугольник
    let minR = R, maxR = -1, minC = C, maxC = -1;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (cells[r * C + c]) {
      if (r < minR) minR = r; if (r > maxR) maxR = r;
      if (c < minC) minC = c; if (c > maxC) maxC = c;
    }
    const rows = maxR - minR + 1, cols = maxC - minC + 1;
    if (rows > MAX_DIM || cols > MAX_DIM) return null;

    const entries = placed.map(p => ({ w: p.w, clue: p.clue, cat: p.cat, r: p.r - minR, c: p.c - minC, dir: p.dir }));

    // Плотность: доля занятых клеток
    let letters = 0;
    entries.forEach(e => letters += e.w.length);
    const density = letters / (rows * cols);

    return { rows: rows, cols: cols, entries: entries, density: density, letters: letters };
  }

  /* Оценка качества сетки: больше слов и плотнее — лучше */
  function scoreBoard(b, targetWords) {
    const words = b.entries.length;
    let s = words * 100 + b.density * 160;
    // поощряем близость к целевому числу слов
    if (words > targetWords) s -= (words - targetWords) * 14;
    // наказываем слишком вытянутые и слишком пустые сетки
    const ratio = Math.max(b.rows, b.cols) / Math.min(b.rows, b.cols);
    if (ratio > 1.9) s -= (ratio - 1.9) * 60;
    if (b.density < 0.34) s -= (0.34 - b.density) * 260;
    return s;
  }

  /* Собирает лучшую сетку из пула слов за несколько попыток */
  function compose(pool, seed, targetWords, maxWords) {
    const rand = mulberry32(seed);
    let best = null;
    const attempts = 22;
    for (let a = 0; a < attempts; a++) {
      // длина слов — главный критерий порядка, плюс шум
      const bag = pool.slice().map(e => ({ e: e, key: e.w.length + rand() * 0.9 }));
      bag.sort((x, y) => y.key - x.key);
      const words = bag.map(x => x.e);
      const res = attempt(words, rand, { maxWords: maxWords });
      if (!res) continue;
      res.score = scoreBoard(res, targetWords);
      if (!best || res.score > best.score) best = res;
      // небольшая остановка, если получилось отлично
      if (best && best.entries.length >= targetWords && best.density > 0.45 && a >= 7) break;
    }
    return best;
  }

  window.CrosswordGen = { compose: compose, mulberry32: mulberry32, shuffle: shuffle };
})();
