/**
 * Команды игрока: клики по грядкам, быстрые действия, покупки.
 * Связывают интерфейс и 3D-мир с игровой логикой.
 */
import { CROPS } from './config/crops.js';

const VERBS = { plant: 'посадки', water: 'полива', harvest: 'сбора' };

/** Обход «змейкой», чтобы фермер ходил поменьше. */
const SNAKE = Array.from({ length: 16 }, (_, i) => {
  const row = Math.floor(i / 4);
  const col = i % 4;
  return row * 4 + (row % 2 ? 3 - col : col);
}).reverse();

export function createActions({ game, engine, sound, onNewGame }) {
  let world = null;
  let ui = null;

  /** Ресурсы, уже «занятые» задачами в очереди. */
  function reserved() {
    const total = { credits: 0, water: 0 };
    for (const task of world.astronaut.queuedTasks) {
      const action = game.plotAction(task.plot, task.cropId);
      if (action.type !== task.type) continue;
      if (action.type === 'water') total.water += action.cost;
      if (action.type === 'plant' || action.type === 'clear') total.credits += action.cost;
    }
    return total;
  }

  function check(action) {
    const held = reserved();
    const { state } = game;
    const saved = { credits: state.credits, water: state.water };
    state.credits -= held.credits;
    state.water -= held.water;
    const result = game.checkAction(action);
    Object.assign(state, saved);
    return result;
  }

  function queuePlot(plot) {
    const action = game.plotAction(plot);
    if (action.type === 'wait') return { ok: false, silent: true };
    if (world.astronaut.queued.has(plot)) return { ok: false, silent: true };
    const result = check(action);
    if (!result.ok) return result;
    world.astronaut.enqueue({ plot, type: action.type, cropId: action.cropId });
    return { ok: true };
  }

  const api = {
    connect(parts) {
      world = parts.world;
      ui = parts.ui;
    },

    plot(index) {
      const result = queuePlot(index);
      if (result.ok) sound.play('click');
      else if (!result.silent) {
        sound.play('soft');
        ui.feed.toast(result.reason);
      }
    },

    all(type) {
      const targets = SNAKE.filter((i) => game.state.plots[i].unlocked && game.plotAction(i).type === type);
      let added = 0;
      for (const index of targets) {
        const result = queuePlot(index);
        if (result.ok) added += 1;
        else if (!result.silent) {
          ui.feed.toast(result.reason);
          break;
        }
      }
      if (added) sound.play('click');
      else if (!targets.length) ui.feed.toast(`Сейчас нет грядок для ${VERBS[type]}`);
    },

    cancelQueue() {
      world.astronaut.clearQueue();
      sound.play('soft');
    },

    queueLength() {
      return world ? world.astronaut.queuedTasks.length : 0;
    },

    selectCrop(id) {
      const result = game.selectCrop(id);
      sound.play(result.ok ? 'click' : 'soft');
      if (!result.ok) ui.feed.toast(result.reason);
    },

    selectByNumber(number) {
      const crop = CROPS[number - 1];
      if (crop) this.selectCrop(crop.id);
    },

    buy(id) {
      const result = game.buyUpgrade(id);
      if (!result.ok) {
        sound.play('soft');
        ui.feed.toast(result.reason);
      }
      ui.drawer.render();
    },

    sellAll() {
      const result = game.sellAll();
      if (result.ok) {
        ui.pulse('credits');
        ui.feed.toast(`Колония купила урожай: +${result.amount} кредитов`, 'good');
      } else ui.feed.toast(result.reason);
      ui.drawer.render();
    },

    sendOrder(id) {
      const result = game.sendOrder(id);
      if (result.ok) {
        ui.pulse('credits');
        ui.drawer.close();
      } else if (result.reason) ui.feed.toast(result.reason);
      ui.drawer.render();
    },

    toggleSound() {
      game.state.muted = !game.state.muted;
      sound.unlock();
      sound.play('click');
    },

    resetView() {
      engine.resetView();
    },

    start() {
      sound.unlock();
      sound.play('quest');
      game.state.seenIntro = true;
      ui.hideIntro();
      engine.startGame();
    },

    newGame() {
      onNewGame();
    },
  };
  return api;
}
