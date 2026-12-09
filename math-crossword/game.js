(() => {
  "use strict";

  const DEFAULT_CONFIG = {
    checkMode: "final",
    showFullscreenAdv: true,
    useSdkLanguage: true,
    yandexSdkUrl: "https://yandex.ru/games/sdk/v2"
  };

  const CONFIG = Object.assign({}, DEFAULT_CONFIG, window.MATH_CROSSWORD_CONFIG || {});
  CONFIG.checkMode = CONFIG.checkMode === "instant" ? "instant" : "final";

  const LEVELS = Array.isArray(window.MATH_CROSSWORD_LEVELS) ? window.MATH_CROSSWORD_LEVELS : [];
  const CROSSWORD_SIZE = 9;
  const CROSSWORD_ENTRIES = [
    { row: 0, col: 0, direction: "across" },
    { row: 0, col: 0, direction: "down" },
    { row: 0, col: 4, direction: "down" },
    { row: 4, col: 2, direction: "across" },
    { row: 4, col: 2, direction: "down" },
    { row: 4, col: 6, direction: "down" },
    { row: 8, col: 2, direction: "across" }
  ];

  const I18N = {
    ru: {
      brandSubtitle: "математический кроссворд",
      documentTitle: "Math Cross — математический кроссворд",
      filled: "заполнено",
      checkMode: "РЕЖИМ ПРОВЕРКИ",
      modeInstant: "После каждого хода",
      modeFinal: "В финале уровня",
      mobileModeInstant: "Верные элементы закрепляются сразу",
      mobileModeFinal: "Заполните поле и нажмите «Проверить»",
      missionTitle: "Соберите все примеры",
      missionText: "Перетащите числа и знаки в светящиеся ячейки так, чтобы каждая строка и каждый столбец стали верными.",
      ruleDrag: "Тяните элемент или выберите его нажатием",
      ruleEquals: "Знаки равенства уже на своих местах",
      checkAnswer: "Проверить ответ",
      restart: "Начать уровень заново",
      elements: "Набор элементов",
      trayHint: "Перетащите элемент в ячейку",
      trayHintSelected: "Теперь выберите свободную ячейку",
      helpEyebrow: "ПАРА СЛОВ ОБ ИГРЕ",
      helpTitle: "Как играть",
      helpStep1: "Выберите число или знак в наборе снизу и перенесите его в свободную ячейку.",
      helpStep2: "Сверяйте оба направления: одна ячейка может быть частью строки и столбца одновременно.",
      helpStep3Instant: "Верный элемент закрепляется сразу. Заполните все ячейки, чтобы завершить уровень.",
      helpStep3Final: "Элементы можно переставлять. Когда всё будет заполнено, нажмите «Проверить ответ».",
      letsPlay: "Понятно, играем!",
      levelsDone: "уровней пройдено",
      movesMade: "ходов сделано",
      nextLevel: "Следующий уровень",
      replayLevel: "Сыграть этот уровень ещё раз",
      playFromStart: "Сыграть ещё раз сначала",
      levels: "Уровни",
      boardLabel: "Поле математического кроссворда",
      trayLabel: "Доступные числа и знаки",
      level: "Уровень {n}",
      crosswordTitle: "Кроссворд {n}",
      difficulties: ["начальный", "лёгкий", "средний", "сложный", "мастер"],
      previousLevel: "Предыдущий уровень",
      nextLevelNav: "Следующий уровень",
      levelEyebrow: "УРОВЕНЬ {n} · {difficulty}",
      levelLocked: "Уровень {n} откроется после предыдущего",
      currentLevel: "Текущий уровень {n}",
      completedLevel: "Уровень {n} пройден",
      allPlaced: "Все элементы на поле",
      selectElement: "Выберите элемент в наборе снизу",
      tryAnother: "Попробуйте другой элемент или ячейку",
      readyToCheck: "Всё заполнено — можно проверять!",
      checkHighlighted: "Почти готово! Сверьте подсвеченные ячейки",
      restarted: "Можно собрать этот уровень заново",
      levelSolved: "Все примеры верны!",
      successEyebrow: "УРОВЕНЬ {n} ЗАВЕРШЁН",
      successTitle: "Блестящая работа!",
      successText: "Все строки и столбцы сложились в верные примеры.",
      allLevelsTitle: "Все уровни пройдены!",
      allLevelsText: "Каждый кроссворд собран. Можно пройти их ещё раз и улучшить свой результат.",
      close: "Закрыть",
      soundOn: "Звук включён",
      soundOff: "Звук выключен",
      enableSound: "Включить звук",
      muteSound: "Выключить звук",
      emptyCell: "Свободная ячейка",
      filledCell: "Ячейка: {value}",
      givenNumber: "Число {value}",
      givenOperator: "Знак {value}",
      equals: "равенства",
      operators: { "+": "плюс", "-": "минус", "*": "умножение", "/": "деление" },
      selectedToken: "Выбран элемент {value}",
      trayToken: "Элемент {value}"
    },
    en: {
      brandSubtitle: "mathematical crossword",
      documentTitle: "Math Cross — mathematical crossword",
      filled: "filled",
      checkMode: "CHECK MODE",
      modeInstant: "After every move",
      modeFinal: "At the end of the level",
      mobileModeInstant: "Correct pieces lock into place",
      mobileModeFinal: "Fill the board, then tap “Check”",
      missionTitle: "Complete every equation",
      missionText: "Drag numbers and operators into the glowing cells so that every row and every column is correct.",
      ruleDrag: "Drag a piece or tap to select it",
      ruleEquals: "Equals signs are already in place",
      checkAnswer: "Check answer",
      restart: "Restart this level",
      elements: "Piece tray",
      trayHint: "Drag a piece into a cell",
      trayHintSelected: "Now choose an empty cell",
      helpEyebrow: "A QUICK GUIDE",
      helpTitle: "How to play",
      helpStep1: "Choose a number or operator in the tray below and move it into an empty cell.",
      helpStep2: "Check both directions: one cell can belong to a row and a column at the same time.",
      helpStep3Instant: "A correct piece locks into place. Fill every cell to complete the level.",
      helpStep3Final: "You can rearrange pieces. When the board is full, tap “Check answer”.",
      letsPlay: "Let’s play!",
      levelsDone: "levels completed",
      movesMade: "moves made",
      nextLevel: "Next level",
      replayLevel: "Replay this level",
      playFromStart: "Play again from the start",
      levels: "Levels",
      boardLabel: "Mathematical crossword board",
      trayLabel: "Available numbers and operators",
      level: "Level {n}",
      crosswordTitle: "Crossword {n}",
      difficulties: ["starter", "easy", "medium", "hard", "master"],
      previousLevel: "Previous level",
      nextLevelNav: "Next level",
      levelEyebrow: "LEVEL {n} · {difficulty}",
      levelLocked: "Level {n} unlocks after the previous one",
      currentLevel: "Current level {n}",
      completedLevel: "Level {n} completed",
      allPlaced: "Every piece is on the board",
      selectElement: "Choose a piece from the tray first",
      tryAnother: "Try a different piece or cell",
      readyToCheck: "Everything is filled in — ready to check!",
      checkHighlighted: "Almost there! Review the highlighted cells",
      restarted: "This level is ready for a fresh attempt",
      levelSolved: "Every equation is correct!",
      successEyebrow: "LEVEL {n} COMPLETE",
      successTitle: "Brilliant work!",
      successText: "Every row and column now makes a correct equation.",
      allLevelsTitle: "All levels complete!",
      allLevelsText: "Every crossword is complete. Play them again and make each run even smoother.",
      close: "Close",
      soundOn: "Sound is on",
      soundOff: "Sound is off",
      enableSound: "Turn sound on",
      muteSound: "Turn sound off",
      emptyCell: "Empty cell",
      filledCell: "Cell: {value}",
      givenNumber: "Number {value}",
      givenOperator: "Operator {value}",
      equals: "equals",
      operators: { "+": "plus", "-": "minus", "*": "multiplication", "/": "division" },
      selectedToken: "Selected piece {value}",
      trayToken: "Piece {value}"
    }
  };

  const state = {
    language: "ru",
    languageTouched: false,
    sound: true,
    levelIndex: 0,
    completedCount: 0,
    puzzle: null,
    tokens: [],
    placements: new Map(),
    lockedCells: new Set(),
    errorCells: new Set(),
    selectedTokenId: null,
    moves: 0,
    completed: false,
    helpOpen: false,
    adPlaying: false,
    sessionId: 0,
    completionTimer: null,
    animateTray: true,
    suppressClickUntil: 0
  };

  const dom = {};
  let ysdk = null;
  let gameReadySent = false;
  let audioContext = null;
  let toastTimer = null;
  let drag = null;
  let boardResizeObserver = null;
  let confettiFrame = null;
  let confettiParticles = [];

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));
  const isOperator = (value) => ["+", "-", "*", "/"].includes(value);
  const displayValue = (value) => ({ "-": "−", "*": "×", "/": "÷" }[value] || String(value));
  const reduceMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function t(key, replacements = {}) {
    let value = I18N[state.language][key];
    if (value === undefined) value = I18N.ru[key];
    if (typeof value !== "string") return value;
    Object.entries(replacements).forEach(([name, replacement]) => {
      value = value.replaceAll(`{${name}}`, String(replacement));
    });
    return value;
  }

  function safeRead(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch (_) {
      return fallback;
    }
  }

  function safeWrite(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch (_) {
      // The game remains fully playable when storage is unavailable.
    }
  }

  function cacheDom() {
    Object.assign(dom, {
      app: $("#app"),
      board: $("#board"),
      boardArea: $("#boardArea"),
      tray: $("#tray"),
      trayCount: $("#trayCount"),
      trayHint: $("#trayHint"),
      levelNav: $("#levelNav"),
      levelEyebrow: $("#levelEyebrow"),
      levelTitle: $("#levelTitle"),
      progressCircle: $("#progressCircle"),
      progressOrbText: $("#progressOrbText"),
      progressFraction: $("#progressFraction"),
      modeText: $("#modeText"),
      mobileStatus: $("#mobileStatus"),
      mobileModeText: $("#mobileModeText"),
      checkButton: $("#checkButton"),
      restartButton: $("#restartButton"),
      soundButton: $("#soundButton"),
      helpButton: $("#helpButton"),
      helpModal: $("#helpModal"),
      helpModeStep: $("#helpModeStep"),
      successModal: $("#successModal"),
      successEyebrow: $("#successEyebrow"),
      successTitle: $("#successTitle"),
      successText: $("#successText"),
      successLevels: $("#successLevels"),
      successMoves: $("#successMoves"),
      nextLevelButton: $("#nextLevelButton"),
      replayButton: $("#replayButton"),
      toast: $("#toast"),
      toastText: $("#toastText"),
      toastIcon: $("#toastIcon"),
      dragLayer: $("#dragLayer"),
      confettiCanvas: $("#confettiCanvas")
    });
  }

  function init() {
    cacheDom();

    const savedLanguage = safeRead("math-cross-language", "");
    const browserLanguage = (navigator.language || "ru").toLowerCase();
    state.language = savedLanguage === "en" || savedLanguage === "ru"
      ? savedLanguage
      : (browserLanguage.startsWith("ru") ? "ru" : "en");
    state.sound = safeRead("math-cross-sound", "on") !== "off";
    state.completedCount = Math.max(0, Math.min(LEVELS.length, Number.parseInt(safeRead("math-cross-completed", "0"), 10) || 0));
    state.levelIndex = Math.min(state.completedCount, LEVELS.length - 1);

    bindEvents();
    applyLanguage();
    loadLevel(state.levelIndex);
    initBoardResize();
    resizeConfettiCanvas();
    loadYandexSdk();
  }

  function bindEvents() {
    document.addEventListener("contextmenu", (event) => {
      event.preventDefault();
    });
    document.addEventListener("selectstart", (event) => {
      event.preventDefault();
    });

    dom.levelNav.addEventListener("click", (event) => {
      const button = event.target.closest("[data-level-step]");
      if (!button || button.disabled) return;
      goToLevel(state.levelIndex + Number(button.dataset.levelStep));
    });
    dom.levelNav.addEventListener("change", (event) => {
      const select = event.target.closest("[data-level-select]");
      if (select) goToLevel(Number(select.value));
    });

    $$("[data-language]").forEach((button) => {
      button.addEventListener("click", () => {
        state.languageTouched = true;
        setLanguage(button.dataset.language, true);
        playSound("pick");
      });
    });

    dom.soundButton.addEventListener("click", () => {
      state.sound = !state.sound;
      safeWrite("math-cross-sound", state.sound ? "on" : "off");
      updateSoundButton();
      if (state.sound) playSound("good");
    });

    dom.helpButton.addEventListener("click", openHelp);
    $$("[data-close-modal='help']").forEach((element) => element.addEventListener("click", closeHelp));
    dom.restartButton.addEventListener("click", () => {
      loadLevel(state.levelIndex);
      showToast(t("restarted"));
      playSound("drop");
    });
    dom.checkButton.addEventListener("click", checkFinalAnswer);
    dom.nextLevelButton.addEventListener("click", () => {
      const nextIndex = state.levelIndex === LEVELS.length - 1 ? 0 : state.levelIndex + 1;
      loadLevel(nextIndex);
    });
    dom.replayButton.addEventListener("click", () => loadLevel(state.levelIndex));

    dom.tray.addEventListener("click", onTokenClick);
    dom.board.addEventListener("click", onBoardClick);
    dom.tray.addEventListener("pointerdown", onPointerDown);
    dom.board.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", cancelDrag);

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (state.helpOpen) closeHelp();
        if (state.selectedTokenId) {
          state.selectedTokenId = null;
          renderBoard();
          renderTray();
        }
        return;
      }
      if (event.key !== "Enter" && event.key !== " ") return;
      const placedToken = event.target.closest(".placed-token[data-token-id]");
      if (placedToken) {
        event.preventDefault();
        const placedTokenId = placedToken.dataset.tokenId;
        if (state.selectedTokenId && state.selectedTokenId !== placedTokenId) {
          const targetCell = placedToken.closest(".cell.blank[data-cell-id]");
          const selectedTokenId = state.selectedTokenId;
          if (targetCell) handleDrop(selectedTokenId, findTokenLocation(selectedTokenId), targetCell.dataset.cellId);
        } else {
          activateToken(placedTokenId);
        }
        return;
      }
      const cell = event.target.closest(".cell.blank[data-cell-id]");
      if (cell && event.target === cell) {
        event.preventDefault();
        activateCell(cell.dataset.cellId);
      }
    });

    window.addEventListener("resize", () => {
      fitBoard();
      resizeConfettiCanvas();
    });
  }

  function goToLevel(index) {
    if (!Number.isInteger(index) || index < 0 || index >= LEVELS.length) return;
    if (index > state.completedCount) {
      showToast(t("levelLocked", { n: index + 1 }), "warm");
      playSound("soft");
      renderLevelNav();
      return;
    }
    if (index !== state.levelIndex || state.completed) loadLevel(index);
  }

  function setLanguage(language, persist = false) {
    if (language !== "ru" && language !== "en") return;
    state.language = language;
    if (persist) safeWrite("math-cross-language", language);
    applyLanguage();
    if (state.puzzle) renderAll();
  }

  function applyLanguage() {
    document.documentElement.lang = state.language;
    document.title = t("documentTitle");
    $$("[data-i18n]").forEach((element) => {
      const key = element.dataset.i18n;
      const translated = t(key);
      if (typeof translated === "string") element.textContent = translated;
    });
    $$("[data-language]").forEach((button) => {
      const active = button.dataset.language === state.language;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    dom.modeText.textContent = t(CONFIG.checkMode === "instant" ? "modeInstant" : "modeFinal");
    dom.mobileModeText.textContent = t(CONFIG.checkMode === "instant" ? "mobileModeInstant" : "mobileModeFinal");
    dom.helpModeStep.textContent = t(CONFIG.checkMode === "instant" ? "helpStep3Instant" : "helpStep3Final");
    dom.levelNav.setAttribute("aria-label", t("levels"));
    dom.board.setAttribute("aria-label", t("boardLabel"));
    dom.tray.setAttribute("aria-label", t("trayLabel"));
    dom.helpButton.setAttribute("aria-label", t("helpTitle"));
    dom.helpButton.title = t("helpTitle");
    $$("[data-close-modal='help']").forEach((element) => {
      if (element.classList.contains("modal-close")) element.setAttribute("aria-label", t("close"));
    });
    updateSoundButton();
  }

  function updateSoundButton() {
    dom.soundButton.classList.toggle("muted", !state.sound);
    const label = t(state.sound ? "muteSound" : "enableSound");
    dom.soundButton.setAttribute("aria-label", label);
    dom.soundButton.title = label;
    dom.soundButton.setAttribute("aria-pressed", String(state.sound));
  }

  function buildPuzzle(level) {
    const size = Number.isInteger(level.size) ? level.size : CROSSWORD_SIZE;
    const rawEntries = Array.isArray(level.entries) && level.entries.length ? level.entries : CROSSWORD_ENTRIES;
    const entries = rawEntries.map((entry) => (
      Array.isArray(entry)
        ? { row: entry[0], col: entry[1], direction: entry[2] === "d" || entry[2] === "down" ? "down" : "across" }
        : entry
    ));
    const cells = new Map();
    const blanks = new Set(level.blanks);
    const byPosition = Array(size * size).fill(null);
    const addCell = (id, row, col, value) => {
      const existing = cells.get(id);
      if (existing) return;
      const type = value === "=" ? "equals" : (isOperator(value) ? "operator" : "number");
      const cell = { id, row, col, value, type, blank: blanks.has(id) };
      cells.set(id, cell);
      byPosition[row * size + col] = cell;
    };

    const equations = entries.map((entry, index) => {
      const ids = [];
      for (let offset = 0; offset < 5; offset += 1) {
        const row = entry.row + (entry.direction === "down" ? offset : 0);
        const col = entry.col + (entry.direction === "across" ? offset : 0);
        const id = `${row},${col}`;
        const value = offset === 1 ? level.ops[index] : (offset === 3 ? "=" : level.numbers[id]);
        addCell(id, row, col, value);
        ids.push(id);
      }
      return { ids, direction: entry.direction, index };
    });

    return { cells, byPosition, equations, blanks, size };
  }

  function createTokens(levelIndex) {
    const level = LEVELS[levelIndex];
    const random = mulberry32(713 + levelIndex * 997);
    const tokens = level.blanks.map((cellId, index) => {
      const cell = state.puzzle.cells.get(cellId);
      return {
        id: `level-${levelIndex}-token-${index}`,
        value: cell.value,
        type: cell.type
      };
    });
    for (let i = tokens.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [tokens[i], tokens[j]] = [tokens[j], tokens[i]];
    }
    return tokens;
  }

  function mulberry32(seed) {
    return function random() {
      let value = seed += 0x6D2B79F5;
      value = Math.imul(value ^ value >>> 15, value | 1);
      value ^= value + Math.imul(value ^ value >>> 7, value | 61);
      return ((value ^ value >>> 14) >>> 0) / 4294967296;
    };
  }

  function loadLevel(index) {
    if (state.completionTimer) clearTimeout(state.completionTimer);
    cancelDrag();
    stopConfetti();
    dom.successModal.hidden = true;
    dom.helpModal.hidden = true;
    state.helpOpen = false;
    state.adPlaying = false;
    state.sessionId += 1;
    state.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    state.puzzle = buildPuzzle(LEVELS[state.levelIndex]);
    state.tokens = createTokens(state.levelIndex);
    state.placements = new Map();
    state.lockedCells = new Set();
    state.errorCells = new Set();
    state.selectedTokenId = null;
    state.moves = 0;
    state.completed = false;
    state.animateTray = true;
    renderAll();
    requestAnimationFrame(fitBoard);
  }

  function renderAll() {
    renderLevelNav();
    renderHeader();
    renderBoard();
    renderTray();
  }

  function renderLevelNav() {
    const options = LEVELS.map((level, index) => {
      const locked = index > state.completedCount;
      return `<option value="${index}" ${index === state.levelIndex ? "selected" : ""} ${locked ? "disabled" : ""}>${index + 1}</option>`;
    }).join("");
    const nextLocked = state.levelIndex + 1 > state.completedCount;
    dom.levelNav.innerHTML = `
      <button type="button" class="level-nav-button" data-level-step="-1" aria-label="${t("previousLevel")}" title="${t("previousLevel")}" ${state.levelIndex === 0 ? "disabled" : ""}>‹</button>
      <div class="level-picker">
        <select class="level-select" data-level-select aria-label="${t("levels")}">${options}</select>
        <span class="level-total">/ ${LEVELS.length}</span>
      </div>
      <button type="button" class="level-nav-button ${nextLocked ? "is-locked" : ""}" data-level-step="1" aria-label="${t("nextLevelNav")}" title="${nextLocked ? t("levelLocked", { n: state.levelIndex + 2 }) : t("nextLevelNav")}" aria-disabled="${nextLocked}" ${state.levelIndex === LEVELS.length - 1 ? "disabled" : ""}>›</button>`;
  }

  function renderHeader() {
    const level = LEVELS[state.levelIndex];
    const filled = state.placements.size;
    const total = state.puzzle.blanks.size;
    dom.levelEyebrow.textContent = t("levelEyebrow", { n: state.levelIndex + 1, difficulty: t("difficulties")[level.tier || 0] });
    dom.levelTitle.textContent = t("crosswordTitle", { n: state.levelIndex + 1 });
    dom.progressFraction.textContent = `${filled} / ${total}`;
    dom.progressOrbText.textContent = String(filled);
    const circumference = 2 * Math.PI * 20;
    const ratio = total ? filled / total : 0;
    dom.progressCircle.style.strokeDasharray = String(circumference);
    dom.progressCircle.style.strokeDashoffset = String(circumference * (1 - ratio));
  }

  function tokenAriaValue(token) {
    return token.type === "operator" ? t("operators")[token.value] : String(token.value);
  }

  function renderBoard() {
    if (!state.puzzle) return;
    dom.board.style.setProperty("--grid-size", state.puzzle.size);
    dom.board.innerHTML = state.puzzle.byPosition.map((cell) => {
      if (!cell) return '<div class="cell void" aria-hidden="true"></div>';
      if (!cell.blank) {
        const valueLabel = cell.type === "equals"
          ? t("equals")
          : (cell.type === "operator" ? t("givenOperator", { value: t("operators")[cell.value] }) : t("givenNumber", { value: cell.value }));
        const text = displayValue(cell.value);
        const longClass = text.length >= 3 ? " long-value" : "";
        return `<div class="cell given ${cell.type}${longClass}" role="gridcell" aria-label="${valueLabel}">${text}</div>`;
      }

      const tokenId = state.placements.get(cell.id);
      const token = tokenId ? state.tokens.find((item) => item.id === tokenId) : null;
      const locked = state.lockedCells.has(cell.id) || state.completed;
      const tokenText = token ? displayValue(token.value) : "";
      const classes = [
        "cell", "blank",
        token ? "filled" : "",
        token && token.type === "operator" ? "operator-filled" : "",
        tokenText.length >= 3 ? "long-value" : "",
        locked ? "locked" : "",
        state.errorCells.has(cell.id) ? "error" : ""
      ].filter(Boolean).join(" ");
      const ariaLabel = token ? t("filledCell", { value: tokenAriaValue(token) }) : t("emptyCell");
      const placed = token
        ? `<div class="placed-token ${state.selectedTokenId === token.id ? "selected" : ""}" data-token-id="${token.id}" role="button" tabindex="${locked ? "-1" : "0"}" aria-label="${tokenAriaValue(token)}" aria-pressed="${state.selectedTokenId === token.id}">${tokenText}</div>`
        : "";
      return `<div class="${classes}" data-cell-id="${cell.id}" role="gridcell" aria-label="${ariaLabel}" tabindex="${locked ? "-1" : "0"}" aria-disabled="${locked}">${placed}</div>`;
    }).join("");
  }

  function renderTray() {
    const placedTokenIds = new Set(state.placements.values());
    const remaining = state.tokens.filter((token) => !placedTokenIds.has(token.id));
    dom.trayCount.textContent = String(remaining.length);
    dom.trayHint.textContent = t(state.selectedTokenId ? "trayHintSelected" : "trayHint");

    if (!remaining.length) {
      dom.tray.innerHTML = `<div class="tray-empty"><span>✓</span>${t("allPlaced")}</div>`;
    } else {
      dom.tray.innerHTML = remaining.map((token, index) => {
        const selected = state.selectedTokenId === token.id;
        const classes = ["token", token.type === "operator" ? "operator-token" : "number-token", selected ? "selected" : "", state.animateTray ? "enter" : ""].filter(Boolean).join(" ");
        return `<button type="button" class="${classes}" data-token-id="${token.id}" style="animation-delay:${Math.min(index * 24, 240)}ms" aria-label="${t(selected ? "selectedToken" : "trayToken", { value: tokenAriaValue(token) })}" aria-pressed="${selected}">${displayValue(token.value)}</button>`;
      }).join("");
    }
    state.animateTray = false;

    const finalMode = CONFIG.checkMode === "final";
    dom.mobileStatus.hidden = finalMode;
    dom.checkButton.classList.toggle("is-hidden", !finalMode);
    dom.checkButton.disabled = !finalMode || state.completed || state.placements.size !== state.puzzle.blanks.size;
    dom.checkButton.classList.toggle("ready", finalMode && !state.completed && state.placements.size === state.puzzle.blanks.size);
  }

  function initBoardResize() {
    if ("ResizeObserver" in window) {
      boardResizeObserver = new ResizeObserver(fitBoard);
      boardResizeObserver.observe(dom.boardArea);
    }
    fitBoard();
  }

  function fitBoard() {
    if (!dom.boardArea) return;
    const rect = dom.boardArea.getBoundingClientRect();
    const style = getComputedStyle(dom.boardArea);
    const width = rect.width - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
    const height = rect.height - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom);
    const maxBoard = state.puzzle && state.puzzle.size >= 12 ? 620 : 560;
    const size = Math.max(0, Math.floor(Math.min(width, height, maxBoard)));
    if (size > 0) dom.board.style.setProperty("--board-size", `${size}px`);
  }

  function findToken(tokenId) {
    return state.tokens.find((token) => token.id === tokenId) || null;
  }

  function findTokenLocation(tokenId) {
    for (const [cellId, placedTokenId] of state.placements.entries()) {
      if (placedTokenId === tokenId) return { type: "cell", cellId };
    }
    return { type: "tray" };
  }

  function interactionBlocked() {
    return state.completed || state.helpOpen || state.adPlaying;
  }

  function onTokenClick(event) {
    if (Date.now() < state.suppressClickUntil) return;
    const element = event.target.closest("[data-token-id]");
    if (element) activateToken(element.dataset.tokenId);
  }

  function onBoardClick(event) {
    if (Date.now() < state.suppressClickUntil) return;
    const tokenElement = event.target.closest(".placed-token[data-token-id]");
    if (tokenElement) {
      const clickedTokenId = tokenElement.dataset.tokenId;
      if (state.selectedTokenId && state.selectedTokenId !== clickedTokenId) {
        const targetCell = tokenElement.closest(".cell.blank[data-cell-id]");
        const selectedTokenId = state.selectedTokenId;
        if (targetCell) handleDrop(selectedTokenId, findTokenLocation(selectedTokenId), targetCell.dataset.cellId);
      } else {
        activateToken(clickedTokenId);
      }
      return;
    }
    const cell = event.target.closest(".cell.blank[data-cell-id]");
    if (cell) activateCell(cell.dataset.cellId);
  }

  function activateToken(tokenId) {
    if (interactionBlocked()) return;
    const token = findToken(tokenId);
    if (!token) return;
    const location = findTokenLocation(tokenId);
    if (location.type === "cell" && (CONFIG.checkMode === "instant" || state.lockedCells.has(location.cellId))) return;
    state.selectedTokenId = state.selectedTokenId === tokenId ? null : tokenId;
    playSound("pick");
    renderBoard();
    renderTray();
  }

  function activateCell(cellId) {
    if (interactionBlocked()) return;
    const cell = state.puzzle.cells.get(cellId);
    if (!cell || !cell.blank || state.lockedCells.has(cellId)) return;
    if (!state.selectedTokenId) {
      if (!state.placements.has(cellId)) {
        showToast(t("selectElement"));
        playSound("soft");
      }
      return;
    }
    const tokenId = state.selectedTokenId;
    handleDrop(tokenId, findTokenLocation(tokenId), cellId);
  }

  function onPointerDown(event) {
    if (interactionBlocked() || (event.pointerType === "mouse" && event.button !== 0)) return;
    const element = event.target.closest("[data-token-id]");
    if (!element) return;
    const tokenId = element.dataset.tokenId;
    const token = findToken(tokenId);
    if (!token) return;
    const origin = findTokenLocation(tokenId);
    if (origin.type === "cell" && (CONFIG.checkMode === "instant" || state.lockedCells.has(origin.cellId))) return;
    drag = {
      pointerId: event.pointerId,
      tokenId,
      origin,
      sourceElement: element,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
      ghost: null,
      targetElement: null
    };
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (!drag.active) {
      const distance = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
      if (distance < 6) return;
      startDrag(event);
    }
    event.preventDefault();
    drag.ghost.style.left = `${event.clientX}px`;
    drag.ghost.style.top = `${event.clientY}px`;
    updateDropHighlight(event.clientX, event.clientY);
  }

  function startDrag(event) {
    if (!drag) return;
    drag.active = true;
    state.selectedTokenId = null;
    const token = findToken(drag.tokenId);
    const rect = drag.sourceElement.getBoundingClientRect();
    const ghost = document.createElement("div");
    ghost.className = `token drag-ghost ${token.type === "operator" ? "operator-token" : "number-token"}`;
    ghost.textContent = displayValue(token.value);
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
    ghost.style.fontSize = `${Math.max(17, rect.width * 0.43)}px`;
    ghost.style.left = `${event.clientX}px`;
    ghost.style.top = `${event.clientY}px`;
    dom.dragLayer.appendChild(ghost);
    drag.ghost = ghost;
    drag.sourceElement.classList.add("drag-source");
    document.body.classList.add("is-dragging");
    playSound("pick");
  }

  function updateDropHighlight(x, y) {
    if (!drag) return;
    clearDropHighlight();
    const target = document.elementFromPoint(x, y);
    if (!target) return;
    const cell = target.closest(".cell.blank[data-cell-id]");
    if (cell && !cell.classList.contains("locked")) {
      cell.classList.add("drop-target");
      drag.targetElement = cell;
      return;
    }
    const tray = target.closest("#tray");
    if (tray && drag.origin.type === "cell" && CONFIG.checkMode === "final") {
      tray.classList.add("drop-target");
      drag.targetElement = tray;
    }
  }

  function clearDropHighlight() {
    $$(".drop-target").forEach((element) => element.classList.remove("drop-target"));
    if (drag) drag.targetElement = null;
  }

  function onPointerUp(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (!drag.active) {
      drag = null;
      return;
    }

    state.suppressClickUntil = Date.now() + 280;
    const currentDrag = drag;
    const target = document.elementFromPoint(event.clientX, event.clientY);
    const cell = target ? target.closest(".cell.blank[data-cell-id]") : null;
    const tray = target ? target.closest("#tray") : null;
    const cellId = cell && !cell.classList.contains("locked") ? cell.dataset.cellId : null;
    cleanupDrag();

    if (cellId) {
      handleDrop(currentDrag.tokenId, currentDrag.origin, cellId);
    } else if (tray && currentDrag.origin.type === "cell" && CONFIG.checkMode === "final") {
      returnTokenToTray(currentDrag.tokenId, currentDrag.origin);
    } else {
      renderBoard();
      renderTray();
      playSound("soft");
    }
  }

  function cleanupDrag() {
    clearDropHighlight();
    if (drag && drag.ghost) drag.ghost.remove();
    if (drag && drag.sourceElement) drag.sourceElement.classList.remove("drag-source");
    drag = null;
    document.body.classList.remove("is-dragging");
  }

  function cancelDrag() {
    if (!drag) return;
    cleanupDrag();
    if (state.puzzle) {
      renderBoard();
      renderTray();
    }
  }

  function handleDrop(tokenId, origin, targetCellId) {
    if (interactionBlocked()) return;
    const token = findToken(tokenId);
    const targetCell = state.puzzle.cells.get(targetCellId);
    if (!token || !targetCell || !targetCell.blank || state.lockedCells.has(targetCellId)) return;
    if (origin.type === "cell" && origin.cellId === targetCellId) {
      state.selectedTokenId = null;
      renderBoard();
      renderTray();
      return;
    }

    state.moves += 1;
    state.errorCells.clear();

    if (CONFIG.checkMode === "instant") {
      if (token.value !== targetCell.value) {
        state.selectedTokenId = null;
        renderTray();
        animateRejectedCell(targetCellId, token.value);
        showToast(t("tryAnother"), "warm");
        playSound("soft");
        return;
      }
      state.placements.set(targetCellId, tokenId);
      state.lockedCells.add(targetCellId);
      state.selectedTokenId = null;
      renderHeader();
      renderBoard();
      renderTray();
      animateCell(targetCellId, "correct-pop");
      playSound("good");
      if (state.placements.size === state.puzzle.blanks.size) completeLevel();
      return;
    }

    const targetExistingToken = state.placements.get(targetCellId);
    if (origin.type === "cell") {
      if (targetExistingToken) state.placements.set(origin.cellId, targetExistingToken);
      else state.placements.delete(origin.cellId);
    }
    state.placements.set(targetCellId, tokenId);
    state.selectedTokenId = null;
    renderHeader();
    renderBoard();
    renderTray();
    animateCell(targetCellId, "correct-pop");
    playSound("drop");
    if (state.placements.size === state.puzzle.blanks.size) showToast(t("readyToCheck"));
  }

  function returnTokenToTray(tokenId, origin) {
    if (!origin || origin.type !== "cell" || CONFIG.checkMode !== "final") return;
    state.placements.delete(origin.cellId);
    state.selectedTokenId = null;
    state.errorCells.clear();
    state.moves += 1;
    renderHeader();
    renderBoard();
    renderTray();
    playSound("drop");
  }

  function animateRejectedCell(cellId, value) {
    const cell = dom.board.querySelector(`[data-cell-id="${cellId}"]`);
    if (!cell) return;
    cell.textContent = displayValue(value);
    cell.classList.add("reject");
    window.setTimeout(() => {
      cell.classList.remove("reject");
      cell.textContent = "";
    }, 410);
  }

  function animateCell(cellId, className) {
    requestAnimationFrame(() => {
      const cell = dom.board.querySelector(`[data-cell-id="${cellId}"]`);
      if (!cell) return;
      cell.classList.add(className);
      window.setTimeout(() => cell.classList.remove(className), 560);
    });
  }

  function currentCellValue(cellId) {
    const cell = state.puzzle.cells.get(cellId);
    if (!cell.blank) return cell.value;
    const tokenId = state.placements.get(cellId);
    const token = tokenId ? findToken(tokenId) : null;
    return token ? token.value : null;
  }

  function calculate(a, operator, b) {
    const left = Number(a);
    const right = Number(b);
    if (operator === "+") return left + right;
    if (operator === "-") return left - right;
    if (operator === "*") return left * right;
    if (operator === "/") return right === 0 ? Number.NaN : left / right;
    return Number.NaN;
  }

  function checkFinalAnswer() {
    if (CONFIG.checkMode !== "final" || interactionBlocked()) return;
    if (state.placements.size !== state.puzzle.blanks.size) return;

    const invalidCells = new Set();
    state.puzzle.equations.forEach((equation) => {
      const values = equation.ids.map(currentCellValue);
      if (values.some((value) => value === null)) {
        equation.ids.forEach((id) => { if (state.puzzle.cells.get(id).blank) invalidCells.add(id); });
        return;
      }
      const result = calculate(values[0], values[1], values[2]);
      if (!Number.isFinite(result) || Math.abs(result - Number(values[4])) > 1e-9) {
        equation.ids.forEach((id) => { if (state.puzzle.cells.get(id).blank) invalidCells.add(id); });
      }
    });

    if (!invalidCells.size) {
      completeLevel();
      return;
    }

    state.errorCells = invalidCells;
    renderBoard();
    showToast(t("checkHighlighted"), "warm");
    playSound("soft");
  }

  function completeLevel() {
    if (state.completed) return;
    state.completed = true;
    state.selectedTokenId = null;
    state.completedCount = Math.max(state.completedCount, state.levelIndex + 1);
    safeWrite("math-cross-completed", state.completedCount);
    renderAll();
    showToast(t("levelSolved"));
    playSound("win");
    launchConfetti();

    showInterstitialThenSuccess();
  }

  function showInterstitialThenSuccess() {
    const sessionId = state.sessionId;
    let finished = false;
    const finish = () => {
      if (finished || sessionId !== state.sessionId) return;
      finished = true;
      state.adPlaying = false;
      if (state.sound && audioContext && audioContext.state === "suspended") audioContext.resume().catch(() => {});
      showSuccessModal();
    };

    if (CONFIG.showFullscreenAdv && ysdk && ysdk.adv && typeof ysdk.adv.showFullscreenAdv === "function") {
      try {
        state.adPlaying = true;
        ysdk.adv.showFullscreenAdv({
          callbacks: {
            onOpen: () => {
              state.adPlaying = true;
              if (audioContext && audioContext.state === "running") audioContext.suspend().catch(() => {});
            },
            onClose: finish,
            onError: finish,
            onOffline: finish
          }
        });
        return;
      } catch (_) {
        state.adPlaying = false;
      }
    }
    finish();
  }

  function showSuccessModal() {
    const lastLevel = state.levelIndex === LEVELS.length - 1;
    dom.successEyebrow.textContent = t("successEyebrow", { n: state.levelIndex + 1 });
    dom.successTitle.textContent = t(lastLevel ? "allLevelsTitle" : "successTitle");
    dom.successText.textContent = t(lastLevel ? "allLevelsText" : "successText");
    dom.successLevels.textContent = `${state.completedCount} / ${LEVELS.length}`;
    dom.successMoves.textContent = String(state.moves);
    dom.nextLevelButton.querySelector("span").textContent = t(lastLevel ? "playFromStart" : "nextLevel");
    dom.successModal.hidden = false;
    requestAnimationFrame(() => dom.nextLevelButton.focus());
  }

  function openHelp() {
    if (state.adPlaying) return;
    cancelDrag();
    state.helpOpen = true;
    dom.helpModal.hidden = false;
    requestAnimationFrame(() => {
      const closeButton = dom.helpModal.querySelector(".modal-close");
      if (closeButton) closeButton.focus();
    });
  }

  function closeHelp() {
    state.helpOpen = false;
    dom.helpModal.hidden = true;
    dom.helpButton.focus();
  }

  function showToast(message, type = "good") {
    if (toastTimer) clearTimeout(toastTimer);
    dom.toastText.textContent = message;
    dom.toastIcon.textContent = type === "warm" ? "↻" : "✦";
    dom.toast.classList.toggle("warm", type === "warm");
    dom.toast.classList.add("show");
    toastTimer = window.setTimeout(() => dom.toast.classList.remove("show"), 2400);
  }

  function playSound(name) {
    if (!state.sound || state.adPlaying) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioContext) audioContext = new AudioContextClass();
      if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
      const patterns = {
        pick: [[420, 0, 0.045, 0.025]],
        drop: [[330, 0, 0.06, 0.035], [440, 0.045, 0.06, 0.025]],
        good: [[520, 0, 0.07, 0.035], [740, 0.065, 0.11, 0.03]],
        soft: [[220, 0, 0.09, 0.022]],
        win: [[523, 0, 0.12, 0.04], [659, 0.1, 0.13, 0.04], [784, 0.2, 0.22, 0.045]]
      };
      (patterns[name] || patterns.drop).forEach(([frequency, delay, duration, volume]) => {
        const start = audioContext.currentTime + delay;
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start(start);
        oscillator.stop(start + duration + 0.02);
      });
    } catch (_) {
      // Audio is decorative; gameplay does not depend on it.
    }
  }

  function resizeConfettiCanvas() {
    const canvas = dom.confettiCanvas;
    if (!canvas) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * ratio);
    canvas.height = Math.floor(window.innerHeight * ratio);
    canvas.dataset.ratio = String(ratio);
  }

  function launchConfetti() {
    if (reduceMotion()) return;
    stopConfetti();
    resizeConfettiCanvas();
    const canvas = dom.confettiCanvas;
    const context = canvas.getContext("2d");
    if (!context) return;
    const ratio = Number(canvas.dataset.ratio) || 1;
    const boardRect = dom.board.getBoundingClientRect();
    const originX = boardRect.left + boardRect.width / 2;
    const originY = boardRect.top + boardRect.height * 0.35;
    const colors = ["#42e8c5", "#ffd36a", "#7d9cff", "#b48cff", "#ff8d9f", "#e8fff9"];
    const random = mulberry32(404 + state.levelIndex);
    confettiParticles = Array.from({ length: 105 }, () => {
      const angle = -Math.PI * (0.12 + random() * 0.76);
      const speed = 4 + random() * 8;
      return {
        x: originX + (random() - 0.5) * boardRect.width * 0.35,
        y: originY + (random() - 0.5) * 30,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        gravity: 0.16 + random() * 0.08,
        width: 5 + random() * 6,
        height: 3 + random() * 5,
        rotation: random() * Math.PI,
        rotationSpeed: (random() - 0.5) * 0.24,
        color: colors[Math.floor(random() * colors.length)],
        life: 1,
        decay: 0.006 + random() * 0.006
      };
    });

    const draw = () => {
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      let alive = false;
      confettiParticles.forEach((particle) => {
        if (particle.life <= 0) return;
        alive = true;
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.vy += particle.gravity;
        particle.vx *= 0.992;
        particle.rotation += particle.rotationSpeed;
        particle.life -= particle.decay;
        context.save();
        context.globalAlpha = Math.max(0, particle.life);
        context.translate(particle.x, particle.y);
        context.rotate(particle.rotation);
        context.fillStyle = particle.color;
        context.fillRect(-particle.width / 2, -particle.height / 2, particle.width, particle.height);
        context.restore();
      });
      if (alive) confettiFrame = requestAnimationFrame(draw);
      else stopConfetti();
    };
    confettiFrame = requestAnimationFrame(draw);
  }

  function stopConfetti() {
    if (confettiFrame) cancelAnimationFrame(confettiFrame);
    confettiFrame = null;
    confettiParticles = [];
    if (dom.confettiCanvas) {
      const context = dom.confettiCanvas.getContext("2d");
      if (context) context.clearRect(0, 0, dom.confettiCanvas.width, dom.confettiCanvas.height);
    }
  }

  function loadYandexSdk() {
    if (window.YaGames) {
      initializeYandexSdk();
      return;
    }
    if (!CONFIG.yandexSdkUrl || navigator.onLine === false) return;
    const existing = document.querySelector(`script[src="${CONFIG.yandexSdkUrl}"]`);
    if (existing) {
      existing.addEventListener("load", initializeYandexSdk, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = CONFIG.yandexSdkUrl;
    script.async = true;
    script.dataset.yandexGamesSdk = "true";
    script.onload = initializeYandexSdk;
    script.onerror = () => {
      // Offline or local preview runs without SDK services.
    };
    document.head.appendChild(script);
  }

  async function initializeYandexSdk() {
    if (!window.YaGames || typeof window.YaGames.init !== "function") return;
    try {
      ysdk = await window.YaGames.init();
      if (CONFIG.useSdkLanguage && !state.languageTouched) {
        const sdkLanguage = ysdk.environment && ysdk.environment.i18n && ysdk.environment.i18n.lang;
        if (sdkLanguage) setLanguage(sdkLanguage.toLowerCase().startsWith("ru") ? "ru" : "en");
      }
      if (!gameReadySent) {
        gameReadySent = true;
        requestAnimationFrame(() => {
          try {
            if (ysdk.features && ysdk.features.LoadingAPI && typeof ysdk.features.LoadingAPI.ready === "function") {
              ysdk.features.LoadingAPI.ready();
            }
          } catch (_) {
            // GameReady is reported when the hosting SDK exposes LoadingAPI.
          }
        });
      }
    } catch (_) {
      ysdk = null;
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
