import { BALANCE } from '../config/balance.js';
import { PRODUCT_OF_BUILDING } from '../config/animals.js';
import { CROPS } from '../config/crops.js';
import { WEATHER } from '../config/weather.js';
import { clamp } from '../core/math.js';
import { createOrder } from './orders.js';

/**
 * Системы вызываются по очереди на каждом шаге логики.
 * Чтобы добавить новую механику, напишите функцию (sim, dt) и допишите её в SYSTEMS.
 */

/** Сутки: счётчик времени и событие начала нового сола. */
function clockSystem(sim, dt) {
  const before = sim.sol;
  sim.state.time += dt;
  if (sim.sol !== before) sim.bus.emit('sol', { sol: sim.sol });
}

function weatherSystem(sim, dt) {
  const { weather } = sim.state;
  weather.left -= dt;
  if (weather.left > 0) return;

  let type = 'clear';
  if (weather.type === 'clear') {
    const green = sim.lifeRatio;
    const options = Object.keys(WEATHER).filter(
      (id) => id !== 'clear' && green >= WEATHER[id].life[0] && green <= WEATHER[id].life[1],
    );
    if (options.length) type = sim.rng.pick(options);
  }
  sim.setWeather(type);
}

function energySystem(sim, dt) {
  const { state } = sim;
  state.energy = clamp(state.energy + sim.energyRate * dt, 0, sim.energyCap);

  const powered = state.powered ? state.energy > 0 : state.energy >= BALANCE.powerRestoreAt;
  if (powered !== state.powered) {
    state.powered = powered;
    sim.bus.emit('power', { on: powered });
  }
}

function waterSystem(sim, dt) {
  sim.state.water = clamp(sim.state.water + sim.waterRate * dt, 0, sim.waterCap);
}

function growthSystem(sim, dt) {
  const { beds, powered } = sim.state;
  for (const [bedId, bed] of Object.entries(beds)) {
    const wasWet = bed.moisture > 0;
    bed.moisture = Math.max(0, bed.moisture - dt / BALANCE.moistureSeconds);
    if (!bed.crop || bed.growth >= 1) continue;

    if (wasWet) {
      const speed = sim.growthSpeedOf(bedId, bed) * (powered ? 1 : BALANCE.lowPowerGrowth);
      bed.growth = Math.min(1, bed.growth + (dt * speed) / CROPS[bed.crop].growTime);
      if (bed.growth >= 1) sim.bus.emit('ripe', { bedId, cropId: bed.crop });
      else if (bed.moisture === 0) sim.bus.emit('dry', { bedId, cropId: bed.crop });
    }
  }
}

/** Дроны в улучшенных куполах поливают сухие грядки по одной. */
const DRONE_PAUSE = 1.1;
const droneTimers = new WeakMap();

function droneSystem(sim, dt) {
  if (!droneTimers.has(sim)) droneTimers.set(sim, {});
  const timers = droneTimers.get(sim);
  for (const plotId of Object.keys(sim.state.buildings)) {
    if (!sim.effectsOf(plotId).autoWater) continue;
    timers[plotId] = (timers[plotId] ?? 0) - dt;
    if (timers[plotId] > 0 || !sim.state.powered) continue;

    const thirsty = sim
      .bedsOf(plotId)
      .find((id) => {
        const bed = sim.state.beds[id];
        return bed.crop && bed.growth < 1 && bed.moisture < 0.15;
      });
    if (thirsty && sim.water(thirsty, 'drone').ok) timers[plotId] = DRONE_PAUSE;
  }
}

function orderSystem(sim, dt) {
  const { orders } = sim.state;
  while (orders.length < sim.orderSlots) orders.push({ wait: 0 });
  for (let i = 0; i < orders.length; i++) {
    if (orders[i].wait === undefined) continue;
    orders[i].wait -= dt;
    if (orders[i].wait <= 0) {
      orders[i] = createOrder(sim);
      sim.bus.emit('order:new', { order: orders[i] });
    }
  }
}

/** Начать заново можно всегда: соседи выручают кредитами на семена. */
const CHEAPEST_SEED = Math.min(...Object.values(CROPS).map((crop) => crop.seedPrice));

function giftSystem(sim, dt) {
  const { state } = sim;
  const waiting =
    state.credits < CHEAPEST_SEED &&
    Object.values(state.beds).every((bed) => !bed.crop) &&
    Object.values(state.store).every((count) => count === 0);
  state.giftTimer = waiting ? (state.giftTimer ?? 0) + dt : 0;
  if (state.giftTimer < BALANCE.gift.delay) return;
  state.giftTimer = 0;
  state.credits += BALANCE.gift.credits;
  sim.bus.emit('gift', { credits: BALANCE.gift.credits });
}

/** Курятник, коровник и овчарня производят товар каждую минуту: яйца, молоко, шерсть. */
function productionSystem(sim, dt) {
  for (const plotId of Object.keys(sim.state.buildings)) {
    const { type } = sim.state.buildings[plotId];
    const id = PRODUCT_OF_BUILDING[type];
    if (!id) continue;
    const rate = sim.effectsOf(plotId).output ?? 0;
    if (rate > 0) sim.produce(id, (rate * dt) / 60);
  }
}

export const SYSTEMS = [
  clockSystem,
  weatherSystem,
  energySystem,
  waterSystem,
  growthSystem,
  droneSystem,
  orderSystem,
  giftSystem,
  productionSystem,
];
