/* ============================================================
   Headless-тест игры (jsdom). Запуск:
     node tests/headless.js
   Проверяет: загрузку, старт уровня, ввод букв, подсказки,
   ошибку слова, прохождение уровня, звёзды, переход дальше.
   ============================================================ */
const path = require('path');
const { JSDOM, VirtualConsole } = require(process.env.JSDOM_PATH || 'jsdom');

const TARGET = process.env.GAME_HTML || path.resolve(__dirname, '..', 'index.html');
const problems = [];

function check(name, cond, extra) {
  const ok = !!cond;
  console.log((ok ? '  ✓ ' : '  ✗ ') + name + (extra ? '  (' + extra + ')' : ''));
  if (!ok) problems.push(name);
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

(async function () {
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => {
    if (/sdk|getContext|YaGames/i.test(e.message)) return;  // ожидаемо: нет сети/SDK и canvas в jsdom
    console.log('  [jsdomError]', e.message); problems.push('jsdomError: ' + e.message);
  });
  vc.on('error', (...a) => { console.log('  [console.error]', ...a); problems.push('console.error: ' + a.join(' ')); });

  console.log('Файл: ' + TARGET);
  const dom = await JSDOM.fromFile(TARGET, {
    runScripts: 'dangerously',
    resources: 'usable',
    pretendToBeVisual: true,
    virtualConsole: vc
  });
  const win = dom.window;
  const doc = win.document;
  win.onerror = (m) => { console.log('  [window.onerror]', m); problems.push('window.onerror: ' + m); };

  const $ = (id) => doc.getElementById(id);
  const shown = (id) => $(id).classList.contains('show');
  const words0 = () => win.CrosswordGame.state.model.words;
  const key = (k) => doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

  console.log('\n1. Загрузка');
  await sleep(1600);
  check('экран меню показан', shown('screen-menu'));
  check('локализация применилась', $('lblPlay').textContent.length > 0, $('lblPlay').textContent);
  check('уровни загружены', win.LEVELS.ru.length === 130, win.LEVELS.ru.length + ' шт.');
  check('SDK в офлайн-режиме (нет sdk.js)', win.YaSDK.state.available === false);

  console.log('\n2. Старт уровня');
  $('btn-play').click();
  await sleep(120);
  check('экран игры показан', shown('screen-game'));
  const lv = win.LEVELS.ru[0];
  const uniq = new Set();
  lv.words.forEach(w => { for (let i = 0; i < w.w.length; i++) uniq.add((w.r + (w.dir === 'd' ? i : 0)) + ',' + (w.c + (w.dir === 'a' ? i : 0))); });
  const cellCount = doc.querySelectorAll('.cell').length;
  check('клеток на поле = уникальным клеткам уровня', cellCount === uniq.size, cellCount + ' / ' + uniq.size);
  const filledAtStart = Array.from(doc.querySelectorAll('.cell .ch')).filter(el => el.textContent).length;
  check('поле на старте пустое (нет открытых слов)', doc.querySelectorAll('.cell.given').length === 0 && filledAtStart === 0,
    'открытых клеток: ' + doc.querySelectorAll('.cell.given').length + ', букв: ' + filledAtStart);
  check('ни одно слово не решено заранее', words0().every(w => !w.solved), words0().length + ' слов');
  check('в списке слов нет решённых', doc.querySelectorAll('.clue-item.solved').length === 0);
  check('клавиатура построена', doc.querySelectorAll('#keyboard .key').length > 30);
  check('таймер отключён: полоса времени скрыта, отсчёт не идёт', $('timebar').classList.contains('no-timer') && win.CrosswordGame.state.timerId === null, $('timebar').className);
  check('первое слово выбрано', $('clueText').textContent.length > 3, $('clueText').textContent.slice(0, 30) + '…');

  console.log('\n3. Подсказка');
  const hintsBefore = +$('hintCount').textContent;
  $('btn-hint').click();
  await sleep(60);
  check('подсказка израсходована', +$('hintCount').textContent === hintsBefore - 1, hintsBefore + ' → ' + $('hintCount').textContent);
  const givenCells = doc.querySelectorAll('.cell.given').length;
  check('буква открыта на поле', givenCells > 0, givenCells + ' открытых клеток');

  console.log('\n4. Ввод букв и неверное слово');
  const words = words0();
  const targetWord = words.filter(w => !w.solved && w.w.length >= 4)[0];
  openWordByIndex(win, doc, targetWord.i);
  await sleep(40);
  check('слово выбрано из списка', win.CrosswordGame.state.sel.wi === targetWord.i, '№' + targetWord.i);
  const wrongLetter = targetWord.w[0] === 'Я' ? 'Ю' : 'Я';
  key(wrongLetter.toLowerCase());
  await sleep(30);
  for (let i = 1; i < targetWord.w.length; i++) {
    key(wrongLetter === 'Я' ? 'ю' : 'я');   // заведомо не та буква
    await sleep(12);
  }
  await sleep(80);
  const badCells = doc.querySelectorAll('.cell.bad').length;
  const typed = doc.querySelectorAll('.cell .ch').length
    ? Array.from(doc.querySelectorAll('.cell .ch')).filter(el => el.textContent).length : 0;
  check('буквы попали в клетки', typed > 0, typed + ' букв на поле');
  check('слово помечено как неверное', badCells > 0, badCells + ' клеток');

  console.log('\n5. Прохождение уровня');
  // межстраничная реклама: должна вызываться сразу после последнего слова, до «салюта»
  const origAd = win.YaSDK.showFullscreenAd.bind(win.YaSDK);
  let adCalls = 0, adCb = null;
  win.GAME_CONFIG.adFirstLevelSkip = 0;   // разрешить рекламу и на 1-м уровне, чтобы проверить
  win.YaSDK.showFullscreenAd = function (cb) { adCalls++; adCb = cb; };
  await solveAll(win, doc, lv, key);
  await sleep(900);
  check('межстраничная реклама вызвана после последнего слова', adCalls === 1, adCalls + ' раз');
  check('на время рекламы игра на паузе', win.CrosswordGame.state.adOpen === true);
  check('экран победы ждёт закрытия рекламы («салюта» ещё нет)', !shown('ov-win'));
  adCb(true);   // эмулируем закрытие ролика
  await sleep(1200);   // «салют» + появление звёзд в showWin
  check('после рекламы показан экран победы («салют»)', shown('ov-win'));
  check('после рекламы пауза снята', win.CrosswordGame.state.adOpen === false);
  win.YaSDK.showFullscreenAd = origAd;
  // диагностика
  const st = win.CrosswordGame.state;
  const uns = st.model.words.filter(w => !w.solved);
  console.log('    решено слов: ' + (st.model.words.length - uns.length) + '/' + st.model.words.length +
    ', букв на поле: ' + Array.from(doc.querySelectorAll('.cell .ch')).filter(el => el.textContent).length);
  if (uns.length) console.log('    нерешённые: ' + uns.slice(0, 6).map(w => w.w + '[' + w.cells.map(c => c.value || '·').join('') + ']').join(' '));
  check('список слов закрылся', !shown('ov-clues'));
  check('оверлей победы показан', shown('ov-win'));
  check('звёзды выданы', doc.querySelectorAll('#starsRow .star.on').length >= 1, doc.querySelectorAll('#starsRow .star.on').length + ' из 3');
  check('уровень завершён', win.CrosswordGame.state.completed === true);
  check('прогресс: открыт 2-й уровень', win.CrosswordGame.state.level === 1 && win.LEVELS.total === 130);
  check('в итогах уровень и очки', /1 \/ 130/.test($('winStats').textContent) && /\+\d+/.test($('winStats').textContent), $('winStats').textContent.replace(/\s+/g, ' ').slice(0, 60));

  console.log('\n6. Переход на следующий уровень');
  $('btn-next').click();
  await sleep(400);
  check('играем уровень 2', $('hudLevel').textContent.includes('2'), $('hudLevel').textContent);
  check('таймер уровня 2 отключён', win.CrosswordGame.state.timerId === null && $('timebar').classList.contains('no-timer'));
  check('поле перерисовано', doc.querySelectorAll('.cell').length > 0);

  console.log('\n7. Пауза');
  $('btn-pause').click();
  await sleep(120);
  check('оверлей паузы показан', shown('ov-pause'));
  $('btn-resume').click();
  await sleep(120);
  check('пауза снята', !shown('ov-pause'));

  console.log('\n8. Экран уровней');
  $('btn-pause').click();
  await sleep(80);
  $('btn-menu').click();
  await sleep(120);
  check('вернулись в меню', shown('screen-menu'));
  $('btn-levels').click();
  await sleep(150);
  check('экран уровней открыт', shown('screen-levels'));
  const tiles = doc.querySelectorAll('.level-tile');
  check('130 плиток уровней', tiles.length === 130, tiles.length);
  check('1-й уровень пройден', tiles[0].classList.contains('done'));
  check('2-й уровень открыт', !tiles[1].classList.contains('locked'));
  // старт конкретного уровня кликом по плитке
  tiles[1].click();
  await sleep(200);
  check('уровень запускается с плитки', $('hudLevel').textContent.includes('2') && !$('screen-levels').classList.contains('show'), $('hudLevel').textContent);
  $('btn-pause').click(); await sleep(80); $('btn-menu').click(); await sleep(120);
  $('btn-levels').click(); await sleep(120);
  check('как играть открывается', (function () { $('btn-levels-back').click(); $('btn-howto').click(); return true; })());
  await sleep(120);
  check('окно «как играть» показано', shown('ov-howto'), doc.querySelectorAll('#howtoList li').length + ' пунктов');
  $('btn-howto-ok').click(); await sleep(80);
  check('3-й уровень закрыт', tiles[2].classList.contains('locked'));

  console.log('\n9. Итог');
  console.log(problems.length ? '  ✗ проблем: ' + problems.length : '  ✓ все проверки пройдены');
  if (problems.length) problems.forEach(p => console.log('    - ' + p));
  dom.window.close();
  process.exit(problems.length ? 1 : 0);
})().catch(e => { console.error('ТЕСТ УПАЛ:', e); process.exit(2); });

/* ---------- вспомогательные функции ---------- */
function openWordByIndex(win, doc, i) {
  doc.getElementById('btn-allwords').click();
  const item = doc.querySelector('.clue-item[data-wi="' + i + '"]');
  if (item) item.click();
}

async function solveAll(win, doc, lv, key) {
  const sleep2 = (ms) => new Promise(r => setTimeout(r, ms));
  const words = win.CrosswordGame.state.model.words;
  for (let i = 0; i < lv.words.length; i++) {
    if (words[i].solved) continue;                 // слово уже открыто заранее
    openWordByIndex(win, doc, i);
    await sleep2(20);
    if (win.CrosswordGame.state.sel.wi !== i) { console.log('    ! слово', lv.words[i].w, 'не выбралось'); }
    // игрок видит выделенную клетку и вводит нужную букву
    for (let step = 0; step < 24 && !words[i].solved; step++) {
      const cell = words[i].cells[win.CrosswordGame.state.sel.ci];
      if (!cell) break;
      key(cell.letter.toLowerCase());
      await sleep2(8);
    }
    await sleep2(20);
  }
  await sleep2(250);
}
