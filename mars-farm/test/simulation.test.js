import { ANIMAL_PRODUCTS } from '../src/config/animals.js';
import { DISHES, PRODUCTS } from '../src/config/dishes.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BALANCE } from '../src/config/balance.js';
import { BUILDINGS } from '../src/config/buildings.js';
import { CROPS, CROP_IDS } from '../src/config/crops.js';
import { MAP } from '../src/config/map.js';
import { QUESTS } from '../src/config/quests.js';
import { STAGES } from '../src/config/stages.js';
import { EventBus } from '../src/core/events.js';
import { createRng } from '../src/core/rng.js';
import { Simulation } from '../src/sim/Simulation.js';
import { createState, restoreState } from '../src/sim/state.js';

const newSim = (patch = {}) =>
  new Simulation({ bus: new EventBus(), rng: createRng(7), state: { ...createState(), ...patch } });

const collect = (sim, type) => {
  const list = [];
  sim.bus.on(type, (payload) => list.push(payload));
  return list;
};

test('в начале игры стоят купол с девятью грядками, панели и ледобур', () => {
  const { state } = newSim();
  assert.equal(Object.keys(state.beds).length, 9);
  assert.deepEqual(
    Object.values(state.buildings).map((b) => b.type).sort(),
    ['dome', 'drill', 'solar'],
  );
});

test('полный цикл: посадка → рост → сбор → продажа', () => {
  const sim = newSim();
  const { state } = sim;
  assert.equal(sim.tend('dome-a:0', 'salad').action, 'plant');
  assert.equal(state.credits, BALANCE.start.credits - CROPS.salad.seedPrice);
  assert.equal(sim.bedAction('dome-a:0'), 'wait');

  sim.step(CROPS.salad.growTime + 0.6);
  assert.equal(sim.bedAction('dome-a:0'), 'harvest');

  const { amount } = sim.tend('dome-a:0');
  assert.ok(amount >= 2 && amount <= 3);
  assert.equal(state.store.salad, amount);
  assert.equal(state.beds['dome-a:0'].crop, null);

  const before = state.credits;
  assert.equal(sim.sell('salad', 99).credits, amount * CROPS.salad.sellPrice);
  assert.equal(state.credits, before + amount * CROPS.salad.sellPrice);
});

test('без полива рост замирает, а после полива продолжается', () => {
  const sim = newSim({ water: 0, credits: 500, stage: 7, life: STAGES[7].life });
  sim.state.buildings['pad-2'].type = 'solar'; // убираем добычу воды
  sim.plant('dome-a:0', 'pumpkin');
  const dry = collect(sim, 'dry');
  sim.step(60);
  const bed = sim.state.beds['dome-a:0'];
  const paused = bed.growth;
  assert.equal(dry.length, 1);
  assert.equal(bed.moisture, 0);
  sim.step(30);
  assert.equal(bed.growth, paused);

  sim.state.water = 5;
  assert.equal(sim.tend('dome-a:0').action, 'water');
  sim.step(10);
  assert.ok(bed.growth > paused);
});

test('закрытые культуры и нехватка кредитов вежливо отклоняются', () => {
  const sim = newSim();
  assert.equal(sim.plant('dome-a:0', 'glowshroom').reason, 'locked');
  sim.state.credits = 0;
  assert.equal(sim.plant('dome-a:0', 'salad').reason, 'credits');
  assert.equal(sim.state.beds['dome-a:0'].crop, null);
});

test('энергия растёт днём, тратится ночью и никогда не выходит за пределы', () => {
  const sim = newSim();
  sim.setWeather('clear');
  sim.state.time = BALANCE.solSeconds * 0.5;
  assert.ok(sim.energyRate > 0);
  sim.state.time = 0;
  assert.ok(sim.energyRate < 0);

  const power = collect(sim, 'power');
  sim.state.energy = 1;
  sim.step(10);
  assert.equal(sim.state.energy, 0);
  assert.equal(sim.state.powered, false);
  assert.equal(sim.total('water') > 0 && sim.waterRate, 0);

  sim.step(BALANCE.solSeconds);
  assert.deepEqual(power.map((p) => p.on).slice(0, 2), [false, true]);
  assert.ok(sim.state.energy <= sim.energyCap);
});

test('первый заказ выполняется салатом и приближает следующий этап', () => {
  const sim = newSim();
  sim.step(0.1);
  assert.equal(sim.state.orders.length, 3);
  const [order] = sim.state.orders;
  assert.equal(sim.deliver(order.id).reason, 'store');
  sim.state.store.salad = 4;
  const { credits } = sim.deliver(order.id);
  assert.equal(credits, order.reward);
  assert.equal(sim.state.life, order.life);
  sim.step(BALANCE.orderCooldown + 1);
  assert.ok(sim.state.orders[0].items);
});

test('новые заказы собираются только из открытых культур', () => {
  const sim = newSim({ ordersCreated: 10, stage: 2, life: STAGES[2].life });
  for (let i = 0; i < 60; i++) {
    sim.state.orders = [];
    sim.step(0.1);
    for (const { items, reward, life } of sim.state.orders) {
      assert.ok(Object.keys(items).length > 0);
      assert.ok(Object.keys(items).every((id) => sim.isCropOpen(id)));
      assert.ok(reward > 0 && life > 0);
    }
  }
});

test('постройка и улучшение купола добавляют грядки и автополив', () => {
  const sim = newSim({ credits: 5000, stage: 3, life: STAGES[3].life });
  assert.equal(sim.build('dome-b', 'solar').ok, false, 'на большой площадке — только купол');
  assert.ok(sim.build('dome-b', 'dome').ok);
  assert.equal(Object.keys(sim.state.beds).length, 18);
  assert.equal(sim.build('dome-b', 'dome').ok, false);

  assert.ok(sim.upgrade('dome-b').ok);
  assert.ok(sim.effectsOf('dome-b').autoWater);
  sim.plant('dome-b:4', 'tomato');
  sim.state.beds['dome-b:4'].moisture = 0.05;
  const water = collect(sim, 'water');
  sim.step(1);
  assert.equal(water[0].by, 'drone');

  assert.ok(sim.upgrade('dome-b').ok);
  assert.equal(sim.nextLevel('dome-b'), null);
  assert.equal(sim.upgrade('dome-b').ok, false);
});

test('этапы открываются по порядку, даже если очков пришло сразу много', () => {
  const sim = newSim();
  const stages = collect(sim, 'stage');
  sim.addLife(STAGES[3].life);
  assert.deepEqual(stages.map((s) => s.index), [1, 2, 3]);
  assert.ok(sim.isCropOpen('tomato'));
});

test('цели сменяют друг друга и засчитывают сделанное заранее', () => {
  const sim = newSim({ credits: 1000 });
  const done = collect(sim, 'quest:done');
  for (let i = 0; i < 3; i++) sim.plant(`dome-a:${i}`, 'salad');
  assert.equal(done.length, 1);
  assert.equal(sim.quests.current, QUESTS[1]);

  sim.state.quest = { index: 4, progress: 0 }; // ждём этап 1
  sim.build('pad-3', 'solar'); // панели построены раньше, чем появилась такая цель
  sim.addLife(STAGES[1].life);
  assert.equal(sim.state.quest.index, 6);
});

test('погода меняется и возвращается к ясной', () => {
  const sim = newSim();
  const weather = collect(sim, 'weather');
  sim.step(900);
  assert.ok(weather.some((w) => w.type === 'dust'));
  assert.ok(weather.some((w) => w.type === 'clear'));
  assert.ok(!weather.some((w) => w.type === 'rain'), 'дождь появляется только на зелёной планете');
});

test('сохранение переживает JSON и изменения в конфигах', () => {
  const sim = newSim();
  sim.plant('dome-a:0', 'salad');
  const raw = JSON.parse(JSON.stringify(sim.state));
  assert.deepEqual(restoreState(raw), sim.state);

  raw.beds['dome-a:1'].crop = 'удалённая-культура';
  raw.buildings['pad-3'] = { type: 'удалённая-постройка', level: 1 };
  raw.store['удалённая-культура'] = 3;
  const state = restoreState(raw);
  assert.equal(state.beds['dome-a:1'].crop, null);
  assert.equal(state.buildings['pad-3'], undefined);
  assert.equal(state.store['удалённая-культура'], undefined);
  assert.equal(restoreState(null), null);
  assert.equal(restoreState({ version: 999 }), null);
});

test('конфиги согласованы между собой', () => {
  for (const id of CROP_IDS) {
    const crop = CROPS[id];
    assert.ok(crop.stage < STAGES.length, id);
    assert.ok(crop.yield[0] * crop.sellPrice > crop.seedPrice, `${id}: сбор окупает семена`);
  }
  for (const [id, info] of Object.entries(BUILDINGS)) {
    assert.ok(info.stage < STAGES.length, id);
    assert.ok(info.levels.every((level) => level.price > 0 && level.text), id);
  }
  for (const plot of MAP.plots) {
    if (plot.built) assert.equal(BUILDINGS[plot.built].plot, plot.kind, plot.id);
  }
  STAGES.slice(1).forEach((stage, i) => assert.ok(stage.life > STAGES[i].life));
});

test('соседи присылают кредиты, когда на семена не хватает', () => {
  const sim = newSim({ credits: 0 });
  const gifts = collect(sim, 'gift');
  sim.state.store.salad = 1;
  sim.step(10);
  assert.equal(gifts.length, 0, 'пока на складе есть урожай, его можно продать');

  sim.state.store.salad = 0;
  sim.step(10);
  assert.equal(gifts.length, 1);
  assert.ok(sim.plant('dome-a:0', 'salad').ok);
});

test('блюда: рецепт изучается в лаборатории, готовится на кухне и продаётся', () => {
  const sim = newSim({ credits: 2000, stage: 4, life: STAGES[4].life });
  const { state } = sim;
  assert.equal(sim.learnRecipe('saladMix').reason, 'locked'); // без лаборатории не учится
  assert.equal(sim.isBuildingOpen('kitchen'), true, 'кухня открывается на этапе 4');

  state.buildings['lab-1'] = { type: 'lab', level: 1 };
  assert.equal(sim.learnRecipe('bread').reason, 'locked'); // хлеб открывается на этапе 5
  assert.equal(sim.learnRecipe('saladMix').ok, true);
  state.credits = 2000;
  state.recipes.length = 0;
  state.stage = 5;
  state.life = STAGES[5].life;
  assert.equal(sim.learnRecipe('bread').ok, true);
  assert.equal(state.credits, 2000 - 600);
  assert.equal(sim.isProductOpen('bread'), false); // кухни ещё нет

  state.buildings['kitchen-1'] = { type: 'kitchen', level: 1 };
  state.store.wheat = 3;
  state.store.barley = 1;
  assert.equal(sim.cookable('bread'), 1);
  assert.equal(sim.cook('bread', 5).amount, 1); // ячменя хватает на одно блюдо
  assert.equal(state.store.wheat, 2);
  assert.equal(state.store.barley, 0);
  assert.equal(state.store.bread, 1);

  const price = PRODUCTS.bread.sellPrice;
  const before = state.credits;
  const sold = sim.sell('bread', 1);
  // блюдо: цена с надбавкой кухни, затем надбавка лаборатории на все продажи
  assert.equal(sold.credits, Math.round(Math.round(price * (1 + sim.total('dishBonus'))) * (1 + sim.total('sellBonus'))));
  assert.equal(state.credits, before + sold.credits);
});

test('блюдо дороже суммы ингредиентов, а кухня добавляет надбавку', () => {
  const sim = newSim({ credits: 0, stage: 4 });
  const sum = PRODUCTS.soup.sellPrice / 1.3;
  assert.ok(PRODUCTS.soup.sellPrice > DISHES.soup.ingredients.reduce((total, id) => total + CROPS[id].sellPrice, 0));
  assert.ok(Math.abs(sum - DISHES.soup.ingredients.reduce((total, id) => total + CROPS[id].sellPrice, 0)) < 1);
  sim.state.buildings['kitchen-1'] = { type: 'kitchen', level: 3 };
  assert.equal(sim.unitPrice('soup'), Math.round(PRODUCTS.soup.sellPrice * 1.3));
});

test('лаборатория и кухня строятся только на своих площадках', () => {
  const sim = newSim({ credits: 9999, stage: 6, life: STAGES[6].life });
  assert.equal(sim.build('pad-3', 'lab').ok, false, 'лаборатория не ставится на обычную площадку');
  assert.equal(sim.build('pad-3', 'kitchen').ok, false, 'кухня не ставится на обычную площадку');
  assert.equal(sim.build('lab-1', 'kitchen').ok, false, 'кухня не ставится на место лаборатории');
  assert.equal(sim.build('kitchen-1', 'lab').ok, false, 'лаборатория не ставится на место кухни');
  assert.equal(sim.build('lab-1', 'lab').ok, true);
  assert.equal(sim.build('kitchen-1', 'kitchen').ok, true);
});

test('курятник и коровник строятся только на своих площадках', () => {
  const sim = newSim({ credits: 9999, stage: 5, life: STAGES[5].life });
  assert.equal(sim.build('pad-3', 'coop').ok, false, 'курятник не ставится на обычную площадку');
  assert.equal(sim.build('pad-3', 'cowPen').ok, false, 'коровник не ставится на обычную площадку');
  assert.equal(sim.build('pen-1', 'coop').ok, false, 'курятник не ставится на загон для коров');
  assert.equal(sim.build('coop-1', 'cowPen').ok, false, 'коровник не ставится на площадку курятника');
  assert.equal(sim.build('coop-1', 'coop').ok, true);
  assert.equal(sim.build('pen-1', 'cowPen').ok, true);
  assert.equal(sim.build('pad-3', 'sheepPen').ok, false, 'овчарня не ставится на обычную площадку');
  assert.equal(sim.build('sheep-1', 'sheepPen').ok, true);
  assert.equal(sim.build('sheep-2', 'sheepPen').ok, true);
});

test('яйца и молоко входят в рецепты блюд', () => {
  const sim = newSim({ credits: 9999, stage: 6, life: STAGES[6].life });
  sim.build('coop-1', 'coop');
  sim.build('pen-1', 'cowPen');
  sim.state.recipes.push('omelet', 'milkshake');
  sim.state.store.eggs = 1;
  sim.state.store.tomato = 1;
  sim.state.store.milk = 1;
  sim.state.store.strawberry = 1;
  assert.equal(sim.cookable('omelet'), 0, 'без кухни не готовится');
  sim.build('kitchen-1', 'kitchen');
  assert.equal(sim.cookable('omelet'), 1);
  assert.equal(sim.cookable('milkshake'), 1);
});

test('животные: курятник производит яйца на склад, их можно продать', () => {
  const sim = newSim({ credits: 0, stage: 5, life: STAGES[5].life });
  sim.state.buildings['coop-2'] = { type: 'coop', level: 1 };
  assert.equal(sim.effectsOf('coop-2').output, 1);
  assert.equal(sim.isProductOpen('eggs'), true);

  sim.produce('eggs', 2.5); // дробная часть копится, целые штуки уходят на склад
  assert.equal(sim.state.store.eggs, 2);
  assert.equal(sim.state.produced.eggs, 0.5);

  const sold = sim.sell('eggs', 99);
  assert.equal(sold.ok, true);
  assert.equal(sold.credits, Math.round(2 * ANIMAL_PRODUCTS.eggs.sellPrice * (1 + sim.total('sellBonus'))));
});
