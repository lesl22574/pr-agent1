// ============================================================
// MAIN: связывается с DOM. Сцена Three.js рисует 3D, игра ведёт
// правила, а этот файл только отображает состояние и ловит клики.
// ============================================================
import * as THREE from 'three';
import { RobotArenaScene } from './scene3d.js';
import { RobotCardGame } from './game.js';
import { CARDS, CARD_TYPE_META, ROBOT_DEFS, iconSvg, cardStat } from './data.js';
import { initYandexGames, gameReady, getLanguage, detectLanguage, showFullscreenAd } from './yandex.js';

const $ = (id) => document.getElementById(id);
const container = $('scene-container');
const scene = new RobotArenaScene(container);

const els = {
  hand: $('hand'),
  logList: $('log-list'),
  banner: $('banner'),
  bannerTitle: $('banner-title'),
  bannerSub: $('banner-sub'),
  playedTray: $('played-tray'),
  fxLayer: $('fx-layer'),
  endBtn: $('btn-end-turn'),
  endCost: $('end-turn-cost'),
  selectedInfo: $('selected-info'),
  roundPill: $('round-pill'),
  phasePill: $('phase-pill'),
  intro: $('intro-overlay'),
  help: $('help-overlay'),
  endOverlay: $('end-overlay'),
};

$('logo-icon').innerHTML = iconSvg('bot');
$('badge-player').innerHTML = iconSvg('bot');
$('badge-enemy').innerHTML = iconSvg('bot');

let game = null;
let selectedRobotId = ROBOT_DEFS[0].id;
let enemyRobotId = ROBOT_DEFS[1].id;
let bannerTimer = null;

// Фоновая сцена под стартовым экраном: два робота уже стоят на арене.
scene.setRobot('player', ROBOT_DEFS[0]);
scene.setRobot('enemy', ROBOT_DEFS[1]);

function randomOther(id) {
  const pool = ROBOT_DEFS.filter((d) => d.id !== id);
  return pool[Math.floor(Math.random() * pool.length)].id;
}

function hexToCss(hex) { return `#${hex.toString(16).padStart(6, '0')}`; }

// ---------------- Стартовый экран ----------------
function buildRobotChoice() {
  const wrap = $('robot-choice');
  wrap.innerHTML = '';
  for (const def of ROBOT_DEFS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'robot-option' + (def.id === selectedRobotId ? ' picked' : '');
    btn.dataset.robotId = def.id;
    btn.innerHTML = `
      <div class="ro-icon" style="background: linear-gradient(135deg, ${hexToCss(def.colors.accent)}, ${hexToCss(def.colors.primary)})">${iconSvg('bot')}</div>
      <h3>${def.name}</h3>
      <div class="ro-title">${def.title}</div>
      <p>${def.desc}</p>
      <div class="ro-stats">
        <span class="ro-stat">HP ${def.hp}</span>
        <span class="ro-stat">Энергия ${def.maxEnergy}</span>
        <span class="ro-stat gold">${def.bonus.label}</span>
      </div>`;
    btn.addEventListener('click', () => {
      selectedRobotId = def.id;
      scene.sound.unlock(); scene.sound.click();
      wrap.querySelectorAll('.robot-option').forEach((b) => b.classList.toggle('picked', b.dataset.robotId === def.id));
      // Тут же показываем выбранного робота на живой 3D-сцене
      const fresh = ROBOT_DEFS.find((d) => d.id === def.id);
      scene.setRobot('player', fresh);
    });
    wrap.appendChild(btn);
  }
}
buildRobotChoice();

// Yandex Games SDK (подключается по URL в src/yandex.js):
// после инициализации SDK определяем язык его готовым методом
// (ysdk.environment.i18n.lang, без отдельной настройки) и сигнализируем готовность.
document.documentElement.lang = getLanguage();
initYandexGames().then(async () => {
  document.documentElement.lang = await detectLanguage();
  gameReady();
});

// ---------------- Игровые callbacks ----------------
const callbacks = {
  onChange: (g) => renderAll(g),
  onLog: (msg, kind) => addLog(msg, kind),
  onBanner: (title, sub) => showBanner(title, sub),
  onFloatingText: (side, text, kind) => spawnFloatingText(side, text, kind),
  onPlayedCard: (side, card) => showPlayedChip(side, card),
  onGameOver: (winner, stats) => showEnd(winner, stats),
};

function ensureGame() {
  if (!game) game = new RobotCardGame(scene, callbacks);
  return game;
}

function startBattle(playerId, enemyId) {
  scene.sound.unlock();
  enemyRobotId = enemyId;
  els.intro.classList.add('hidden');
  els.endOverlay.classList.add('hidden');
  els.logList.innerHTML = '';
  els.playedTray.innerHTML = '';
  ensureGame().reset(playerId, enemyId);
}

$('btn-start').addEventListener('click', () => {
  scene.sound.select();
  startBattle(selectedRobotId, randomOther(selectedRobotId));
});

$('btn-again').addEventListener('click', () => {
  scene.sound.click();
  startBattle(selectedRobotId, randomOther(selectedRobotId));
});

$('btn-change-robot').addEventListener('click', () => {
  scene.sound.click();
  els.endOverlay.classList.add('hidden');
  els.intro.classList.remove('hidden');
  // вернём роботов в исходное положение для предпросмотра
  const pDef = ROBOT_DEFS.find((d) => d.id === selectedRobotId);
  scene.setRobot('player', pDef);
  scene.setRobot('enemy', ROBOT_DEFS.find((d) => d.id !== selectedRobotId));
  scene.resetRobotTransform('player');
  scene.resetRobotTransform('enemy');
});

$('btn-restart').addEventListener('click', () => {
  if (!game) return;
  scene.sound.click();
  startBattle(selectedRobotId, enemyRobotId);
});

$('btn-end-turn').addEventListener('click', async () => {
  if (!game) return;
  scene.sound.click();
  await game.endPlayerTurn();
});

$('btn-help').addEventListener('click', () => { scene.sound.click(); els.help.classList.remove('hidden'); });
$('btn-help-close').addEventListener('click', () => els.help.classList.add('hidden'));
els.help.addEventListener('click', (e) => { if (e.target === els.help) els.help.classList.add('hidden'); });

$('btn-sound').addEventListener('click', (e) => {
  scene.sound.enabled = !scene.sound.enabled;
  e.currentTarget.classList.toggle('off', !scene.sound.enabled);
  if (scene.sound.enabled) { scene.sound.unlock(); scene.sound.click(); }
});

// ---------------- Рендер ----------------
function renderAll(g) {
  const s = g.snapshot();
  renderFighter('player', s.player, true, g);
  renderFighter('enemy', s.enemy, false, g);
  renderHand(g);
  $('deck-count').textContent = s.player ? s.player.deckCount : 0;
  $('deck-enemy').textContent = s.enemy ? `Колода: ${s.enemy.deckCount} · карт: ${s.enemy.handCount}` : '';

  els.roundPill.textContent = `Раунд ${s.round}`;
  const myTurn = s.phase === 'player';
  els.phasePill.textContent = s.phase === 'ended' ? 'Бой окончен'
    : s.phase === 'player' ? 'Ваш ход' : 'Ход врага';
  els.phasePill.classList.toggle('enemy-phase', !myTurn && s.phase !== 'ended');

  els.endBtn.disabled = !(myTurn && !s.busy);
  els.endCost.textContent = myTurn ? 'Передать ход врагу' : 'Ходит враг…';
  const handCount = s.player ? s.player.handCount : 0;
  els.selectedInfo.textContent = s.phase === 'ended'
    ? 'Бой окончен'
    : myTurn && !s.busy
      ? `Клик — сразу разыграть карту · в руке: ${handCount}`
      : myTurn
        ? 'Карта разыгрывается…'
        : 'Ходит враг…';
  els.selectedInfo.classList.toggle('has-selection', myTurn && !s.busy);
}

function renderFighter(side, v, isPlayer, g) {
  if (!v) return;
  const hpFrac = Math.max(0, v.hp / v.maxHp);
  const hpEl = $(`hp-${side}`);
  hpEl.style.width = `${hpFrac * 100}%`;
  hpEl.classList.toggle('low', hpFrac <= 0.28);

  // Полоса щита поверх здоровья: щит рисуем от левого края (игрок) или правого (враг)
  const shEl = $(`shield-${side}`);
  const shieldFrac = Math.min(1, v.shield / v.maxHp);
  shEl.style.width = `${shieldFrac * 100}%`;
  shEl.className = 'shield-fill ' + (isPlayer ? 'from-left' : 'from-right');
  shEl.style.left = isPlayer ? `${hpFrac * 100}%` : '';
  shEl.style.right = isPlayer ? '' : `${hpFrac * 100}%`;

  $(`hptext-${side}`).textContent = `${v.hp} / ${v.maxHp}`;
  $(`name-${side}`).textContent = isPlayer ? `Вы · ${v.name}` : v.name;
  $(`class-${side}`).textContent = v.def.title;
  $(`bonus-${side}`).textContent = v.bonusLabel;

  // Энергия: только игроку показываем шарики; врагу — нейтрально
  const orbs = $(`energy-${side}`);
  if (orbs) {
    orbs.innerHTML = '';
    if (isPlayer) {
      for (let i = 0; i < Math.max(v.maxEnergy, v.energy); i++) {
        const o = document.createElement('span');
        o.className = 'energy-orb' + (i >= v.energy ? ' spent' : '');
        orbs.appendChild(o);
      }
    }
  }

  const shChip = $(`status-shield-${side}`);
  shChip.hidden = v.shield <= 0;
  shChip.textContent = `Щит: ${v.shield}`;

  const evChip = $(`status-evasion-${side}`);
  evChip.hidden = v.evasion <= 0;
  if (v.evasion > 0) evChip.textContent = `Уклонение ×${v.evasion}`;

  const bfChip = $(`status-buff-${side}`);
  bfChip.hidden = v.nextBonus <= 0;
  if (v.nextBonus > 0) bfChip.textContent = `Атака +${v.nextBonus}`;
}

function renderHand(g) {
  const hand = els.hand;
  hand.innerHTML = '';
  if (!g.player) return;
  const cards = g.player.hand;
  const myTurn = g.phase === 'player' && !g.busy;

  cards.forEach((inst, i) => {
    const card = CARDS[inst.cardId];
    const meta = CARD_TYPE_META[card.type];
    const affordable = card.cost <= g.player.energy;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `game-card ${meta.className}${affordable ? '' : ' unaffordable'}`;
    const rot = (i - (cards.length - 1) / 2) * 3.2;
    btn.style.setProperty('--rot', `${rot}deg`);
    btn.style.setProperty('--accent', hexToCss(card.color));
    btn.style.zIndex = 10 + i;
    btn.disabled = !myTurn;
    btn.setAttribute('aria-label', `${card.name}: ${card.desc}, стоимость ${card.cost}`);
    const statLabel = card.type === 'attack' ? 'урон'
      : card.shield ? 'щит'
      : card.heal ? 'ремонт'
      : card.evasion ? 'манёвр'
      : card.draw || card.nextBonus ? 'эффект'
      : card.energy ? 'энергия'
      : 'эффект';
    btn.innerHTML = `
      <span class="corner c-tl"></span><span class="corner c-tr"></span>
      <span class="corner c-bl"></span><span class="corner c-br"></span>
      <div class="card-top">
        <span class="card-type">${meta.label}</span>
        <span class="card-cost ${affordable ? '' : 'too-expensive'}"><span>${card.cost}</span></span>
      </div>
      <div class="card-art">
        <span class="art-orbit o1"></span><span class="art-orbit o2"></span>
        ${iconSvg(card.icon, 'card-art-svg')}
      </div>
      <div class="card-name">${card.name}</div>
      <div class="card-desc">${card.desc}</div>
      <div class="card-stat"><span class="stat-label">${statLabel}</span><strong>${cardStat(card)}</strong></div>
      <div class="card-hint-line"></div>`;
    btn.addEventListener('click', async () => {
      const ok = await g.playCardFromHand(inst.uid);
      if (!ok) {
        btn.classList.add('shake');
        setTimeout(() => btn.classList.remove('shake'), 320);
      }
    });
    hand.appendChild(btn);
  });
}

// ---------------- Вспомогательные эффекты UI ----------------
function addLog(msg, kind) {
  const div = document.createElement('div');
  div.className = `log-line ${kind || ''}`;
  div.textContent = msg;
  els.logList.appendChild(div);
  while (els.logList.children.length > 40) els.logList.firstChild.remove();
  els.logList.scrollTop = els.logList.scrollHeight;
}

function showBanner(title, sub) {
  els.bannerTitle.textContent = title;
  els.bannerSub.textContent = sub || '';
  els.banner.classList.remove('show');
  void els.banner.offsetWidth; // перезапуск анимации
  els.banner.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => els.banner.classList.remove('show'), 2250);
}

function showPlayedChip(side, card) {
  const meta = CARD_TYPE_META[card.type];
  const chip = document.createElement('div');
  chip.className = `played-chip ${card.type} ${side === 'enemy' ? 'enemy' : ''}`;
  chip.textContent = `${side === 'player' ? 'Вы' : 'Враг'}: ${card.name}`;
  chip.title = meta.label;
  els.playedTray.appendChild(chip);
  setTimeout(() => chip.classList.add('fading'), 2600);
  setTimeout(() => chip.remove(), 3300);
  while (els.playedTray.children.length > 5) els.playedTray.firstChild.remove();
}

function spawnFloatingText(side, text, kind) {
  const world = scene.chestWorld(side);
  world.y += 1.1;
  const p = scene.projectToScreen(world);
  const div = document.createElement('div');
  div.className = `float-text ${kind || 'damage'}`;
  div.textContent = text;
  div.style.left = `${p.x + (Math.random() * 36 - 18)}px`;
  div.style.top = `${p.y}px`;
  els.fxLayer.appendChild(div);
  setTimeout(() => div.remove(), 1200);
}

function showEnd(winner, stats) {
  const won = winner === 'player';
  $('end-kicker').textContent = won ? 'Противник выведен из строя' : 'Ваш робот выведен из строя';
  $('end-title').textContent = won ? 'Победа!' : 'Поражение';
  $('end-text').textContent = won
    ? 'Отличная тактика: атака и защита сработали как единый механизм.'
    : 'Враг оказался сильнее в этот раз. Попробуйте другую раскладку карт или робота.';
  $('end-stats').innerHTML = `
    <span class="end-stat">Раундов: <b>${stats.round}</b></span>
    <span class="end-stat">Ваш робот: <b>${stats.playerHp} HP</b></span>
    <span class="end-stat">Враг: <b>${stats.enemyHp} HP</b></span>`;
  // Реклама после боя: пока заглушка в src/yandex.js (ничего не показывает)
  showFullscreenAd();
  setTimeout(() => els.endOverlay.classList.remove('hidden'), 450);
}

// Клавиатура: Enter — завершить ход, Escape — закрыть помощь
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') els.help.classList.add('hidden');
  if (e.key === 'Enter' && game && els.intro.classList.contains('hidden') && els.endOverlay.classList.contains('hidden')) {
    game.endPlayerTurn();
  }
});
