// Проверка темпа игры: бот играет только логику (без графики) и печатает, за сколько минут
// наступает каждая стадия озеленения.
// usage: node scripts/pacing.mjs [srcDir] [actionSeconds] [maxHours] [seed]
//   srcDir        папка src игры; по умолчанию ../src рядом с этим файлом
//   actionSeconds сколько игровых секунд занимает одно действие игрока (1.2 — быстрый бот,
//                 2.5–5 — ближе к живому игроку с ходьбой и паузами)
//   maxHours      сколько часов игрового времени проиграть
// Можно скопировать src в другую папку, поменять config и сравнить результаты.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const srcDir = resolve(process.argv[2] || new URL('../src', import.meta.url).pathname);
const actionSec = Number(process.argv[3] || 4);
const maxHours = Number(process.argv[4] || 6);
const seed = Number(process.argv[5] || 7);
const url = (p) => pathToFileURL(`${srcDir}/${p}`).href;

const { EventBus } = await import(url('core/events.js'));
const { createRng } = await import(url('core/rng.js'));
const { Simulation } = await import(url('sim/Simulation.js'));
const { createState } = await import(url('sim/state.js'));
const { CROPS, CROP_IDS } = await import(url('config/crops.js'));
const { BUILDINGS } = await import(url('config/buildings.js'));
const { MAP } = await import(url('config/map.js'));
const { STAGES } = await import(url('config/stages.js'));

const bus = new EventBus();
const sim = new Simulation({ bus, state: createState(), rng: createRng(seed) });
const s = sim.state;

const stageTimes = [];
let harvests = 0;
let ordersDone = 0;
bus.on('stage', ({ index }) => { stageTimes[index] = sim.state.time / 60; });
bus.on('harvest', () => harvests++);
bus.on('order:done', () => ordersDone++);
stageTimes[0] = 0;

/** Запас кредитов на семена: строим, только если после покупки хватает на посадку. */
const RESERVE = 40;

const cropScore = (id) => {
  const c = CROPS[id];
  const avg = (c.yield[0] + c.yield[1]) / 2;
  return (avg * c.sellPrice + c.life * 6) / c.growTime;
};
const plotsOfKind = (kind) => MAP.plots.filter((p) => p.kind === kind);

function act() {
  // Порядок важен: сначала то, что приносит очки и деньги, потом полив
  // 1. Заказы, которые можно выполнить
  for (const order of s.orders) {
    if (order.id !== undefined && sim.canDeliver(order)) return sim.deliver(order.id);
  }
  // 2. Сбор
  for (const bedId of Object.keys(s.beds)) {
    if (sim.bedAction(bedId) === 'harvest') return sim.harvest(bedId);
  }
  // 3. Строительство: купола, потом самая дешёвая открытая постройка на свободной площадке
  for (const plot of plotsOfKind('dome')) {
    if (!s.buildings[plot.id] && sim.isBuildingOpen('dome') && s.credits - BUILDINGS.dome.levels[0].price >= RESERVE) {
      return sim.build(plot.id, 'dome');
    }
  }
  for (const plot of plotsOfKind('module')) {
    if (s.buildings[plot.id]) continue;
    const types = Object.keys(BUILDINGS).filter((t) => BUILDINGS[t].plot === 'module' && sim.isBuildingOpen(t))
      .sort((a, b) => BUILDINGS[a].levels[0].price - BUILDINGS[b].levels[0].price);
    const type = types.find((t) => BUILDINGS[t].levels[0].price <= s.credits - RESERVE);
    if (type) return sim.build(plot.id, type);
    break;
  }
  // 4. Улучшения: самое дешёвое, если хватает с запасом
  let best = null;
  for (const plotId in s.buildings) {
    const next = sim.nextLevel(plotId);
    if (next && next.price <= s.credits * 0.8 && (!best || next.price < best.price)) best = { plotId, price: next.price };
  }
  if (best) return sim.upgrade(best.plotId);
  // 5. Посадка: лучшая открытая культура, которую можно купить
  for (const bedId of Object.keys(s.beds)) {
    if (sim.bedAction(bedId) !== 'plant') continue;
    const options = CROP_IDS.filter((id) => sim.isCropOpen(id) && CROPS[id].seedPrice <= s.credits)
      .sort((a, b) => cropScore(b) - cropScore(a));
    if (options.length) return sim.plant(bedId, options[0]);
    break;
  }
  // 6. Продажа лишнего: оставляем столько, сколько нужно для открытых заказов
  const needed = {};
  for (const order of s.orders) {
    if (order.items) for (const [id, n] of Object.entries(order.items)) needed[id] = (needed[id] ?? 0) + n;
  }
  for (const id in s.store) {
    const keep = needed[id] ?? 0;
    if (s.store[id] > keep + 2) return sim.sell(id, s.store[id] - keep - 2);
  }
  // 7. Полив, только если вода в баке есть
  for (const bedId of Object.keys(s.beds)) {
    if (sim.bedAction(bedId) === 'water' && s.water >= 1) return sim.water(bedId);
  }
  return null;
}

const endTime = s.time + maxHours * 3600;
let okCount = 0;
const failCounts = {};
const kinds = {};
while (sim.state.time < endTime) {
  const r = act();
  if (r && r.ok) { okCount++; kinds[r.action ?? 'other'] = (kinds[r.action ?? 'other'] ?? 0) + 1; }
  else if (r) failCounts[r.reason ?? 'none'] = (failCounts[r.reason ?? 'none'] ?? 0) + 1;
  else failCounts.idle = (failCounts.idle ?? 0) + 1;
  sim.step(actionSec);
}

console.log(`Игровое время: ${(sim.state.time / 3600).toFixed(2)} ч, успешных действий: ${okCount}`);
console.log('Стадия → минут от старта:');
STAGES.forEach((st, i) => {
  const t = stageTimes[i];
  console.log(`  ${i}. ${st.name.padEnd(18)} ${t === undefined ? 'не достигнута' : t.toFixed(1)}`);
});
console.log(`Озеленение: ${s.life} очков (финал ${STAGES.at(-1).life}); сборов ${harvests}; заказов ${ordersDone}`);
console.log(`Действия: ${JSON.stringify(kinds)}`);
console.log(`Отказы: ${JSON.stringify(failCounts)}`);
console.log(`Кредиты на конец: ${s.credits}; построек: ${Object.keys(s.buildings).length}; грядок: ${Object.keys(s.beds).length}`);
