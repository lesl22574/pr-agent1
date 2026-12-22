/** Точка входа: собирает игру из логики, 3D-мира, интерфейса и звука. */
import '@fontsource-variable/rubik';
import '@fontsource-variable/unbounded';
import './styles.css';

import { createActions } from './actions.js';
import { createSound } from './audio/sound.js';
import { BALANCE } from './config/balance.js';
import { CROP_BY_ID } from './config/crops.js';
import { SITES } from './config/layout.js';
import { UPGRADE_BY_ID } from './config/upgrades.js';
import { Game } from './game/Game.js';
import { clearSave, loadState, saveState } from './game/save.js';
import { createInput } from './input.js';
import { plotTooltip } from './ui/tooltip.js';
import { createUI, rewardHtml } from './ui/UI.js';
import { icon } from './ui/icons.js';
import { createEngine } from './world/engine.js';
import { createWorld } from './world/World.js';
import { renderThumbnails } from './world/thumbnails.js';

const game = new Game({ state: loadState() });
const { bus, state } = game;
const engine = createEngine(document.getElementById('scene'));
const sound = createSound(() => state.muted);

let resetting = false;
const save = () => {
  if (!resetting) saveState(state);
};

const actions = createActions({
  game,
  engine,
  sound,
  onNewGame() {
    resetting = true;
    clearSave();
    window.location.reload();
  },
});

const thumbnails = renderThumbnails();
const world = createWorld(engine, game, {
  onTaskResult(task, result) {
    if (!result.ok && result.reason) ui.feed.toast(result.reason);
  },
});
const ui = createUI({ root: document.getElementById('ui'), game, thumbnails, actions });
actions.connect({ world, ui });

// ---------- Реакция интерфейса и звука на события ----------
const floatAt = (index, html, kind) => ui.feed.float(world.plotToScreen(index), html, kind);

bus.on('crop:planted', ({ index, free }) => {
  sound.play('plant');
  floatAt(index, free ? 'подарок!' : `−${CROP_BY_ID[state.plots[index].crop.id].seedCost} ${icon('coin')}`);
});
bus.on('crop:watered', ({ index }) => {
  sound.play('water');
  floatAt(index, `−${BALANCE.waterPerWatering} ${icon('drop')}`, 'water');
});
bus.on('crop:harvested', ({ index, cropId, xp }) => {
  sound.play('harvest');
  floatAt(index, `<img src="${thumbnails.crops[cropId]}" alt=""> +1 ${CROP_BY_ID[cropId].name} · +${xp} ${icon('star')}`, 'good');
  if (ui.drawer.openId === 'storage') ui.drawer.render();
});
bus.on('plot:cleared', ({ index }) => {
  sound.play('dig');
  floatAt(index, 'Новая грядка!', 'good');
});
bus.on('crop:ripe', () => sound.play('click'));
bus.on('market:sold', () => {
  sound.play('coin');
  ui.pulse('credits');
});
bus.on('order:sent', ({ order }) => {
  sound.play('rocket');
  ui.feed.toast(`${icon('rocket')} Груз летит на Землю! &nbsp;${rewardHtml(order.reward)}`, 'good', 4200);
});
bus.on('upgrade:bought', ({ id, level }) => {
  sound.play('build');
  ui.feed.toast(`${icon('build')} ${UPGRADE_BY_ID[id].name}: уровень ${level}`, 'good');
});
bus.on('quest:completed', ({ quest }) => {
  sound.play('quest');
  ui.pulse('quest');
  ui.feed.toast(`${icon('check')} Цель «${quest.title}» выполнена! &nbsp;${rewardHtml(quest.reward)}`, 'good', 4500);
});
bus.on('level:up', ({ level, crops, upgrades }) => {
  sound.play('level');
  ui.pulse('level');
  const unlocked = [...crops.map((c) => c.name), ...upgrades.map((u) => u.name)];
  ui.feed.toast(`${icon('star')} Уровень ${level}!${unlocked.length ? ` Открыто: ${unlocked.join(', ')}` : ''}`, 'level', 5000);
  if (ui.drawer.openId) ui.drawer.render();
});
bus.on('orders:changed', () => {
  if (ui.drawer.openId === 'storage') ui.drawer.render();
});
bus.on('market:sold', () => {
  if (ui.drawer.openId === 'storage') ui.drawer.render();
});
bus.on('weather:warning', () => {
  sound.play('wind');
  ui.feed.toast(`${icon('wind')} Скоро налетит пыльный ветер — запасаем энергию`, 'info', 4500);
});
bus.on('weather:clear', () => ui.feed.toast(`${icon('sun')} Небо прояснилось`));
bus.on('sol:new', ({ sol }) => ui.feed.toast(`${icon('sun')} Наступил сол ${sol}`));

// ---------- Ввод ----------
let touchTimer = 0;
const input = createInput({
  engine,
  world,
  onClick(target, event) {
    if (ui.introOpen) return;
    sound.unlock();
    if (target.plot !== undefined) {
      actions.plot(target.plot);
      // Наведения на сенсорных экранах нет: по тапу на растущую грядку показываем таймер
      if (event.pointerType !== 'mouse') {
        window.clearTimeout(touchTimer);
        if (game.plotAction(target.plot).type === 'wait') {
          ui.tooltip.show(plotTooltip(game, target.plot), event.clientX, event.clientY);
          touchTimer = window.setTimeout(() => ui.tooltip.hide(), 2200);
        } else ui.tooltip.hide();
      }
    } else if (target.site) {
      sound.play('click');
      ui.drawer.open(target.site.panel);
    }
  },
  onHover(target, pointer) {
    if (ui.introOpen || !target || !pointer) {
      world.setHighlight(null);
      if (pointer) ui.tooltip.hide();
      return;
    }
    if (target.plot !== undefined) {
      world.setHighlight(target.plot);
      ui.tooltip.show(plotTooltip(game, target.plot), pointer.x, pointer.y);
    } else {
      world.setHighlight(null);
      const { title, hint } = target.site;
      ui.tooltip.show(`<div class="tip-title">${title}</div><div class="tip-status">${hint}</div>`, pointer.x, pointer.y);
    }
  },
});
// Касание тоже вызывает pointerleave сразу после отпускания пальца — подсказку от тапа не трогаем
engine.renderer.domElement.addEventListener('pointerleave', (event) => {
  if (event.pointerType === 'mouse') ui.tooltip.hide();
});

window.addEventListener('keydown', (event) => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  if (ui.introOpen) return;
  sound.unlock();
  const code = event.code;
  if (/^Digit[1-9]$/.test(code)) actions.selectByNumber(Number(code.slice(5)));
  else if (code === 'KeyQ') actions.all('plant');
  else if (code === 'KeyW') actions.all('water');
  else if (code === 'KeyE') actions.all('harvest');
  else if (code === 'KeyB') ui.drawer.toggle('shop');
  else if (code === 'KeyR') ui.drawer.toggle('storage');
  else if (code === 'KeyH') ui.drawer.toggle('help');
  else if (code === 'KeyM') actions.toggleSound();
  else if (code === 'KeyV') actions.resetView();
  else if (code === 'Escape') ui.drawer.close();
});

// ---------- Сохранение ----------
window.setInterval(save, BALANCE.autosaveInterval * 1000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') save();
});
window.addEventListener('pagehide', save);

// ---------- Игровой цикл ----------
engine.showIntro();
ui.showIntro();

let last = null;
let time = 0;
engine.renderer.setAnimationLoop((now) => {
  const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.25);
  last = now;
  time += dt;
  if (!ui.introOpen) game.update(dt);
  engine.update(dt, time);
  world.update(dt, time);
  input.update();
  ui.update();
  engine.render();
});

document.getElementById('boot')?.remove();

// Удобно для отладки и доработки: marsFarm.game.state в консоли браузера.
window.marsFarm = { game, world, engine, ui, actions, sites: SITES };
