/* ============================================================
   Сборка 130 уровней (запускается в Node, результат — js/levels.js)
   Проверяет каждую сетку: все буквы принадлежат словам,
   каждое слово пересекается с другим, нет «склеенных» слов.
   ============================================================ */
global.window = {};
require('/home/user/game/js/words-ru.js');
require('/home/user/game/js/generator.js');

const DB = window.WORD_DB.ru;
const GEN = window.CrosswordGen;

const CATS = ['animals','nature','food','home','tech','science','transport','sport','jobs','clothes','art','city','abstract'];
const LEVELS_TOTAL = 130;

const WORDS = DB.map(e => ({ w: e[0], clue: e[1], cat: e[2] }));
function byCat(list) {
  const m = {};
  list.forEach(e => { (m[e.cat] = m[e.cat] || []).push(e); });
  return m;
}
const CATMAP = byCat(WORDS);

function difficultyOf(i) { return 1 + Math.min(5, Math.floor((i - 1) / 22)); }
/* «Затравка» — сколько букв открыть на старте уровня.
   По умолчанию выключена: все уровни начинаются с полностью чистого поля.
   Чтобы включить мягкий старт, поставьте PRE_REVEAL = true. */
const PRE_REVEAL = false;
const REVEALS = [3, 2, 1, 1, 0, 0];          // слов целиком (для ступеней 1..6)
const REVEAL_CELLS = [0, 0, 0, 1, 2, 2];     // отдельных открытых букв

function makePool(level) {
  const c1 = CATS[(level - 1) % CATS.length];
  const c2 = CATS[((level - 1) * 7 + 5) % CATS.length];
  let pool = [];
  if (level <= 4) {
    // первые уровни: самые короткие и простые слова
    pool = WORDS.filter(e => e.w.length <= 6);
  } else {
    const c3 = (level % 3 === 0) ? 'abstract' : c1;
    pool = [].concat(CATMAP[c1] || [], CATMAP[c2] || [], (level > 40 ? CATMAP[c3] || [] : []));
    if (pool.length < 40) pool = pool.concat(CATMAP.abstract);
  }
  // уникализируем
  const seen = new Set(); const out = [];
  pool.forEach(e => { if (!seen.has(e.w)) { seen.add(e.w); out.push(e); } });
  return out;
}

function buildLevel(level) {
  const d = difficultyOf(level);
  const targetWords = Math.round(8 + level * 0.16);             // 8 … 29
  const maxWords = level <= 4 ? targetWords + 2 : targetWords + 4;
  const pool = makePool(level);
  const seed = level * 7919 + 13;
  const board = GEN.compose(pool, seed, targetWords, maxWords);
  if (!board) throw new Error('не удалось собрать уровень ' + level);

  // минуты/буквы -> лимит времени
  const k = 1.12 - d * 0.05;
  const time = Math.round((board.letters * 1.7 + 40) * k / 5) * 5;

  // открытые подсказкой клетки
  const byLen = board.entries.slice().sort((a, b) => a.w.length - b.w.length);
  const revealWords = PRE_REVEAL ? REVEALS[d - 1] : 0;
  const revealSet = new Set();
  for (let i = 0; i < Math.min(revealWords, byLen.length); i++) {
    const e = byLen[i];
    for (let j = 0; j < e.w.length; j++) {
      const rr = e.r + (e.dir === 'down' ? j : 0), cc = e.c + (e.dir === 'across' ? j : 0);
      revealSet.add(rr + ',' + cc);
    }
  }
  const extraCells = PRE_REVEAL ? REVEAL_CELLS[d - 1] : 0;
  if (extraCells > 0) {
    // открываем по одной букве в случайных самых "пустых" по пересечениям словах
    const used = new Set();
    board.entries.forEach(e => { for (let j = 0; j < e.w.length; j++) { const rr = e.r + (e.dir === 'down' ? j : 0), cc = e.c + (e.dir === 'across' ? j : 0); used.add(rr + ',' + cc); } });
    const rnd = GEN.mulberry32(seed + 999);
    const cand = byLen.slice().slice(0, Math.max(4, Math.floor(byLen.length / 2)));
    let added = 0;
    for (const e of cand) {
      if (added >= extraCells) break;
      const j = Math.floor(rnd() * e.w.length);
      const rr = e.r + (e.dir === 'down' ? j : 0), cc = e.c + (e.dir === 'across' ? j : 0);
      if (!revealSet.has(rr + ',' + cc)) { revealSet.add(rr + ',' + cc); added++; }
    }
  }

  return {
    n: level,
    d: d,
    rows: board.rows,
    cols: board.cols,
    time: time,
    theme: [(level - 1) % CATS.length, ((level - 1) * 7 + 5) % CATS.length].map(i => CATS[i]),
    words: board.entries.map(e => ({ w: e.w, q: e.clue, r: e.r, c: e.c, dir: e.dir === 'across' ? 'a' : 'd', cat: e.cat })),
    reveal: [...revealSet].map(s => s.split(',').map(Number))
  };
}

/* ---------- Валидация сетки ---------- */
function validate(lv) {
  const errs = [];
  const key = (r, c) => r + ',' + c;
  const grid = {};
  const across = [], down = [];
  lv.words.forEach(e => {
    const cells = [];
    for (let i = 0; i < e.w.length; i++) {
      const r = e.r + (e.dir === 'd' ? i : 0), c = e.c + (e.dir === 'a' ? i : 0);
      if (r < 0 || c < 0 || r >= lv.rows || c >= lv.cols) errs.push(`${e.w}: выход за границы`);
      const k = key(r, c);
      if (grid[k] && grid[k] !== e.w[i]) errs.push(`${e.w}: конфликт букв в ${k}`);
      grid[k] = e.w[i];
      cells.push(k);
    }
    (e.dir === 'a' ? across : down).push(e);
  });
  // 1. каждый горизонтальный отрезок букв — ровно одно слово
  for (let r = 0; r < lv.rows; r++) {
    let c = 0;
    while (c < lv.cols) {
      if (grid[key(r, c)]) {
        let c0 = c; while (c < lv.cols && grid[key(r, c)]) c++;
        const len = c - c0;
        const w = across.find(e => e.r === r && e.c === c0);
        if (len >= 2 && !w) errs.push(`строка ${r}: отрезок из ${len} букв начиная с ${c0} не является словом`);
        else if (w && w.w.length !== len) errs.push(`строка ${r}: слово ${w.w} обрезано (${len})`);
        if (len === 1 && !grid[key(r, c0)]) errs.push('странная одиночная буква');
      } else c++;
    }
  }
  for (let c = 0; c < lv.cols; c++) {
    let r = 0;
    while (r < lv.rows) {
      if (grid[key(r, c)]) {
        let r0 = r; while (r < lv.rows && grid[key(r, c)]) r++;
        const len = r - r0;
        const w = down.find(e => e.c === c && e.r === r0);
        if (len >= 2 && !w) errs.push(`столбец ${c}: отрезок из ${len} букв начиная с ${r0} не является словом`);
        else if (w && w.w.length !== len) errs.push(`столбец ${c}: слово ${w.w} обрезано (${len})`);
      } else r++;
    }
  }
  // 2. каждое слово пересекается хотя бы с одним другим
  const cnt = {};
  lv.words.forEach(e => {
    for (let i = 0; i < e.w.length; i++) {
      const k = key(e.r + (e.dir === 'd' ? i : 0), e.c + (e.dir === 'a' ? i : 0));
      cnt[k] = (cnt[k] || 0) + 1;
    }
  });
  const crossCount = e => {
    let n = 0;
    for (let i = 0; i < e.w.length; i++) {
      const k = key(e.r + (e.dir === 'd' ? i : 0), e.c + (e.dir === 'a' ? i : 0));
      if (cnt[k] > 1) n++;
    }
    return n;
  };
  lv.words.forEach(e => { if (crossCount(e) < 1) errs.push(`${e.w}: не пересекается с другими`); });
  // 3. пустые строки/столбцы по краям
  for (let r = 0; r < lv.rows; r++) { let any = false; for (let c = 0; c < lv.cols; c++) if (grid[key(r, c)]) any = true; if (!any) errs.push(`пустая строка ${r}`); }
  for (let c = 0; c < lv.cols; c++) { let any = false; for (let r = 0; r < lv.rows; r++) if (grid[key(r, c)]) any = true; if (!any) errs.push(`пустой столбец ${c}`); }
  return errs;
}

/* ---------- Сборка всех уровней ---------- */
const t0 = Date.now();
const levels = [];
let worst = [];
for (let i = 1; i <= LEVELS_TOTAL; i++) {
  const lv = buildLevel(i);
  const errs = validate(lv);
  if (errs.length) { console.error('УРОВЕНЬ ' + i + ' ОШИБКИ:'); errs.slice(0, 5).forEach(e => console.error('   ' + e)); }
  const letters = lv.words.reduce((s, e) => s + e.w.length, 0);
  const density = letters / (lv.rows * lv.cols);
  worst.push({ n: i, words: lv.words.length, rows: lv.rows, cols: lv.cols, density: +density.toFixed(2), errs: errs.length });
  levels.push(lv);
}

worst.sort((a, b) => a.density - b.density);
console.log('Время сборки:', Date.now() - t0, 'мс');
console.log('Худшие по плотности:', JSON.stringify(worst.slice(0, 6)));
console.log('Лучшие:', JSON.stringify(worst.slice(-3)));
console.log('Ошибок всего:', worst.reduce((s, x) => s + x.errs, 0));
console.log('Слов в уровнях: min', Math.min(...levels.map(l => l.words.length)), 'max', Math.max(...levels.map(l => l.words.length)));
console.log('Размер сетки: max', Math.max(...levels.map(l => Math.max(l.rows, l.cols))));
console.log('Время лимитов: min', Math.min(...levels.map(l => l.time)), 'max', Math.max(...levels.map(l => l.time)));

const out = '/* Уровни собраны автоматически (build_levels.js). Не редактировать вручную. */\n' +
  'window.LEVELS = window.LEVELS || {};\nwindow.LEVELS.total = ' + LEVELS_TOTAL + ';\n' +
  'window.LEVELS.ru = ' + JSON.stringify(levels) + ';\n';
require('fs').writeFileSync('/home/user/game/js/levels.js', out);
console.log('Записано: js/levels.js, размер', (out.length / 1024).toFixed(1), 'КБ');
