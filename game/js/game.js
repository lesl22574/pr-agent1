/* ============================================================
   СЛОВО ЗА СЛОВОМ — игровая логика
   Кроссворд, ввод букв, таймер, звёзды, прогресс, реклама.
   Язык интерфейса берётся из window.GAME_LANG (js/config.js).
   ============================================================ */
(function () {
  'use strict';

  const CFG = window.GAME_CONFIG || {};
  const $ = function (id) { return document.getElementById(id); };
  /* Таймер можно отключить в js/config.js (timerEnabled: false) */
  function timerOn() { return CFG.timerEnabled !== false; }

  /* ---------------- Язык ---------------- */
  function resolveLang() {
    const manual = window.GAME_LANG;
    const loc = window.LOCALES || {};
    if (manual && loc[manual]) return manual;
    try {
      const platformLang = (window.YaSDK && window.YaSDK.getLang) ? window.YaSDK.getLang() : (window.YaSDK && window.YaSDK.state && window.YaSDK.state.lang);
      if (CFG.preferPlatformLang && platformLang && loc[platformLang]) {
        return platformLang;
      }
      const nav = (navigator.language || 'ru').slice(0, 2).toLowerCase();
      if (loc[nav]) return nav;
    } catch (e) {}
    return 'ru';
  }
  let LANG = resolveLang();
  let T = window.LOCALES[LANG] || window.LOCALES.ru;
  let LEVELS = (window.LEVELS && (window.LEVELS[LANG] || window.LEVELS.ru)) || [];
  const TOTAL_LEVELS = (window.LEVELS && window.LEVELS.total) || LEVELS.length;

  /* ---------------- Сохранение ---------------- */
  const SAVE_KEY = 'slovo_za_slovom_v1';
  let save = { level: 1, stars: {}, score: 0, sound: true };

  function loadLocal() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && typeof d === 'object') {
          save.level = Math.min(Math.max(1, d.level | 0 || 1), TOTAL_LEVELS);
          save.stars = d.stars && typeof d.stars === 'object' ? d.stars : {};
          save.score = d.score | 0 || 0;
          save.sound = d.sound !== false;
        }
      }
    } catch (e) {}
  }
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
    try { window.YaSDK && window.YaSDK.saveCloud({ level: save.level, stars: save.stars, score: save.score }); } catch (e) {}
  }
  function mergeCloud(cloud) {
    if (!cloud) return false;
    let changed = false;
    if ((cloud.level | 0) > save.level) { save.level = Math.min(cloud.level | 0, TOTAL_LEVELS); changed = true; }
    if ((cloud.score | 0) > save.score) { save.score = cloud.score | 0; changed = true; }
    if (cloud.stars && typeof cloud.stars === 'object') {
      Object.keys(cloud.stars).forEach(function (k) {
        const s = cloud.stars[k] | 0;
        if (s > (save.stars[k] | 0)) { save.stars[k] = s; changed = true; }
      });
    }
    if (changed) persist();
    return changed;
  }
  function totalStars() {
    let n = 0;
    Object.keys(save.stars).forEach(function (k) { n += save.stars[k] | 0; });
    return n;
  }
  function solvedCount() {
    let n = 0;
    Object.keys(save.stars).forEach(function (k) { if ((save.stars[k] | 0) > 0) n++; });
    return n;
  }

  /* ---------------- Состояние игры ---------------- */
  const G = {
    screen: 'loading',
    level: 1,
    data: null,
    model: null,
    cellSize: 32,
    step: 34,
    sel: { wi: -1, ci: 0 },
    timeLeft: 0,
    timeTotal: 0,
    timerId: null,
    hintsLeft: 0,
    hintsUsed: 0,
    score: 0,
    wordsSolved: 0,
    running: false,
    completed: false,
    adOpen: false
  };

  /* ---------------- Утилиты ---------------- */
  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function plural(n, one, few, many) {
    const n10 = n % 10, n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return few;
    return many;
  }
  function wordsWord(n) { return plural(n, 'слово', 'слова', 'слов'); }
  function lettersWord(n) { return plural(n, 'буква', 'буквы', 'букв'); }
  function lettersCount(n) { return n + ' ' + lettersWord(n); }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  let toastTimer = null;
  function toast(text, kind, ms) {
    const el = $('toast');
    el.textContent = text;
    el.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'toast' + (kind ? ' ' + kind : ''); }, ms || 1700);
  }

  /* ---------------- Экраны и оверлеи ---------------- */
  const SCREENS = ['loading', 'menu', 'levels', 'game'];
  function showScreen(name) {
    G.screen = name;
    SCREENS.forEach(function (s) {
      const el = $('screen-' + s);
      if (el) el.classList.toggle('show', s === name);
    });
  }
  function showOverlay(id) { const el = $(id); if (el) el.classList.add('show'); }
  function hideOverlay(id) { const el = $(id); if (el) el.classList.remove('show'); }
  function hideAllOverlays() { ['ov-pause', 'ov-win', 'ov-fail', 'ov-clues', 'ov-howto', 'ov-confirm'].forEach(hideOverlay); }

  /* ---------------- Логотип ---------------- */
  function buildLogo(el, delay) {
    if (!el) return;
    el.innerHTML = '';
    const word = 'СЛОВО';
    const n = word.length;
    el.style.gridTemplateColumns = 'repeat(' + n + ', 1fr)';
    let k = 0;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const d = document.createElement('div');
        const letter = (r === 0 || c === 0) ? word[(r === 0 ? c : r)] : '';
        d.className = 'lgc' + (letter ? '' : ' void');
        if (letter) {
          d.textContent = letter;
          d.style.animationDelay = (delay + k * 55) + 'ms';
          k++;
        } else {
          d.style.animationDelay = (delay + 400) + 'ms';
        }
        el.appendChild(d);
      }
    }
  }

  /* ---------------- Тексты интерфейса ---------------- */
  function applyTexts() {
    const u = T.ui;
    document.documentElement.lang = LANG;
    const set = function (id, text) { const el = $(id); if (el) el.textContent = text; };
    set('gameTitle', u.gameTitle); set('gameTitle2', u.gameTitle);
    set('tagline', u.tagline); set('tagline2', u.tagline);
    set('loadText', u.loading);
    set('lblStatLevel', u.level); set('lblStatStars', u.stars); set('lblStatScore', u.score);
    set('lblPlay', u.play); set('lblLevels', u.levels); set('lblHowTo', u.howTo);
    set('btn-reset', u.reset);
    set('lblLevelSelect', u.levelSelect);
    set('pauseTitle', u.paused); set('lblResume', u.resume); set('lblRestart', u.retry); set('lblMenu', u.menu);
    set('winTitle', u.win); set('lblNext', u.next); set('lblWinRetry', u.again); set('lblWinLevels', u.levels);
    set('failTitle', u.gameOver); set('failSub', u.gameOverText); set('lblFailRetry', u.again); set('lblFailMenu', u.menu);
    set('cluesTitle', u.allWords); set('howtoTitle', T.howto.title); set('lblHowtoOk', u.ok);
    set('confirmTitle', u.resetConfirm.split(':')[0] + '?');
    set('confirmText', u.resetConfirm);
    set('lblConfirmNo', u.no); set('lblConfirmYes', u.yes);
    const hb = $('btn-hint'); if (hb) hb.title = u.hint;
    const ht = $('menuTip');
    if (ht) {
      const tips = T.tips || [];
      ht.textContent = tips.length ? tips[Math.floor(Math.random() * tips.length)] : '';
    }
    const list = $('howtoList');
    if (list) {
      list.innerHTML = '';
      (T.howto.steps || []).forEach(function (s) {
        const li = document.createElement('li');
        li.textContent = s;
        list.appendChild(li);
      });
    }
    const tip = $('howtoTip');
    if (tip && T.tips && T.tips.length) tip.textContent = T.tips[0];
  }

  function catName(code) { return (T.cats && T.cats[code]) || code; }

  /* ---------------- Меню ---------------- */
  function refreshMenu() {
    const lv = Math.min(save.level, TOTAL_LEVELS);
    $('statLevel').textContent = lv;
    $('statStars').textContent = totalStars();
    $('statScore').textContent = save.score;
    const done = solvedCount();
    $('menuProgressFill').style.width = (done / TOTAL_LEVELS * 100) + '%';
    $('menuProgressText').textContent = 'Пройдено ' + done + ' из ' + TOTAL_LEVELS;
    $('lblPlay').textContent = done > 0 ? T.ui.continue : T.ui.play;
    const soundOn = save.sound !== false;
    ['btn-sound', 'btn-sound2'].forEach(function (id) {
      const b = $(id);
      if (b) { b.textContent = soundOn ? '🔊' : '🔇'; b.classList.toggle('off', !soundOn); b.title = soundOn ? T.ui.soundOn : T.ui.soundOff; }
    });
  }

  /* ---------------- Экран выбора уровня ---------------- */
  let levelsBuilt = false;
  function buildLevelsScreen() {
    if (!levelsBuilt) {
      const grid = $('levelGrid');
      grid.innerHTML = '';
      for (let i = 1; i <= TOTAL_LEVELS; i++) {
        const btn = document.createElement('button');
        btn.className = 'level-tile';
        btn.dataset.level = i;
        btn.dataset.d = LEVELS[i - 1] ? LEVELS[i - 1].d : 1;
        btn.innerHTML = '<span class="lt-num">' + i + '</span><span class="lt-stars"></span>';
        grid.appendChild(btn);
      }
      grid.addEventListener('click', function (e) {
        const tile = e.target.closest('.level-tile');
        if (!tile) return;
        const n = +tile.dataset.level;
        if (tile.classList.contains('locked')) { toast(T.ui.locked + ': ' + T.ui.level + ' ' + n, 'bad', 1200); Sfx.play('error'); return; }
        Sfx.play('tap');
        startLevel(n);
      });
      levelsBuilt = true;
    }
    // обновление состояния плиток
    const tiles = $('levelGrid').children;
    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      const n = i + 1;
      const stars = save.stars[n] | 0;
      const locked = n > save.level;
      tile.classList.toggle('locked', locked);
      tile.classList.toggle('done', stars > 0);
      tile.classList.toggle('current', !locked && n === Math.min(save.level, TOTAL_LEVELS) && stars === 0);
      tile.querySelector('.lt-num').textContent = locked ? '🔒' : n;
      const sr = tile.querySelector('.lt-stars');
      sr.innerHTML = '';
      for (let s = 0; s < 3; s++) {
        const sp = document.createElement('span');
        sp.className = 'lt-star' + (s < stars ? ' on' : '');
        sp.textContent = '★';
        sr.appendChild(sp);
      }
    }
    $('levelsStarsInfo').textContent = '★ ' + totalStars() + ' / ' + (TOTAL_LEVELS * 3) + '   ·   ' + T.ui.completed + ': ' + solvedCount();
  }

  /* ---------------- Модель уровня ---------------- */
  function buildModel(data) {
    const words = data.words.map(function (e, i) {
      return { i: i, w: e.w, clue: e.q, dir: e.dir, r: e.r, c: e.c, cat: e.cat, num: 0, cells: [], solved: false, bad: false, revealed: false };
    });
    const cells = new Map();
    const list = [];
    words.forEach(function (word) {
      for (let k = 0; k < word.w.length; k++) {
        const r = word.r + (word.dir === 'd' ? k : 0);
        const c = word.c + (word.dir === 'a' ? k : 0);
        const key = r + ',' + c;
        let cell = cells.get(key);
        if (!cell) {
          cell = { r: r, c: c, key: key, letter: word.w[k], across: null, down: null, num: 0, value: '', given: false, state: '', el: null, chEl: null };
          cells.set(key, cell); list.push(cell);
        }
        if (word.dir === 'a') cell.across = word.i; else cell.down = word.i;
        word.cells.push(cell);
      }
    });
    // нумерация слов по порядку чтения
    const sorted = list.slice().sort(function (a, b) { return a.r - b.r || a.c - b.c; });
    let num = 0;
    sorted.forEach(function (cell) {
      const wa = cell.across !== null ? words[cell.across] : null;
      const wd = cell.down !== null ? words[cell.down] : null;
      const startsA = wa && wa.r === cell.r && wa.c === cell.c;
      const startsD = wd && wd.r === cell.r && wd.c === cell.c;
      if (startsA || startsD) {
        num++;
        cell.num = num;
        if (startsA) wa.num = num;
        if (startsD) wd.num = num;
      }
    });
    // заранее открытые буквы (разминка для лёгких уровней)
    (data.reveal || []).forEach(function (rc) {
      const cell = cells.get(rc[0] + ',' + rc[1]);
      if (cell) { cell.value = cell.letter; cell.given = true; }
    });
    // слова, полностью открытые заранее, сразу считаются решёнными
    words.forEach(function (word) {
      if (word.cells.every(function (c) { return c.given || c.value === c.letter; })) word.revealed = true;
    });
    return {
      rows: data.rows, cols: data.cols, time: data.time, theme: data.theme || [],
      words: words, cells: cells, list: list,
      order: words.slice().sort(function (a, b) { return a.num - b.num; }).map(function (w) { return w.i; })
    };
  }

  /* ---------------- Отрисовка поля ---------------- */
  function renderBoard() {
    const board = $('board');
    board.innerHTML = '';
    $('boardFx').innerHTML = '';
    G.model.list.forEach(function (cell) {
      const el = document.createElement('div');
      el.className = 'cell';
      el.dataset.key = cell.key;
      if (cell.num) {
        const n = document.createElement('span');
        n.className = 'num';
        n.textContent = cell.num;
        el.appendChild(n);
      }
      const ch = document.createElement('span');
      ch.className = 'ch';
      el.appendChild(ch);
      cell.el = el;
      cell.chEl = ch;
      board.appendChild(el);
    });
    layoutBoard();
    paintCells();
  }

  function layoutBoard() {
    const wrap = $('boardWrap');
    const board = $('board');
    const cols = G.model.cols, rows = G.model.rows;
    // место под поле: ширина контейнера и высота (с учётом прокрутки)
    const availW = Math.max(120, wrap.clientWidth - 14);
    const availH = Math.max(120, wrap.clientHeight - 14);
    const gap = 2;
    let size = Math.floor(Math.min(availW / cols, availH / rows) - gap);
    size = Math.max(17, Math.min(size, 54));
    G.step = size + gap;
    G.cellSize = size;
    board.style.width = (cols * G.step - gap) + 'px';
    board.style.height = (rows * G.step - gap) + 'px';
    const fs = Math.round(size * 0.58);
    const nfs = Math.max(7, Math.round(size * 0.28));
    G.model.list.forEach(function (cell) {
      const el = cell.el;
      if (!el) return;
      el.style.width = size + 'px';
      el.style.height = size + 'px';
      el.style.transform = 'translate(' + (cell.c * G.step) + 'px,' + (cell.r * G.step) + 'px)';
      el.style.fontSize = fs + 'px';
      el.style.borderRadius = Math.max(4, Math.round(size * 0.18)) + 'px';
      const numEl = el.querySelector('.num');
      if (numEl) { numEl.style.fontSize = nfs + 'px'; numEl.style.left = Math.round(size * 0.1) + 'px'; numEl.style.top = Math.round(size * 0.06) + 'px'; }
    });
  }

  function cellState(cell) {
    const sel = G.sel;
    const curWord = sel.wi >= 0 ? G.model.words[sel.wi] : null;
    const curCell = curWord ? curWord.cells[sel.ci] : null;
    if (curCell === cell) return 'cursor';
    if (curWord && curWord.bad && curWord.cells.indexOf(cell) >= 0) return 'bad';
    if (curWord && curWord.cells.indexOf(cell) >= 0 && !curWord.solved) return 'word';
    if (cell.value && cell.bad) return 'bad';
    const wa = cell.across !== null ? G.model.words[cell.across] : null;
    const wd = cell.down !== null ? G.model.words[cell.down] : null;
    if ((wa && wa.solved) || (wd && wd.solved)) {
      // слово решено — если рядом выделенное слово тоже её содержит, показываем как решённое
      return 'done';
    }
    if (curWord && curWord.solved && curWord.cells.indexOf(cell) >= 0) return 'done';
    if (curWord && ((cell.across === curWord.i) || (cell.down === curWord.i))) return 'cross';
    return 'tile';
  }

  function paintCell(cell) {
    const el = cell.el;
    if (!el) return;
    const st = cellState(cell);
    cell.state = st;
    el.className = 'cell ' + st + (cell.given ? ' given' : '');
    if (cell.chEl.textContent !== (cell.value || '')) cell.chEl.textContent = cell.value || '';
  }
  function paintCells() { G.model.list.forEach(paintCell); }

  /* ---------------- Выбор слова и клетки ---------------- */
  function currentWord() { return G.sel.wi >= 0 ? G.model.words[G.sel.wi] : null; }
  function currentCell() { const w = currentWord(); return w ? w.cells[G.sel.ci] : null; }

  function selectWord(wi, ci) {
    const word = G.model.words[wi];
    if (!word) return;
    G.sel.wi = wi;
    if (ci == null) {
      // первая клетка, которую ещё нужно заполнить (буквы от пересечений уже верны)
      let k = word.cells.findIndex(function (c) { return c.value !== c.letter; });
      if (k < 0) k = 0;
      G.sel.ci = k;
    } else G.sel.ci = ci;
    paintCells();
    updateClueBar();
    ensureVisible(currentCell());
  }

  function selectCell(cell, toggleDir) {
    const sameCell = currentCell() === cell;
    let dir = sameCell && toggleDir ? (currentWord().dir === 'a' ? 'd' : 'a') : null;
    const prefer = dir || (currentWord() ? currentWord().dir : 'a');
    let wi = (prefer === 'a' ? cell.across : cell.down);
    if (wi === null) wi = (cell.across !== null ? cell.across : cell.down);
    if (wi === null) return;
    const word = G.model.words[wi];
    selectWord(wi, word.cells.indexOf(cell));
    Sfx.play('tap');
  }

  /* переход к следующей клетке, где буква ещё не верна (пересечения пропускаем) */
  function advanceCursor(word) {
    for (let k = G.sel.ci + 1; k < word.cells.length; k++) {
      const c = word.cells[k];
      if (c.value !== c.letter) {
        G.sel.ci = k;
        paintCells(); updateClueBar(); ensureVisible(c);
        return;
      }
    }
    G.sel.ci = word.cells.length - 1;
    paintCells(); updateClueBar(); ensureVisible(currentCell());
  }

  function moveCursor(step, stayInWord) {
    const word = currentWord();
    if (!word) return;
    let ci = G.sel.ci + step;
    if (ci < 0) ci = 0;
    if (ci >= word.cells.length) {
      if (stayInWord) ci = word.cells.length - 1;
      else {
        const next = nextWordIndex(1);
        if (next !== word.i) { selectWord(next); return; }
        ci = word.cells.length - 1;
      }
    }
    G.sel.ci = ci;
    paintCells(); updateClueBar(); ensureVisible(currentCell());
  }

  function nextWordIndex(dir) {
    const words = G.model.words;
    const start = G.sel.wi;
    for (let k = 1; k <= words.length; k++) {
      const i = (start + dir * k + words.length * 2) % words.length;
      if (!words[i].solved) return i;
    }
    return start;
  }

  function jumpWord(dir) {
    const i = nextWordIndex(dir || 1);
    if (i === G.sel.wi) { Sfx.play('error'); return; }
    selectWord(i);
    Sfx.play('tap');
  }

  function ensureVisible(cell) {
    if (!cell || !cell.el) return;
    const wrap = $('boardWrap');
    const board = $('board');
    const top = board.offsetTop + cell.r * G.step;
    const left = board.offsetLeft + cell.c * G.step;
    const pad = 30;
    if (top - pad < wrap.scrollTop) wrap.scrollTop = Math.max(0, top - pad);
    else if (top + G.cellSize + pad > wrap.scrollTop + wrap.clientHeight) wrap.scrollTop = top + G.cellSize + pad - wrap.clientHeight;
    if (left - pad < wrap.scrollLeft) wrap.scrollLeft = Math.max(0, left - pad);
    else if (left + G.cellSize + pad > wrap.scrollLeft + wrap.clientWidth) wrap.scrollLeft = left + G.cellSize + pad - wrap.clientWidth;
  }

  function updateClueBar() {
    const word = currentWord();
    const bar = document.querySelector('.cluebar');
    if (!word) { $('clueText').textContent = T.ui.continueHint; return; }
    $('clueDir').textContent = word.dir === 'a' ? T.ui.across : T.ui.down;
    $('clueNum').textContent = word.num;
    $('clueLen').textContent = lettersCount(word.w.length);
    $('clueText').textContent = word.solved ? '✓ ' + word.w + ' — ' + word.clue : word.clue;
    if (bar) bar.classList.toggle('solved', !!word.solved);
    const list = $('cluesScroll').querySelectorAll('.clue-item');
    for (let i = 0; i < list.length; i++) list[i].classList.toggle('current', +list[i].dataset.wi === word.i);
  }

  /* ---------------- Ввод букв ---------------- */
  function wordFull(word) { return word.cells.every(function (c) { return !!c.value; }); }
  function wordCorrect(word) {
    return word.cells.every(function (c, k) { return c.value === word.w[k]; });
  }

  function setLetter(cell, ch) {
    cell.value = ch;
    cell.el.classList.remove('pop');
    void cell.el.offsetWidth;
    cell.el.classList.add('pop');
    paintCell(cell);
  }

  function typeLetter(ch) {
    const word = currentWord();
    const cell = currentCell();
    if (!cell) return;
    if (cell.given || (word && word.solved)) { moveCursor(1); return; }
    setLetter(cell, ch);
    resetBad(cell);           // правка снимает отметку «не подходит»
    Sfx.play('type');
    // после ввода проверяем слова, проходящие через эту клетку
    checkWordsAt(cell);
    const w = currentWord();
    if (w && !w.solved) advanceCursor(w);
    updateClueBar();
  }

  function backspace() {
    const word = currentWord();
    const cell = currentCell();
    if (!cell) return;
    if (cell.given || (word && word.solved)) { moveCursor(-1); return; }
    if (cell.value) {
      setLetter(cell, '');
      resetBad(cell);
      Sfx.play('erase');
    } else {
      moveCursor(-1, true);
      const prev = currentCell();
      if (prev && !prev.given && !(currentWord() && currentWord().solved) && prev.value) {
        setLetter(prev, '');
        resetBad(prev);
        Sfx.play('erase');
      }
    }
    updateClueBar();
  }

  function resetBad(cell) {
    const wi = [cell.across, cell.down];
    wi.forEach(function (i) {
      if (i === null) return;
      const w = G.model.words[i];
      if (w.bad) {
        w.bad = false;
        w.cells.forEach(function (c) { if (!c.given) c.bad = false; });
      }
    });
    paintCells();
  }

  function checkWordsAt(cell) {
    const indexes = [];
    if (cell.across !== null) indexes.push(cell.across);
    if (cell.down !== null) indexes.push(cell.down);
    indexes.forEach(function (i) {
      const word = G.model.words[i];
      if (word.solved || word.bad) return;
      if (!wordFull(word)) return;
      if (wordCorrect(word)) {
        solveWord(word);
      } else {
        word.bad = true;
        word.cells.forEach(function (c) { if (!c.given && c.value) c.bad = true; });
        paintCells();
        word.cells.forEach(function (c) {
          c.el.classList.remove('shake');
          void c.el.offsetWidth;
          c.el.classList.add('shake');
        });
        Sfx.play('error');
        Sfx.vibrate(60);
        toast(T.ui.wrongWord, 'bad', 1200);
      }
    });
  }

  function solveWord(word) {
    word.solved = true;
    word.bad = false;
    word.cells.forEach(function (c) { c.bad = false; });
    paintCells();
    word.cells.forEach(function (c) {
      c.el.classList.remove('flash');
      void c.el.offsetWidth;
      c.el.classList.add('flash');
    });
    Sfx.play('correct');
    Sfx.vibrate(25);
    sparksAt(word);
    // бонус времени и очки (бонус времени — только при включённом таймере)
    if (timerOn()) G.timeLeft = Math.min(G.timeTotal, G.timeLeft + (CFG.timeBonusPerWord || 2));
    G.score += word.w.length * 10;
    G.wordsSolved++;
    updateHud();
    if (word.w.length >= 7) toast(word.w + '! ' + T.ui.great, 'good', 1300);
    // автопереход к следующему слову
    if (G.wordsSolved < G.model.words.length) {
      setTimeout(function () {
        if (!G.running || G.completed) return;
        const w = currentWord();
        if (w && w.solved) { const i = nextWordIndex(1); if (i !== G.sel.wi) selectWord(i); }
      }, 700);
    }
    if (G.wordsSolved >= G.model.words.length) completeLevel();
  }

  function sparksAt(word) {
    const fx = $('boardFx');
    const cell = word.cells[Math.floor(word.cells.length / 2)];
    const x = cell.c * G.step + G.cellSize / 2;
    const y = cell.r * G.step + G.cellSize / 2;
    for (let i = 0; i < 8; i++) {
      const s = document.createElement('div');
      s.className = 'spark';
      s.style.left = x + 'px';
      s.style.top = y + 'px';
      s.style.opacity = '1';
      fx.appendChild(s);
      const ang = Math.random() * Math.PI * 2, dist = 24 + Math.random() * 46;
      const size = 5 + Math.random() * 6;
      s.style.width = size + 'px';
      s.style.height = size + 'px';
      if (s.animate) {
        s.animate([
          { transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 },
          { transform: 'translate(' + (Math.cos(ang) * dist - 50) + '%,' + (Math.sin(ang) * dist - 50) + '%) scale(1.1)', opacity: 0 }
        ], { duration: 520 + Math.random() * 260, easing: 'cubic-bezier(.2,.7,.3,1)' });
      }
      setTimeout(function () { s.remove(); }, 900);
    }
  }

  /* ---------------- Подсказка ---------------- */
  function useHint() {
    if (!G.running || G.completed) return;
    if (G.hintsLeft <= 0) { toast(T.ui.noHints, 'bad', 1400); Sfx.play('error'); return; }
    let word = currentWord();
    if (!word || word.solved) {
      const i = nextWordIndex(1);
      word = G.model.words[i];
      if (word) selectWord(i);
    }
    if (!word) return;
    const empties = word.cells.filter(function (c) { return !c.value || c.value !== c.letter; });
    if (!empties.length) return;
    const target = empties[Math.floor(Math.random() * empties.length)];
    if (target.value !== target.letter) target.value = target.letter;
    target.given = true;
    paintCell(target);
    target.el.classList.remove('hinted');
    void target.el.offsetWidth;
    target.el.classList.add('hinted');
    G.hintsLeft--;
    G.hintsUsed++;
    updateHud();
    Sfx.play('reveal');
    checkWordsAt(target);
    updateClueBar();
  }

  /* ---------------- HUD и таймер ---------------- */
  function updateHud() {
    const m = G.model;
    $('hudLevel').textContent = T.ui.level + ' ' + G.level;
    $('hudTheme').textContent = (m.theme || []).map(catName).join(' · ');
    $('hintCount').textContent = G.hintsLeft;
    $('hintCount').classList.toggle('empty', G.hintsLeft <= 0);
    $('btn-hint').classList.toggle('pulse', G.hintsLeft > 0 && G.hintsUsed === 0);
    $('scoreText').textContent = G.score;
    const total = m.words.length;
    const done = G.wordsSolved;
    $('hudProgress').style.width = (done / total * 100) + '%';
    $('wordsLeft').textContent = done + ' / ' + total + ' ' + wordsWord(total);
    updateTimeBar();
  }

  function updateTimeBar() {
    const bar = $('timebar');
    if (!timerOn()) {
      // таймер отключён — прячем полосу и цифры времени, остаются счётчик слов и очки
      if (bar) bar.classList.add('no-timer');
      return;
    }
    if (bar) bar.classList.remove('no-timer');
    const pct = G.timeTotal ? Math.max(0, G.timeLeft / G.timeTotal * 100) : 0;
    const fill = $('timeFill');
    fill.style.width = pct + '%';
    fill.classList.toggle('warn', pct <= 40 && pct > 18);
    fill.classList.toggle('danger', pct <= 18);
    $('timeText').textContent = fmtTime(G.timeLeft);
  }

  function startTimer() {
    stopTimer();
    if (!timerOn()) return;   // таймер отключён в настройках
    G.timerId = setInterval(function () {
      if (!G.running || G.completed || G.adOpen) return;
      G.timeLeft -= 1;
      updateTimeBar();
      if (G.timeLeft <= 10 && G.timeLeft > 0) Sfx.play('tick');
      if (G.timeLeft <= 0) failLevel();
    }, 1000);
  }
  function stopTimer() { if (G.timerId) { clearInterval(G.timerId); G.timerId = null; } }
  function pauseTimer() { G.running = false; }
  function resumeTimer() { if (!G.completed) { G.running = true; window.YaSDK && window.YaSDK.gameplayStart(); } }

  /* ---------------- Уровень ---------------- */
  function startLevel(n) {
    hideAllOverlays();
    G.level = Math.min(Math.max(1, n), TOTAL_LEVELS);
    const data = LEVELS[G.level - 1];
    if (!data) { toast('Уровень недоступен', 'bad'); return; }
    G.data = data;
    G.model = buildModel(data);
    G.timeTotal = data.time;
    G.timeLeft = data.time;
    G.hintsLeft = CFG.hintsPerLevel == null ? 3 : CFG.hintsPerLevel;
    G.hintsUsed = 0;
    G.score = 0;
    G.completed = false;
    G.wordsSolved = G.model.words.filter(function (w) { return w.revealed; }).length;
    G.model.words.forEach(function (w) { if (w.revealed) w.solved = true; });

    // сначала строим клавиатуру: её высота влияет на доступное место,
    // и только потом renderBoard() измеряет .board-wrap — иначе на первом
    // уровне поле получается больше видимой области и его приходится прокручивать
    buildKeyboard();
    buildCluesList();
    showScreen('game');
    renderBoard();
    // первое слово: самое короткое из нерешённых
    let first = -1, bestLen = 999;
    G.model.words.forEach(function (w) {
      if (!w.solved && w.w.length < bestLen) { bestLen = w.w.length; first = w.i; }
    });
    if (first < 0) first = G.model.words.length ? 0 : -1;
    selectWord(first);
    updateHud();
    G.running = true;
    // страховка: пересчитать размер поля после полной отрисовки экрана
    if (window.requestAnimationFrame) {
      window.requestAnimationFrame(function () { if (G.screen === 'game' && G.model) layoutBoard(); });
    }
    startTimer();
    window.YaSDK && window.YaSDK.gameplayStart();
  }

  function restartLevel() { Sfx.play('tap'); startLevel(G.level); }

  function completeLevel() {
    if (G.completed) return;
    G.completed = true;
    G.running = false;
    stopTimer();
    window.YaSDK && window.YaSDK.gameplayStop();
    const stars = G.hintsUsed === 0 ? 3 : (G.hintsUsed <= 2 ? 2 : 1);
    const prev = save.stars[G.level] | 0;
    if (stars > prev) save.stars[G.level] = stars;
    const timeBonus = timerOn() ? Math.round(G.timeLeft) : 0;
    G.score += timeBonus * 2;
    save.score += G.score;
    if (G.level + 1 <= TOTAL_LEVELS && save.level < G.level + 1) save.level = G.level + 1;
    persist();
    // Межстраничная реклама — сразу после последнего верного слова, ДО «салюта»
    // и экрана победы. На время ролика игра на паузе (G.running=false, ввод заблокирован),
    // звук глушится в onAdOpen/onAdClose (js/sdk.js). После закрытия — «салют» и итоги.
    const showWinSequence = function () {
      Sfx.play('win');
      confettiBurst();
      showWin(stars, timeBonus, prev);
    };
    if (G.level > (CFG.adFirstLevelSkip || 0) && window.YaSDK) showAdThen(showWinSequence);
    else showWinSequence();
  }

  function showWin(stars, timeBonus, prevStars) {
    const u = T.ui;
    const all = G.level >= TOTAL_LEVELS;
    $('winTitle').textContent = all ? u.winAll : u.win;
    $('winSub').textContent = stars > prevStars ? u.newRecord : (u.starsGot + ': ' + stars + '/3');
    $('winBadge').textContent = all ? '🏆' : (stars === 3 ? '🌟' : '★');
    const stats = $('winStats');
    stats.innerHTML = '';
    const rows = [
      [u.level, G.level + ' / ' + TOTAL_LEVELS],
      [u.words, G.wordsSolved + ' / ' + G.model.words.length]
    ];
    if (timerOn()) {
      rows.push([u.timeSpent, fmtTime(G.timeTotal - G.timeLeft)]);
      rows.push([u.bonusTime, '+' + timeBonus + ' с']);
    }
    rows.push([u.hintsUsed, G.hintsUsed + ' / ' + (CFG.hintsPerLevel == null ? 3 : CFG.hintsPerLevel)]);
    rows.push([u.score, '+' + G.score]);
    rows.forEach(function (r) {
      const d = document.createElement('div');
      d.className = 'row';
      d.innerHTML = '<span></span><span></span>';
      d.children[0].textContent = r[0];
      d.children[1].textContent = r[1];
      stats.appendChild(d);
    });
    const starEls = $('starsRow').children;
    for (let i = 0; i < starEls.length; i++) {
      starEls[i].className = 'star';
      starEls[i].style.animationDelay = '0ms';
    }
    showOverlay('ov-win');
    if (all) $('lblNext').textContent = u.levels;
    else $('lblNext').textContent = u.next;
    // анимация звёзд
    for (let i = 0; i < 3; i++) {
      (function (i) {
        setTimeout(function () {
          const el = starEls[i];
          el.className = 'star ' + (i < stars ? 'on' : 'off');
          if (i < stars) Sfx.play('star', i);
        }, 380 + i * 340);
      })(i);
    }
    setTimeout(function () { confettiBurst(); }, 500);
  }

  function failLevel() {
    if (G.completed) return;
    if (!timerOn()) return;   // таймер отключён — время не может выйти
    G.completed = true;
    G.running = false;
    stopTimer();
    window.YaSDK && window.YaSDK.gameplayStop();
    Sfx.play('lose');
    $('failStats').innerHTML = '';
    const rows = [
      [T.ui.words, G.wordsSolved + ' / ' + G.model.words.length],
      [T.ui.hintsUsed, G.hintsUsed],
      [T.ui.score, G.score]
    ];
    rows.forEach(function (r) {
      const d = document.createElement('div');
      d.className = 'row';
      d.innerHTML = '<span></span><span></span>';
      d.children[0].textContent = r[0];
      d.children[1].textContent = r[1];
      $('failStats').appendChild(d);
    });
    showOverlay('ov-fail');
  }

  /* ---------------- Клавиатура ---------------- */
  const KB_ROWS = ['ЙЦУКЕНГШЩЗХЪ', 'ФЫВАПРОЛДЖЭ', 'ЯЧСМИТЬБЮ'];
  function buildKeyboard() {
    const kb = $('keyboard');
    if (kb.dataset.built) return;
    kb.innerHTML = '';
    KB_ROWS.forEach(function (row, ri) {
      const div = document.createElement('div');
      div.className = 'kb-row';
      const letters = ri === 2 ? '⌫' + row + '↔' : row;
      for (let i = 0; i < letters.length; i++) {
        const ch = letters[i];
        const b = document.createElement('button');
        b.className = 'key' + (ch === '⌫' || ch === '↔' ? ' special' : '');
        b.textContent = ch;
        b.dataset.k = ch === '⌫' ? 'back' : (ch === '↔' ? 'next' : ch);
        div.appendChild(b);
      }
      kb.appendChild(div);
    });
    kb.addEventListener('click', function (e) {
      const k = e.target.closest('.key');
      if (!k) return;
      keyPress(k.dataset.k, k);
    });
    kb.dataset.built = '1';
  }

  function keyPress(k, el) {
    if (!G.running || G.completed) return;
    Sfx.init();
    if (el) { el.classList.add('pressed'); setTimeout(function () { el.classList.remove('pressed'); }, 110); }
    if (k === 'back') backspace();
    else if (k === 'next') jumpWord(1);
    else typeLetter(k);
  }

  /* ---------------- Список слов ---------------- */
  function buildCluesList() {
    const box = $('cluesScroll');
    box.innerHTML = '';
    [['a', T.ui.across], ['d', T.ui.down]].forEach(function (pair) {
      const words = G.model.words.filter(function (w) { return w.dir === pair[0]; });
      if (!words.length) return;
      const group = document.createElement('div');
      group.className = 'clue-group';
      const h = document.createElement('h3');
      h.textContent = pair[1];
      group.appendChild(h);
      words.sort(function (a, b) { return a.num - b.num; }).forEach(function (w) {
        const b = document.createElement('button');
        b.className = 'clue-item' + (w.solved ? ' solved' : '');
        b.dataset.wi = w.i;
        b.innerHTML = '<span class="ci-num"></span><span class="ci-text"></span><span class="ci-len"></span>';
        b.children[0].textContent = w.num;
        b.children[1].textContent = w.clue;
        b.children[2].textContent = w.w.length + ' ' + lettersWord(w.w.length);
        b.addEventListener('click', function () {
          if (w.solved) return;
          selectWord(w.i);
          hideOverlay('ov-clues');
        });
        group.appendChild(b);
      });
      box.appendChild(group);
    });
  }

  /* ---------------- Конфетти ---------------- */
  let confettiRaf = null;
  function confettiBurst() {
    const canvas = $('confetti');
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const colors = ['#ffcf5c', '#5ad2fe', '#b07cff', '#45e08a', '#ff6b81', '#fff3c4'];
    const parts = [];
    const N = 130;
    for (let i = 0; i < N; i++) {
      parts.push({
        x: (Math.random() * 0.7 + 0.15) * canvas.width,
        y: (Math.random() * -0.2 + 0.05) * canvas.height,
        vx: (Math.random() - 0.5) * 5 * dpr,
        vy: (2 + Math.random() * 4.5) * dpr,
        w: (5 + Math.random() * 7) * dpr,
        h: (8 + Math.random() * 10) * dpr,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.22,
        color: colors[i % colors.length],
        life: 1
      });
    }
    const start = performance.now();
    if (confettiRaf) cancelAnimationFrame(confettiRaf);
    function frame(t) {
      const el = (t - start) / 1000;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = 0;
      parts.forEach(function (p) {
        if (p.life <= 0) return;
        p.x += p.vx; p.y += p.vy; p.vy += 0.13 * dpr; p.rot += p.vr;
        if (p.y > canvas.height + 40) p.life = 0;
        if (p.life > 0) {
          alive++;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = Math.max(0, 1 - Math.max(0, el - 1.6) / 1.2);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
      });
      if (alive > 0 && el < 3.2) confettiRaf = requestAnimationFrame(frame);
      else { ctx.clearRect(0, 0, canvas.width, canvas.height); confettiRaf = null; }
    }
    confettiRaf = requestAnimationFrame(frame);
  }

  /* ---------------- Реклама ---------------- */
  function showAdThen(callback) {
    let done = false;
    const finish = function () { if (done) return; done = true; callback(); };
    if (!window.YaSDK) { finish(); return; }
    window.YaSDK.gameplayStop();
    G.running = false;
    G.adOpen = true;                 // блокируем ввод/паузу на время ролика
    window.YaSDK.showFullscreenAd(function () {
      G.adOpen = false;
      // страховка: звук должен вернуться даже если onAdClose не сработал
      Sfx.setMuted(!(save.sound !== false));
      finish();
    });
  }

  /* ---------------- Кнопки ---------------- */
  function bindUI() {
    // Запрет контекстного меню: правая кнопка мыши и долгое нажатие на сенсорных экранах.
    // (iOS Safari показывает «каллout»/меню по длинному тапу, если не запретить явно.)
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // Страховка от выделения текста и перетаскивания клеток на старых мобильных браузерах
    document.addEventListener('selectstart', function (e) { e.preventDefault(); });
    document.addEventListener('dragstart', function (e) { e.preventDefault(); });
    // меню
    $('btn-play').addEventListener('click', function () { Sfx.init(); Sfx.play('tap'); startLevel(Math.min(save.level, TOTAL_LEVELS)); });
    $('btn-levels').addEventListener('click', function () { Sfx.play('tap'); buildLevelsScreen(); showScreen('levels'); });
    $('btn-howto').addEventListener('click', function () { Sfx.play('tap'); showOverlay('ov-howto'); });
    $('btn-howto-close').addEventListener('click', function () { hideOverlay('ov-howto'); });
    $('btn-howto-ok').addEventListener('click', function () { Sfx.play('tap'); hideOverlay('ov-howto'); });
    $('btn-levels-back').addEventListener('click', function () { Sfx.play('tap'); refreshMenu(); showScreen('menu'); });
    $('btn-reset').addEventListener('click', function () {
      Sfx.play('tap');
      showOverlay('ov-confirm');
    });
    $('btn-confirm-no').addEventListener('click', function () { Sfx.play('tap'); hideOverlay('ov-confirm'); });
    $('btn-confirm-yes').addEventListener('click', function () {
      save = { level: 1, stars: {}, score: 0, sound: save.sound };
      persist();
      hideOverlay('ov-confirm');
      refreshMenu();
      buildLevelsScreen();
      toast('Прогресс сброшен', 'good', 1500);
    });

    const toggleSound = function () {
      save.sound = !(save.sound !== false);
      Sfx.setMuted(!save.sound);
      if (save.sound) Sfx.play('tap');
      persist();
      refreshMenu();
    };
    $('btn-sound').addEventListener('click', toggleSound);
    $('btn-sound2').addEventListener('click', toggleSound);

    // игра
    $('btn-pause').addEventListener('click', function () { Sfx.play('tap'); openPause(); });
    $('btn-resume').addEventListener('click', function () { Sfx.play('tap'); closePause(); });
    $('btn-restart').addEventListener('click', function () { hideOverlay('ov-pause'); restartLevel(); });
    $('btn-menu').addEventListener('click', function () { Sfx.play('tap'); hideOverlay('ov-pause'); goMenu(); });
    $('btn-hint').addEventListener('click', useHint);
    $('cluePrev').addEventListener('click', function () { if (G.adOpen) return; jumpWord(-1); });
    $('clueNext').addEventListener('click', function () { if (G.adOpen) return; jumpWord(1); });
    $('clueBody').addEventListener('click', function () {
      if (G.adOpen) return;
      // повторное нажатие на определение переключает направление слова
      const cell = currentCell();
      if (cell) selectCell(cell, true);
    });
    $('btn-allwords').addEventListener('click', function () { if (G.adOpen) return; Sfx.play('tap'); hideOverlay('ov-clues'); showOverlay('ov-clues'); buildCluesList(); });
    $('btn-clues-close').addEventListener('click', function () { hideOverlay('ov-clues'); });

    // победа
    $('btn-next').addEventListener('click', function () {
      Sfx.play('tap');
      hideOverlay('ov-win');
      const isLast = G.level >= TOTAL_LEVELS;
      const next = isLast ? Math.min(save.level, TOTAL_LEVELS) : G.level + 1;
      const goNext = function () { if (isLast) { buildLevelsScreen(); showScreen('levels'); } else startLevel(next); };
      goNext();   // реклама уже показана в completeLevel, сразу после последнего слова
    });
    $('btn-win-retry').addEventListener('click', function () { hideOverlay('ov-win'); restartLevel(); });
    $('btn-win-levels').addEventListener('click', function () { Sfx.play('tap'); hideOverlay('ov-win'); buildLevelsScreen(); showScreen('levels'); });

    // проигрыш
    $('btn-fail-retry').addEventListener('click', function () { Sfx.play('tap'); hideAllOverlays(); restartLevel(); });
    $('btn-fail-menu').addEventListener('click', function () { Sfx.play('tap'); hideAllOverlays(); goMenu(); });

    // поле
    $('board').addEventListener('click', function (e) {
      if (G.adOpen) return;   // во время межстраничной рекламы поле неактивно
      const el = e.target.closest('.cell');
      if (!el || !G.model) return;
      const cell = G.model.cells.get(el.dataset.key);
      if (cell) selectCell(cell, true);
    });

    // клавиатура компьютера
    document.addEventListener('keydown', function (e) {
      if (G.screen !== 'game') return;
      if (document.querySelector('.overlay.show')) {
        if (e.key === 'Escape') {
          if ($('ov-pause').classList.contains('show')) closePause();
          else if ($('ov-clues').classList.contains('show') || $('ov-howto').classList.contains('show')) hideAllOverlays();
          else if ($('ov-confirm').classList.contains('show')) hideOverlay('ov-confirm');
        }
        return;
      }
      if (e.key === 'Escape') { openPause(); return; }   // openPause сам не откроется во время рекламы
      if (G.adOpen || !G.running) return;   // во время рекламы ввод заблокирован
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      if (k === 'Backspace') { e.preventDefault(); backspace(); }
      else if (k === 'Tab' || k === ' ') { e.preventDefault(); jumpWord(e.shiftKey ? -1 : 1); }
      else if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); jumpWord(1); }
      else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); jumpWord(-1); }
      else if (k.length === 1) {
        const up = k.toUpperCase().replace('Ё', 'Е').replace('ё', 'Е');
        if (/^[А-Я]$/.test(up)) { e.preventDefault(); keyPress(up); }
      }
    });

    window.addEventListener('resize', function () { if (G.screen === 'game' && G.model) layoutBoard(); });
    window.addEventListener('orientationchange', function () {
      setTimeout(function () { if (G.screen === 'game' && G.model) layoutBoard(); }, 260);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && G.screen === 'game' && G.running && !G.completed) openPause(true);
    });
  }

  function openPause(fromSystem) {
    if (G.completed || G.adOpen) return;   // во время рекламы пауза не открывается
    G.running = false;
    window.YaSDK && window.YaSDK.gameplayStop();
    const stats = $('pauseStats');
    stats.innerHTML = '';
    const rows = [[T.ui.words, G.wordsSolved + ' / ' + G.model.words.length]];
    if (timerOn()) rows.push([T.ui.time, fmtTime(G.timeLeft)]);
    rows.push([T.ui.score, G.score]);
    rows.forEach(function (r) {
      const d = document.createElement('div');
      d.className = 'row';
      d.innerHTML = '<span></span><span></span>';
      d.children[0].textContent = r[0];
      d.children[1].textContent = r[1];
      stats.appendChild(d);
    });
    $('pauseTitle').textContent = fromSystem ? T.ui.paused : T.ui.pause;
    showOverlay('ov-pause');
  }
  function closePause() {
    hideOverlay('ov-pause');
    if (G.completed) return;
    G.running = true;
    window.YaSDK && window.YaSDK.gameplayStart();
  }
  function goMenu() {
    stopTimer();
    G.running = false;
    G.completed = false;
    window.YaSDK && window.YaSDK.gameplayStop();
    hideAllOverlays();
    refreshMenu();
    showScreen('menu');
  }

  /* ---------------- События SDK ---------------- */
  function onPlatformPause() {
    if (G.screen === 'game' && !G.completed) openPause(true);
    else { G.running = false; window.YaSDK && window.YaSDK.gameplayStop(); }
  }
  function onPlatformResume() {
    // после паузы площадки ждём нажатия игрока (игра остаётся на паузе)
    if (G.screen === 'game' && !G.completed && !document.querySelector('.overlay.show')) closePause();
  }
  function onAdOpen() {
    G.adOpen = true;
    G.wasRunning = G.running;
    G.running = false;
    Sfx.setMuted(true);
  }
  function onAdClose() {
    G.adOpen = false;
    if (G.wasRunning && G.screen === 'game' && !G.completed) {
      G.running = true;
      window.YaSDK && window.YaSDK.gameplayStart();
    }
    Sfx.setMuted(!(save.sound !== false));
  }

  /* ---------------- Старт ---------------- */
  function animateLoader() {
    const bar = $('loadBar');
    let p = 0;
    const id = setInterval(function () {
      p = Math.min(p + 7 + Math.random() * 12, 92);
      bar.style.width = p + '%';
      if (p >= 92) clearInterval(id);
    }, 120);
    return function finish() {
      clearInterval(id);
      bar.style.width = '100%';
    };
  }

  function boot() {
    loadLocal();
    Sfx.setMuted(!(save.sound !== false));
    // Вызов функции языка при старте (одноязычная игра — getLang()-заглушка из js/sdk.js,
    // запрашивает язык площадки, но всегда отдаёт 'ru')
    LANG = resolveLang();
    T = window.LOCALES[LANG] || window.LOCALES.ru;
    LEVELS = (window.LEVELS && (window.LEVELS[LANG] || window.LEVELS.ru)) || [];
    applyTexts();
    buildLogo($('logoGrid'), 120);
    buildLogo($('logoMini'), 0);
    bindUI();
    refreshMenu();
    const finish = animateLoader();
    const t0 = (window.performance && performance.now()) ? performance.now() : Date.now();

    const proceed = function () {
      // язык мог определиться после инициализации SDK
      const newLang = resolveLang();
      if (newLang !== LANG && window.LOCALES[newLang]) {
        LANG = newLang; T = window.LOCALES[LANG];
        LEVELS = window.LEVELS[LANG] || window.LEVELS.ru || LEVELS;
        applyTexts(); refreshMenu();
      }
      const wait = Math.max(0, 900 - (((window.performance && performance.now()) ? performance.now() : Date.now()) - t0));
      setTimeout(function () {
        finish();
        showScreen('menu');
        refreshMenu();
        if (window.YaSDK) window.YaSDK.ready();      // Game Ready
        // облачный прогресс — фоном, не задерживая запуск
        if (window.YaSDK) {
          window.YaSDK.loadCloud().then(function (cloud) {
            if (cloud && mergeCloud(cloud)) { refreshMenu(); buildLevelsScreen(); }
          });
        }
      }, wait);
    };

    if (window.YaSDK) window.YaSDK.init().then(proceed, proceed);
    else proceed();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* Публичный интерфейс для SDK */
  window.CrosswordGame = {
    onPlatformPause: onPlatformPause,
    onPlatformResume: onPlatformResume,
    onAdOpen: onAdOpen,
    onAdClose: onAdClose,
    startLevel: startLevel,
    state: G
  };
})();
