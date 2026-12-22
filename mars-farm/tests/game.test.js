import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BALANCE } from '../src/config/balance.js';
import { CROP_BY_ID } from '../src/config/crops.js';
import { STARTING_PLOTS } from '../src/config/layout.js';
import { Game } from '../src/game/Game.js';
import { loadState, saveState } from '../src/game/save.js';
import { createInitialState, normalizeState } from '../src/game/state.js';

const PLOT = STARTING_PLOTS[0];

/** Детерминированный генератор, чтобы тесты были повторяемыми. */
function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createGame(overrides = {}) {
  const state = { ...createInitialState(), ...overrides };
  return new Game({ state, rng: seeded(7) });
}

function run(game, seconds, step = 0.1) {
  for (let t = 0; t < seconds; t += step) game.update(step);
}

test('полный цикл: посадить → полить → вырастить → собрать', () => {
  const game = createGame();
  const { credits } = game.state;

  assert.equal(game.plotAction(PLOT).type, 'plant');
  assert.ok(game.perform(PLOT, 'plant', 'potato').ok);
  assert.equal(game.state.credits, credits - CROP_BY_ID.potato.seedCost);

  assert.equal(game.plotAction(PLOT).type, 'water');
  run(game, 5);
  assert.equal(game.state.plots[PLOT].crop.progress, 0, 'без полива растение ждёт');

  assert.ok(game.perform(PLOT, 'water').ok);
  run(game, CROP_BY_ID.potato.growTime + 1);
  assert.equal(game.state.plots[PLOT].crop.progress, 1);

  assert.ok(game.perform(PLOT, 'harvest').ok);
  assert.equal(game.state.inventory.potato, 1);
  assert.equal(game.state.plots[PLOT].crop, null);
  assert.ok(game.state.xp >= CROP_BY_ID.potato.xp);
});

test('культуре с несколькими поливами нужен каждый из них', () => {
  const game = createGame({ level: 2, credits: 100 });
  game.perform(PLOT, 'plant', 'tomato');
  game.perform(PLOT, 'water');
  run(game, CROP_BY_ID.tomato.growTime);
  assert.ok(game.state.plots[PLOT].crop.progress < 0.51);
  assert.equal(game.plotAction(PLOT).type, 'water');
  game.perform(PLOT, 'water');
  run(game, CROP_BY_ID.tomato.growTime);
  assert.equal(game.state.plots[PLOT].crop.progress, 1);
});

test('устаревшее действие ничего не меняет', () => {
  const game = createGame();
  const result = game.perform(PLOT, 'harvest');
  assert.equal(result.ok, false);
  assert.equal(result.stale, true);
});

test('продажа склада добавляет кредиты и засчитывается целью', () => {
  const game = createGame({ inventory: { potato: 3 }, quest: { index: 3, progress: 0 } });
  const before = game.state.credits;
  const result = game.sellAll();
  assert.equal(result.amount, 36);
  assert.equal(game.state.quest.index, 4, 'цель «Привет, Земля!» выполнена');
  assert.ok(game.state.credits >= before + 36);
});

test('заказ с Земли отправляется ракетой и даёт опыт', () => {
  const game = createGame({ inventory: { potato: 5 } });
  const [order] = game.state.orders;
  assert.ok(game.sendOrder(order.id).ok);
  assert.equal(game.state.inventory.potato, 2);
  assert.ok(game.state.rocketAway > 0);

  run(game, BALANCE.orders.refreshDelay * BALANCE.orders.slots + 1);
  assert.equal(game.state.rocketAway, 0);
  assert.equal(game.state.orders.length, BALANCE.orders.slots, 'появляются новые заказы');
});

test('если всё потрачено, колония дарит семена картофеля', () => {
  const game = createGame({ credits: 0 });
  const action = game.plotAction(PLOT, 'potato');
  assert.equal(action.cost, 0);
  assert.ok(game.perform(PLOT, 'plant', 'potato').ok);
});

test('расчистка грядки и покупка улучшения тратят кредиты', () => {
  const game = createGame({ credits: 200 });
  const locked = game.state.plots.findIndex((p) => !p.unlocked);
  assert.equal(game.plotAction(locked).type, 'clear');
  assert.ok(game.perform(locked, 'clear').ok);
  assert.equal(game.state.credits, 200 - BALANCE.plotCosts[0]);

  const power = game.stats.solarPower;
  assert.ok(game.buyUpgrade('solar').ok);
  assert.ok(game.stats.solarPower > power);
});

test('дрон открывается по уровню и сам поливает грядки', () => {
  const locked = createGame({ credits: 1000 });
  assert.equal(locked.buyUpgrade('waterDrone').ok, false);

  const game = createGame({ level: 3, credits: 1000 });
  assert.ok(game.buyUpgrade('waterDrone').ok);
  game.perform(PLOT, 'plant', 'potato');
  run(game, BALANCE.drone.travelTime + 1.5);
  assert.ok(game.state.plots[PLOT].crop.moisture > 0);
});

test('ночью панели отдыхают, а светогриб растёт быстрее', () => {
  const game = createGame({ level: 6, credits: 500, clock: { sol: 1, t: 0.02 } });
  game.perform(PLOT, 'plant', 'glowshroom');
  game.perform(PLOT, 'water');
  run(game, 10);
  assert.equal(game.flows.solar, 0);
  const expected = (10 * CROP_BY_ID.glowshroom.nightBoost) / CROP_BY_ID.glowshroom.growTime;
  assert.ok(Math.abs(game.state.plots[PLOT].crop.progress - expected) < 0.02);
});

test('пыльный ветер приходит с предупреждением и уходит', () => {
  const game = createGame();
  game.state.weather.nextStorm = BALANCE.weather.warning + 1;
  const events = [];
  for (const name of ['weather:warning', 'weather:storm', 'weather:clear']) {
    game.bus.on(name, () => events.push(name));
  }
  run(game, BALANCE.weather.warning + BALANCE.weather.duration[1] + 3);
  assert.deepEqual(events, ['weather:warning', 'weather:storm', 'weather:clear']);
});

test('сохранение восстанавливается и дополняется новыми полями', () => {
  const memory = new Map();
  const storage = {
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => memory.set(k, v),
    removeItem: (k) => memory.delete(k),
  };
  const game = createGame();
  game.perform(PLOT, 'plant', 'carrot');
  saveState(game.state, storage);

  const restored = loadState(storage);
  assert.equal(restored.plots[PLOT].crop.id, 'carrot');

  const old = { version: 1, credits: 5, plots: [{ unlocked: true, crop: { id: 'kiwi' } }] };
  const migrated = normalizeState(old);
  assert.equal(migrated.credits, 5);
  assert.equal(migrated.plots[0].crop, null, 'неизвестная культура убирается');
  assert.equal(migrated.plots.length, 16);
});
